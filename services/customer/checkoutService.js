
const userModel = require("../../models/userModel");
const Address = require("../../models/addressModel");
const Cart = require("../../models/cartModel");


// ======================================================
// CHECKOUT
// ======================================================

const checkout = async (userId, session) => {

    try {

        // 1. Check user
        const user = await userModel.findById(userId);

        if (!user) {
            return {
                success: false,
                message: "User not found"
            };
        }


        // 2. Get addresses
        const addresses = await Address.find({
            user_id: userId
        }).lean();


        // 3. Get cart
        const cart = await Cart.findOne({
            userId: userId
        }).populate({
            path: "items.productId",
            select: "name brand images variants category"
        });


        if (!cart || cart.items.length === 0) {
            return {
                success: false,
                message: "Cart is empty"
            };
        }


        // 4. Prepare products
        const products = [];

        let subtotal = 0;
        let originalSubtotal = 0; // For showing offer discount


        for (const item of cart.items) {

            const product = item.productId;

            if (!product) {
                continue;
            }


            // Find variant
            const variant =
                product.variants.id(item.variantId);

            if (!variant) {
                continue;
            }


            // Find size
            const sizeItem =
                variant.sizes.find(
                    size => size.size === item.size
                );

            if (!sizeItem) {
                continue;
            }


            // Use cart's stored price (original sale price)
            const itemPrice = item.price || variant.salePrice;
            
            // Apply offer at display/calculation time
            const categoryId = product.category?._id || product.category;
            const offerService = require('./offerService');
            const offerResult = await offerService.calculateBestPrice(itemPrice, categoryId);
            const finalPrice = offerResult.finalPrice;
            
            const itemTotal = finalPrice * item.quantity;
            const originalItemTotal = itemPrice * item.quantity;

            subtotal += itemTotal; // This is WITH offer applied
            originalSubtotal += originalItemTotal; // This is WITHOUT offer


            // Product image
            let image = null;


            if (
                variant.images &&
                variant.images.length > 0
            ) {
                image = variant.images[0];

            } else if (
                product.images &&
                product.images.length > 0
            ) {
                image = product.images[0];
            }


            // Discount percentage
            let discount = 0;


            if (
                variant.regularPrice >
                variant.salePrice
            ) {

                discount = Math.round(
                    (
                        (variant.regularPrice -
                            variant.salePrice) /
                        variant.regularPrice
                    ) * 100
                );
            }


            products.push({

                productId: product._id,

                variantId: variant._id,

                name: product.name,

                brand: product.brand,

                image: image,

                color: variant.color,

                size: item.size,

                quantity: item.quantity,

                price: finalPrice, // Use offer-applied price for display

                originalPrice: variant.regularPrice,

                discount: discount,

                total: itemTotal,

                stock: sizeItem.stock
            });
        }

        // Calculate offer discount
        const offerDiscount = Math.round(originalSubtotal - subtotal);


        // 5. Shipping
        let shipping = 50;


        if (subtotal >= 500) {
            shipping = 0;
        }


        // 6. Check applied coupon from session and RE-VALIDATE
        let couponDiscount = 0;
        let appliedCouponCode = null;
        let couponValidationMessage = "";

        if (session && session.appliedCoupon) {
            // Re-validate the coupon before using it
            const Coupon = require("../../models/couponModel");
            const coupon = await Coupon.findOne({
                code: session.appliedCoupon.code,
                isActive: true
            });

            if (coupon) {
                const now = new Date();
                
                // Check validity period
                if (coupon.validFrom <= now && coupon.validTo >= now) {
                    // Check usage limit
                    const userUsage = coupon.usedBy?.find(
                        item => item.userId && item.userId.toString() === userId.toString()
                    );
                    const timesUsed = userUsage ? userUsage.count : 0;

                    console.log(`[CHECKOUT RE-VALIDATE] Coupon: ${coupon.code}, User: ${userId}`);
                    console.log(`[CHECKOUT RE-VALIDATE] Times used: ${timesUsed}, Limit: ${coupon.usageLimitPerUser}`);

                    if (timesUsed >= coupon.usageLimitPerUser) {
                        // User already used this coupon - clear from session
                        console.log(`[CHECKOUT RE-VALIDATE] ❌ Already used! Clearing from session.`);
                        delete session.appliedCoupon;
                        couponValidationMessage = `You have already used the coupon ${coupon.code}. Please use another coupon.`;
                    } else {
                        // Valid - use from session
                        couponDiscount = session.appliedCoupon.discount || 0;
                        appliedCouponCode = session.appliedCoupon.code || null;
                        console.log(`[CHECKOUT RE-VALIDATE] ✅ Valid - applying discount`);
                    }
                } else {
                    // Expired
                    console.log(`[CHECKOUT RE-VALIDATE] ❌ Expired! Clearing from session.`);
                    delete session.appliedCoupon;
                    couponValidationMessage = "Your coupon has expired. Please use another coupon.";
                }
            } else {
                // Coupon not found or inactive
                console.log(`[CHECKOUT RE-VALIDATE] ❌ Not found or inactive! Clearing from session.`);
                delete session.appliedCoupon;
                couponValidationMessage = "Your coupon is no longer valid. Please use another coupon.";
            }
        }


        // 7. Total with coupon discount
        const total = subtotal - couponDiscount + shipping;


        // 8. Return checkout data
        return {

            success: true,

            data: {

                name: user.firstName || "",

                userEmail: user.email || "",

                userPhone: user.phoneNumber || "",

                addresses: addresses,

                products: products,

                originalSubtotal: Math.round(originalSubtotal),
                
                offerDiscount: offerDiscount,

                subtotal: Math.round(subtotal),

                shipping: shipping,

                couponDiscount: couponDiscount,
                
                appliedCouponCode: appliedCouponCode,

                total: Math.round(total),

                grandTotal: Math.round(total),

                razorpayKeyId:
                    process.env.RAZORPAY_KEY_ID || "",

                appliedCoupon: session && session.appliedCoupon ? session.appliedCoupon : null,

                couponValidationMessage: ""
            }
        };

    } catch (error) {

        console.error(
            "Checkout error:",
            error
        );

        return {

            success: false,

            message: "Unable to load checkout"
        };
    }
};


