const userModel = require("../../models/userModel");
const Address = require("../../models/addressModel");
const Cart = require("../../models/cartModel");
const Product = require("../../models/productModel");

/**
 * Simplified checkout - get cart data and addresses
 */
const checkout = async (userId, session) => {
    try {
        // 1. Get user
        const user = await userModel.findById(userId);
        if (!user) {
            return { success: false };
        }

        // 2. Get user addresses
        const addresses = await Address.find({ user_id: userId }).lean();

        // 3. Get cart with populated products
        const cart = await Cart.findOne({ userId })
            .populate({
                path: 'items.productId',
                select: 'name brand images variants'
            });

        if (!cart || !cart.items || cart.items.length === 0) {
            return { success: false };
        }

        // 4. Prepare products for checkout
        const products = [];
        let subtotal = 0;

        for (const item of cart.items) {
            const product = item.productId;
            if (!product) continue;

            // Find variant
            const variant = product.variants.id(item.variantId);
            if (!variant) continue;

            // Find size
            const sizeItem = variant.sizes.find(s => s.size === item.size);
            if (!sizeItem) continue;

            const itemTotal = variant.salePrice * item.quantity;
            subtotal += itemTotal;

            products.push({
                productId: product._id,
                variantId: variant._id,
                name: product.name,
                brand: product.brand,
                image: variant.images && variant.images.length > 0 ? variant.images[0] : 
                       (product.images && product.images.length > 0 ? product.images[0] : null),
                color: variant.color,
                size: item.size,
                quantity: item.quantity,
                price: variant.salePrice,
                originalPrice: variant.regularPrice,
                discount: variant.regularPrice > variant.salePrice ? 
                    Math.round(((variant.regularPrice - variant.salePrice) / variant.regularPrice) * 100) : 0,
                total: itemTotal,
                stock: sizeItem.stock
            });
        }

        // 5. Calculate shipping (free over ₹500)
        const shipping = subtotal >= 500 ? 0 : 50;

        // 6. Calculate total
        const total = subtotal + shipping;

        // 7. Return data for checkout page
        return {
            success: true,
            data: {
                name: user.firstName || "", // Added for checkout view
                userEmail: user.email || "",
                userPhone: user.phoneNumber || "",
                addresses: addresses,
                products: products,
                subtotal: Math.round(subtotal),
                shipping: Math.round(shipping),
                total: Math.round(total),
                razorpayKeyId: process.env.RAZORPAY_KEY_ID || "",
                couponDiscount: 0,
                appliedCoupon: null,
                couponValidationMessage: ""
            }
        };

    } catch (error) {
        console.error("Checkout service error:", error);
        return { success: false };
    }
};


// =====================================================
// ADD ADDRESS
// =====================================================

const addAddress = async (userId, body) => {

    // 1. Check login
    if (!userId) {

        return {
            success: false,
            statusCode: 401,
            message:
                "Please sign in to save an address."
        };
    }


    // 2. Get values
    const {
        name,
        label,
        type,
        house_number,
        locality,
        street,
        city,
        state,
        pincode,
        phone_number
    } = body;


    // 3. Required fields
    if (
        !name ||
        !phone_number ||
        !city ||
        !state ||
        !pincode
    ) {

        return {
            success: false,
            statusCode: 400,
            message:
                "Name, phone, city, state and pincode are required."
        };
    }


    // 4. Phone validation
    const phoneRegex =
        /^[0-9]{10}$/;


    if (!phoneRegex.test(
        phone_number.trim()
    )) {

        return {
            success: false,
            statusCode: 400,
            message:
                "Please enter a valid 10-digit phone number."
        };
    }


    // 5. Pincode validation
    const pincodeRegex =
        /^[0-9]{6}$/;


    if (!pincodeRegex.test(
        pincode.toString().trim()
    )) {

        return {
            success: false,
            statusCode: 400,
            message:
                "Please enter a valid 6-digit pincode."
        };
    }


    // 6. Address type
    let addressType =
        (type || label || "")
        .toString()
        .trim()
        .toUpperCase();


    if (
        addressType !== "HOME" &&
        addressType !== "WORK" &&
        addressType !== "OTHER"
    ) {

        addressType =
            addressType
                ? "OTHER"
                : "HOME";
    }


    // 7. Check address count
    const addressCount =
        await Address.countDocuments({
            user_id: userId
        });


    // First address = default
    const isDefault =
        addressCount === 0;


    // 8. Save address
    await Address.create({

        user_id:
            userId,

        name:
            name.trim(),

        label:
            label?.trim(),

        type:
            addressType,

        house_number:
            house_number?.trim(),

        locality:
            locality?.trim(),

        street:
            street?.trim(),

        city:
            city.trim(),

        state:
            state.trim(),

        pincode:
            Number(pincode),

        phone_number:
            phone_number.trim(),

        isDefault:
            isDefault
    });


    return {

        success: true,

        statusCode: 200,

        message:
            "Address saved successfully!",

        redirect:
            "/addresses"
    };
};