// ======================================================
// ADD ADDRESS
// ======================================================

const addAddress = async (userId, body) => {

    // Check login
    if (!userId) {

        return {

            success: false,

            statusCode: 401,

            message: "Please login first"
        };
    }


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


    // Required fields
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
                "Name, phone, city, state and pincode are required"
        };
    }


    // Phone validation
    if (
        !/^[0-9]{10}$/.test(
            phone_number.trim()
        )
    ) {

        return {

            success: false,

            statusCode: 400,

            message:
                "Enter a valid 10 digit phone number"
        };
    }


    // Pincode validation
    if (
        !/^[0-9]{6}$/.test(
            pincode.toString().trim()
        )
    ) {

        return {

            success: false,

            statusCode: 400,

            message:
                "Enter a valid 6 digit pincode"
        };
    }


    // Address type
    let addressType =
        (type || label || "HOME")
            .toString()
            .trim()
            .toUpperCase();


    if (
        addressType !== "HOME" &&
        addressType !== "WORK" &&
        addressType !== "OTHER"
    ) {

        addressType = "OTHER";
    }


    // Check existing addresses
    const addressCount =
        await Address.countDocuments({
            user_id: userId
        });


    // First address becomes default
    const isDefault =
        addressCount === 0;


    // Save address
    await Address.create({

        user_id: userId,

        name: name.trim(),

        label: label
            ? label.trim()
            : "",

        type: addressType,

        house_number: house_number
            ? house_number.trim()
            : "",

        locality: locality
            ? locality.trim()
            : "",

        street: street
            ? street.trim()
            : "",

        city: city.trim(),

        state: state.trim(),

        pincode: Number(pincode),

        phone_number:
            phone_number.trim(),

        isDefault: isDefault
    });


    return {

        success: true,

        statusCode: 200,

        message:
            "Address added successfully",

        redirect: "/addresses"
    };
};


// ======================================================
// EDIT ADDRESS
// ======================================================

const editAddress = async (userId, body) => {

    // Check login
    if (!userId) {

        return {

            success: false,

            statusCode: 401,

            message: "Please login first"
        };
    }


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


    // Check address ID
    if (!addressId) {

        return {

            success: false,

            statusCode: 400,

            message: "Address ID is required"
        };
    }


    // Required fields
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
                "Name, phone, city, state and pincode are required"
        };
    }


    // Phone validation
    if (
        !/^[0-9]{10}$/.test(
            phone_number.trim()
        )
    ) {

        return {

            success: false,

            statusCode: 400,

            message:
                "Enter a valid 10 digit phone number"
        };
    }


    // Pincode validation
    if (
        !/^[0-9]{6}$/.test(
            pincode.toString().trim()
        )
    ) {

        return {

            success: false,

            statusCode: 400,

            message:
                "Enter a valid 6 digit pincode"
        };
    }


    // Address type
    let addressType =
        (type || label || "HOME")
            .toString()
            .trim()
            .toUpperCase();


    if (
        addressType !== "HOME" &&
        addressType !== "WORK" &&
        addressType !== "OTHER"
    ) {

        addressType = "OTHER";
    }


    // Update address
    const address =
        await Address.findOneAndUpdate(

            {
                _id: addressId,

                user_id: userId
            },

            {

                name: name.trim(),

                label: label
                    ? label.trim()
                    : "",

                type: addressType,

                house_number: house_number
                    ? house_number.trim()
                    : "",

                locality: locality
                    ? locality.trim()
                    : "",

                street: street
                    ? street.trim()
                    : "",

                city: city.trim(),

                state: state.trim(),

                pincode: Number(pincode),

                phone_number:
                    phone_number.trim()
            },

            {
                new: true
            }
        );


    // Address not found
    if (!address) {

        return {

            success: false,

            statusCode: 404,

            message: "Address not found"
        };
    }


    return {

        success: true,

        statusCode: 200,

        message:
            "Address updated successfully",

        redirect: "/addresses"
    };
};


// ======================================================
// GET AVAILABLE COUPONS
// ======================================================

const getAvailableCoupons = async (userId) => {

    try {

        const couponService = require("./coupon.service");
        
        // Use the couponService to get available coupons
        const coupons = await couponService.getAvailableCoupons(userId);
        
        return coupons;

    } catch (error) {

        console.error(
            "Coupon error:",
            error
        );

        return [];
    }
};


// ======================================================
// EXPORT
// ======================================================

module.exports = {

    checkout,

    addAddress,

    editAddress,

    getAvailableCoupons

};


// const userModel = require("../../models/userModel");
// const Address = require("../../models/addressModel");
// const Cart = require("../../models/cartModel");
// const Product = require("../../models/productModel");

// /**
//  * Simplified checkout - get cart data and addresses
//  */
// const checkout = async (userId, session) => {
//     try {
//         // 1. Get user
//         const user = await userModel.findById(userId);
//         if (!user) {
//             return { success: false };
//         }

//         // 2. Get user addresses
//         const addresses = await Address.find({ user_id: userId }).lean();

//         // 3. Get cart with populated products
//         const cart = await Cart.findOne({ userId })
//             .populate({
//                 path: 'items.productId',
//                 select: 'name brand images variants'
//             });

//         if (!cart || !cart.items || cart.items.length === 0) {
//             return { success: false };
//         }

//         // 4. Prepare products for checkout
//         const products = [];
//         let subtotal = 0;

//         for (const item of cart.items) {
//             const product = item.productId;
//             if (!product) continue;

//             // Find variant
//             const variant = product.variants.id(item.variantId);
//             if (!variant) continue;

//             // Find size
//             const sizeItem = variant.sizes.find(s => s.size === item.size);
//             if (!sizeItem) continue;

//             const itemTotal = variant.salePrice * item.quantity;
//             subtotal += itemTotal;

//             products.push({
//                 productId: product._id,
//                 variantId: variant._id,
//                 name: product.name,
//                 brand: product.brand,
//                 image: variant.images && variant.images.length > 0 ? variant.images[0] : 
//                        (product.images && product.images.length > 0 ? product.images[0] : null),
//                 color: variant.color,
//                 size: item.size,
//                 quantity: item.quantity,
//                 price: variant.salePrice,
//                 originalPrice: variant.regularPrice,
//                 discount: variant.regularPrice > variant.salePrice ? 
//                     Math.round(((variant.regularPrice - variant.salePrice) / variant.regularPrice) * 100) : 0,
//                 total: itemTotal,
//                 stock: sizeItem.stock
//             });
//         }