// =====================================================
// EDIT ADDRESS
// =====================================================

const editAddress = async (userId, body) => {

    // 1. Check login
    if (!userId) {

        return {
            success: false,
            statusCode: 401,
            message:
                "Please sign in to edit address."
        };
    }


    // 2. Get values
    const {
        addressId,
        name,
        label,
        type,
        house_number,
        locality,
        street,
        city,
        state,
        pincode,
        phone_number
    } = body;


    // 3. Check address ID
    if (!addressId) {

        return {
            success: false,
            statusCode: 400,
            message:
                "Address ID is required."
        };
    }


    // 4. Required fields
    if (
        !name ||
        !phone_number ||
        !city ||
        !state ||
        !pincode
    ) {

        return {
            success: false,
            statusCode: 400,
            message:
                "Name, phone, city, state and pincode are required."
        };
    }


    // 5. Phone validation
    const phoneRegex =
        /^[0-9]{10}$/;


    if (!phoneRegex.test(
        phone_number.trim()
    )) {

        return {
            success: false,
            statusCode: 400,
            message:
                "Please enter a valid 10-digit phone number."
        };
    }


    // 6. Pincode validation
    const pincodeRegex =
        /^[0-9]{6}$/;


    if (!pincodeRegex.test(
        pincode.toString().trim()
    )) {

        return {
            success: false,
            statusCode: 400,
            message:
                "Please enter a valid 6-digit pincode."
        };
    }


    // 7. Address type
    let addressType =
        (type || label || "")
        .toString()
        .trim()
        .toUpperCase();


    if (
        addressType !== "HOME" &&
        addressType !== "WORK" &&
        addressType !== "OTHER"
    ) {

        addressType =
            addressType
                ? "OTHER"
                : "HOME";
    }


    // 8. Update address
    const updatedAddress =
        await Address.findOneAndUpdate(

            {
                _id: addressId,
                user_id: userId
            },

            {
                name:
                    name.trim(),

                label:
                    label?.trim(),

                type:
                    addressType,

                house_number:
                    house_number?.trim(),

                locality:
                    locality?.trim(),

                street:
                    street?.trim(),

                city:
                    city.trim(),

                state:
                    state.trim(),

                pincode:
                    Number(pincode),

                phone_number:
                    phone_number.trim()
            },

            {
                new: true
            }
        );


    // 9. Address not found
    if (!updatedAddress) {

        return {
            success: false,
            statusCode: 404,
            message:
                "Address not found."
        };
    }


    return {

        success: true,

        statusCode: 200,

        message:
            "Address updated successfully!",

        redirect:
            "/addresses"
    };
};


/**
 * Get available coupons for user
 */
const getAvailableCoupons = async (userId) => {
    try {
        // For now, return empty array until coupon system is fully implemented
        return [];
        
        /* TODO: Implement when coupon system is ready
        const now = new Date();
        const Coupon = require("../../models/couponModel");

        const coupons = await Coupon.find({
            validFrom: { $lte: now },
            validTo: { $gte: now },
            isActive: true
        }).select("code description discountType discountValue minimumPurchase maxDiscount usageLimitPerUser usedBy").lean();

        return coupons.map(coupon => {
            const userUsage = coupon.usedBy?.find(user => 
                user.userId && user.userId.toString() === userId?.toString()
            );
            const timesUsed = userUsage ? userUsage.count : 0;
            const isUsed = timesUsed >= coupon.usageLimitPerUser;

            return {
                code: coupon.code,
                description: coupon.description,
                discountType: coupon.discountType,
                discountValue: coupon.discountValue,
                minimumPurchase: coupon.minimumPurchase,
                maxDiscount: coupon.maxDiscount,
                isUsed: isUsed,
                timesUsed: timesUsed,
                usageLimit: coupon.usageLimitPerUser
            };
        });
        */
    } catch (error) {
        console.error("getAvailableCoupons error:", error);
        return [];
    }
};


module.exports = {

    checkout,
    addAddress,
    editAddress,
    getAvailableCoupons

};