//         // 5. Calculate shipping (free over ₹500)
//         const shipping = subtotal >= 500 ? 0 : 50;

//         // 6. Calculate total
//         const total = subtotal + shipping;

//         // 7. Return data for checkout page
//         return {
//             success: true,
//             data: {
//                 name: user.firstName || "", // Added for checkout view
//                 userEmail: user.email || "",
//                 userPhone: user.phoneNumber || "",
//                 addresses: addresses,
//                 products: products,
//                 subtotal: Math.round(subtotal),
//                 shipping: Math.round(shipping),
//                 total: Math.round(total),
//                 razorpayKeyId: process.env.RAZORPAY_KEY_ID || "",
//                 couponDiscount: 0,
//                 appliedCoupon: null,
//                 couponValidationMessage: ""
//             }
//         };

//     } catch (error) {
//         console.error("Checkout service error:", error);
//         return { success: false };
//     }
// };


// // =====================================================
// // ADD ADDRESS
// // =====================================================

// const addAddress = async (userId, body) => {

//     // 1. Check login
//     if (!userId) {

//         return {
//             success: false,
//             statusCode: 401,
//             message:
//                 "Please sign in to save an address."
//         };
//     }


//     // 2. Get values
//     const {
//         name,
//         label,
//         type,
//         house_number,
//         locality,
//         street,
//         city,
//         state,
//         pincode,
//         phone_number
//     } = body;


//     // 3. Required fields
//     if (
//         !name ||
//         !phone_number ||
//         !city ||
//         !state ||
//         !pincode
//     ) {

//         return {
//             success: false,
//             statusCode: 400,
//             message:
//                 "Name, phone, city, state and pincode are required."
//         };
//     }


//     // 4. Phone validation
//     const phoneRegex =
//         /^[0-9]{10}$/;


//     if (!phoneRegex.test(
//         phone_number.trim()
//     )) {

//         return {
//             success: false,
//             statusCode: 400,
//             message:
//                 "Please enter a valid 10-digit phone number."
//         };
//     }


//     // 5. Pincode validation
//     const pincodeRegex =
//         /^[0-9]{6}$/;


//     if (!pincodeRegex.test(
//         pincode.toString().trim()
//     )) {

//         return {
//             success: false,
//             statusCode: 400,
//             message:
//                 "Please enter a valid 6-digit pincode."
//         };
//     }


//     // 6. Address type
//     let addressType =
//         (type || label || "")
//         .toString()
//         .trim()
//         .toUpperCase();


//     if (
//         addressType !== "HOME" &&
//         addressType !== "WORK" &&
//         addressType !== "OTHER"
//     ) {

//         addressType =
//             addressType
//                 ? "OTHER"
//                 : "HOME";
//     }


//     // 7. Check address count
//     const addressCount =
//         await Address.countDocuments({
//             user_id: userId
//         });


//     // First address = default
//     const isDefault =
//         addressCount === 0;


//     // 8. Save address
//     await Address.create({

//         user_id:
//             userId,

//         name:
//             name.trim(),

//         label:
//             label?.trim(),

//         type:
//             addressType,

//         house_number:
//             house_number?.trim(),

//         locality:
//             locality?.trim(),

//         street:
//             street?.trim(),

//         city:
//             city.trim(),

//         state:
//             state.trim(),

//         pincode:
//             Number(pincode),

//         phone_number:
//             phone_number.trim(),

//         isDefault:
//             isDefault
//     });


//     return {

//         success: true,

//         statusCode: 200,

//         message:
//             "Address saved successfully!",

//         redirect:
//             "/addresses"
//     };
// };


// // =====================================================
// // EDIT ADDRESS
// // =====================================================

// const editAddress = async (userId, body) => {

//     // 1. Check login
//     if (!userId) {

//         return {
//             success: false,
//             statusCode: 401,
//             message:
//                 "Please sign in to edit address."
//         };
//     }


//     // 2. Get values
//     const {
//         addressId,
//         name,
//         label,
//         type,
//         house_number,
//         locality,
//         street,
//         city,
//         state,
//         pincode,
//         phone_number
//     } = body;


//     // 3. Check address ID
//     if (!addressId) {

//         return {
//             success: false,
//             statusCode: 400,
//             message:
//                 "Address ID is required."
//         };
//     }


//     // 4. Required fields
//     if (
//         !name ||
//         !phone_number ||
//         !city ||
//         !state ||
//         !pincode
//     ) {

//         return {
//             success: false,
//             statusCode: 400,
//             message:
//                 "Name, phone, city, state and pincode are required."
//         };
//     }


//     // 5. Phone validation
//     const phoneRegex =
//         /^[0-9]{10}$/;


//     if (!phoneRegex.test(
//         phone_number.trim()
//     )) {

//         return {
//             success: false,
//             statusCode: 400,
//             message:
//                 "Please enter a valid 10-digit phone number."
//         };
//     }


//     // 6. Pincode validation
//     const pincodeRegex =
//         /^[0-9]{6}$/;


//     if (!pincodeRegex.test(
//         pincode.toString().trim()
//     )) {

//         return {
//             success: false,
//             statusCode: 400,
//             message:
//                 "Please enter a valid 6-digit pincode."
//         };
//     }


//     // 7. Address type
//     let addressType =
//         (type || label || "")
//         .toString()
//         .trim()
//         .toUpperCase();


//     if (
//         addressType !== "HOME" &&
//         addressType !== "WORK" &&
//         addressType !== "OTHER"
//     ) {

//         addressType =
//             addressType
//                 ? "OTHER"
//                 : "HOME";
//     }


//     // 8. Update address
//     const updatedAddress =
//         await Address.findOneAndUpdate(

//             {
//                 _id: addressId,
//                 user_id: userId
//             },

//             {
//                 name:
//                     name.trim(),

//                 label:
//                     label?.trim(),

//                 type:
//                     addressType,

//                 house_number:
//                     house_number?.trim(),

//                 locality:
//                     locality?.trim(),

//                 street:
//                     street?.trim(),

//                 city:
//                     city.trim(),

//                 state:
//                     state.trim(),

//                 pincode:
//                     Number(pincode),

//                 phone_number:
//                     phone_number.trim()
//             },

//             {
//                 new: true
//             }
//         );


//     // 9. Address not found
//     if (!updatedAddress) {

//         return {
//             success: false,
//             statusCode: 404,
//             message:
//                 "Address not found."
//         };
//     }


//     return {

//         success: true,

//         statusCode: 200,

//         message:
//             "Address updated successfully!",

//         redirect:
//             "/addresses"
//     };
// };


// /**
//  * Get available coupons for user
//  */
// const getAvailableCoupons = async (userId) => {
//     try {
//         // For now, return empty array until coupon system is fully implemented
//         return [];
        
//         /* TODO: Implement when coupon system is ready
//         const now = new Date();
//         const Coupon = require("../../models/couponModel");

//         const coupons = await Coupon.find({
//             validFrom: { $lte: now },
//             validTo: { $gte: now },
//             isActive: true
//         }).select("code description discountType discountValue minimumPurchase maxDiscount usageLimitPerUser usedBy").lean();

//         return coupons.map(coupon => {
//             const userUsage = coupon.usedBy?.find(user => 
//                 user.userId && user.userId.toString() === userId?.toString()
//             );
//             const timesUsed = userUsage ? userUsage.count : 0;
//             const isUsed = timesUsed >= coupon.usageLimitPerUser;

//             return {
//                 code: coupon.code,
//                 description: coupon.description,
//                 discountType: coupon.discountType,
//                 discountValue: coupon.discountValue,
//                 minimumPurchase: coupon.minimumPurchase,
//                 maxDiscount: coupon.maxDiscount,
//                 isUsed: isUsed,
//                 timesUsed: timesUsed,
//                 usageLimit: coupon.usageLimitPerUser
//             };
//         });
//         */
//     } catch (error) {
//         console.error("getAvailableCoupons error:", error);
//         return [];
//     }
// };


// module.exports = {

//     checkout,
//     addAddress,
//     editAddress,
//     getAvailableCoupons

// };