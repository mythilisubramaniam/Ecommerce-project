

const userModel = require("../../models/userModel");
const ProductVariation = require("../../models/productVariationModel");
const Product = require("../../models/productModel");
const Address = require("../../models/addressModel");
const Cart = require("../../models/cartModel");
const Order = require("../../models/orderModel");
const WalletTransaction = require("../../models/walletModel");
const Coupon = require("../../models/couponModel");
const { generateOrderNumber } = require("../../utils/orderNumberGenerator");
const razorpayInstance = require("../../config/razorpay");
const { calculateCartTotals } = require("../../utils/cartCalculator");
const crypto = require("crypto");
const { formatDate, formatDateTime } = require("../../utils/dateFormatter");
const { PAYMENT_METHOD, MESSAGES } = require("../../constants");
const referralService = require("./referralService");


// Validate COD order limit
 
const isValidCODOrder = (paymentMethod, total) => {
    return !(paymentMethod === "COD" && total > 1000);
};


 // Build order products array from cart items
 
const buildOrderProducts = (cartItems, couponDiscount, subtotal) => {
    const orderProducts = [];
    
    for (const item of cartItems) {
        const product = {
            variation: item.variation,
            name: item.name,
            quantity: item.quantity,
            price: item.price,
            original_price: item.originalPrice,
            color: item.color,
            size: item.size,
            images: item.images,
            status: "ORDERED",
            coupon_discount_allocated: 0
        };
        
        // Allocate coupon discount
        if (couponDiscount > 0 && subtotal > 0) {
            const itemTotal = item.originalPrice * item.quantity;
            product.coupon_discount_allocated = Math.round(
                (couponDiscount * itemTotal) / subtotal
            );
        }
        
        // Calculate discount percentage
        if (item.originalPrice > 0) {
            product.discount_percentage = Math.round(
                ((item.originalPrice - item.price) / item.originalPrice) * 100
            );
        } else {
            product.discount_percentage = 0;
        }
        
        orderProducts.push(product);
    }
    
    return orderProducts;
};

/**
 * Update stock for order items
 */
const updateStockForOrder = async (cartItems) => {
    try {
        for (const item of cartItems) {
            // Find the product containing this variant
            const product = await Product.findOne({
                "variants._id": item.variation
            });
            
            if (!product) {
                console.error(`Product not found for variant ${item.variation}`);
                continue;
            }
            
            // Find the variant
            const variant = product.variants.id(item.variation);
            
            if (!variant) {
                console.error(`Variant ${item.variation} not found in product`);
                continue;
            }
            
            // Find the size and reduce stock
            const sizeItem = variant.sizes.find(s => s.size === item.size);
            
            if (sizeItem) {
                sizeItem.stock -= item.quantity;
                
                // Ensure stock doesn't go negative
                if (sizeItem.stock < 0) {
                    sizeItem.stock = 0;
                }
                
                await product.save();
            } else {
                console.error(`Size ${item.size} not found in variant ${item.variation}`);
            }
        }
    } catch (error) {
        console.error("Error updating stock:", error);
        throw error;
    }
};

/**
 * Build shipping address from address document
 */
const buildShippingAddress = (address) => {
    return {
        name: address.name,
        label: address.label,
        type: address.type || "HOME",
        house_number: address.house_number,
        street: address.street || "",
        locality: address.locality || "",
        city: address.city,
        state: address.state,
        pincode: address.pincode.toString(),
        phone_number: address.phone_number
    };
};

/**
 * Get estimated delivery date (3 days from now)
 */
const getEstimatedDelivery = () => {
    const estimatedDelivery = new Date();
    estimatedDelivery.setDate(estimatedDelivery.getDate() + 3);
    return estimatedDelivery;
};

/**
 * Update coupon usage for user
 */
const updateCouponUsage = async (couponCode, userId) => {
    console.log(`\n[UPDATE COUPON USAGE] Called with code: ${couponCode}, userId: ${userId}`);
    
    if (!couponCode) {
        console.log('[UPDATE COUPON USAGE] ❌ No coupon code provided');
        return;
    }
    
    const coupon = await Coupon.findOne({ code: couponCode });
    
    if (!coupon) {
        console.log(`[UPDATE COUPON USAGE] ❌ Coupon not found: ${couponCode}`);
        return;
    }
    
    console.log(`[UPDATE COUPON USAGE] ✅ Coupon found: ${coupon.code}`);
    console.log(`[UPDATE COUPON USAGE] Current usedBy array:`, JSON.stringify(coupon.usedBy, null, 2));
    
    // Find user in usedBy array
    let userFound = false;
    
    for (const item of coupon.usedBy) {
        if (item.userId && item.userId.toString() === userId.toString()) {
            const oldCount = item.count;
            item.count += 1;
            console.log(`[UPDATE COUPON USAGE] 📊 User found! Updated count: ${oldCount} → ${item.count}`);
            userFound = true;
            break;
        }
    }
    
    // Add new user if not found
    if (!userFound) {
        console.log(`[UPDATE COUPON USAGE] 🆕 Adding new user to usedBy array`);
        coupon.usedBy.push({
            userId: userId,
            count: 1
        });
    }
    
    await coupon.save();
    console.log(`[UPDATE COUPON USAGE] ✅ Saved successfully!\n`);
};

/**
 * Clear cart and coupon session
 */
const clearCartAndSession = async (userId, session) => {
    await Cart.deleteMany({ userId: userId });
    
    if (session) {
        delete session.appliedCoupon;
    }
};

/**
 * Add refund to wallet
 */
const addRefundToWallet = async (userId, amount, orderNumber, orderId) => {
    const user = await userModel.findById(userId);
    
    if (!user) {
        return;
    }
    
    // Add to wallet
    user.wallet = (user.wallet || 0) + amount;
    await user.save();
    
    // Create wallet transaction
    await WalletTransaction.create({
        user_id: userId,
        amount: amount,
        type: "credit",
        description: `Refund for cancelled item - Order #${orderNumber}`,
        order_id: orderId
    });
};

/**
 * Calculate refund amount for product
 */
const calculateProductRefund = (product) => {
    const productTotal = product.price * product.quantity;
    const couponDiscount = product.coupon_discount_allocated || 0;
    return productTotal - couponDiscount;
};

/**
 * Restore stock after cancellation
 */
const restoreStock = async (product) => {
    try {
        // Get the full product with variants
        const fullProduct = await Product.findOne({
            "variants._id": product.variation
        });
        
        if (!fullProduct) {
            console.warn(`Product not found for stock restoration: variation ${product.variation}`);
            // Don't throw - product might be deleted, just log and continue
            return;
        }
        
        // Find the variant
        const variant = fullProduct.variants.id(product.variation);
        
        if (!variant) {
            console.warn(`Variant not found for stock restoration: ${product.variation}`);
            return;
        }
        
        // Find the size and restore stock
        const sizeItem = variant.sizes.find(s => s.size === product.size);
        
        if (sizeItem) {
            sizeItem.stock += product.quantity;
            await fullProduct.save();
            console.log(`Stock restored: ${product.quantity} units for ${fullProduct.name}`);
        } else {
            console.warn(`Size not found for stock restoration: ${product.size}`);
        }
    } catch (error) {
        console.error("Error restoring stock:", error);
        // Don't throw - allow cancellation to proceed even if stock restoration fails
    }
};

// =====================================================
// 1. PLACE ORDER
// =====================================================

const placeOrder = async (userId, body, session) => {
    const addressId = body.addressId;
    const paymentMethod = body.paymentMethod || "COD";
    
    // Validate user
    if (!userId) {
        return {
            success: false,
            statusCode: 401,
            message: MESSAGES.USER_NOT_AUTHENTICATED
        };
    }
    
    // Validate address
    if (!addressId) {
        return {
            success: false,
            statusCode: 400,
            message: "Please select an address"
        };
    }
    
    // Get cart details
    const cart = await calculateCartTotals(userId, session);
    
    if (!cart.success) {
        return {
            success: false,
            statusCode: 400,
            message: cart.message || "Unable to calculate cart"
        };
    }
    
    if (!cart.items || cart.items.length === 0) {
        return {
            success: false,
            statusCode: 400,
            message: "Your cart is empty"
        };
    }
    
    // Get address
    const address = await Address.findById(addressId);
    
    if (!address) {
        return {
            success: false,
            statusCode: 404,
            message: "Address not found"
        };
    }
    
    // Extract cart values
    const subtotal = cart.subtotal;
    const shipping = cart.shipping;
    const couponDiscount = cart.couponDiscount || 0;
    const couponCode = cart.appliedCouponCode;
    const total = cart.total;
    
    // Validate COD limit
    if (!isValidCODOrder(paymentMethod, total)) {
        return {
            success: false,
            statusCode: 400,
            message: "COD is available only for orders below Rs 1000"
        };
    }
    
    // Build order data
    const orderProducts = buildOrderProducts(cart.items, couponDiscount, subtotal);
    const shippingAddress = buildShippingAddress(address);
    const orderNumber = await generateOrderNumber();
    const estimatedDelivery = getEstimatedDelivery();
    
    // ==================================================
    // COD PAYMENT
    // ==================================================
    
    if (paymentMethod === "COD") {
        const order = new Order({
            order_number: orderNumber,
            user_id: userId,
            products: orderProducts,
            subtotal: subtotal,
            tax: 0,
            shipping_charge: shipping,
            coupon_discount: couponDiscount,
            applied_coupon_code: couponCode,
            total: total,
            shipping_address: shippingAddress,
            payment_method: "COD",
            payment_status: "PENDING",
            status: "ORDERED",
            estimated_delivery_date: estimatedDelivery
        });
        
        const savedOrder = await order.save();
        
        // Reduce stock
        await updateStockForOrder(cart.items);
        
        // Clear cart and session
        await clearCartAndSession(userId, session);
        
        // Update coupon
        await updateCouponUsage(couponCode, userId);
        
        // Process referral reward for first order
        await referralService.processReferralReward(userId, total);
        
        return {
            success: true,
            statusCode: 200,
            orderId: savedOrder._id,
            orderNumber: savedOrder.order_number,
            message: "Order placed successfully"
        };
    }
    
    // ==================================================
    // WALLET PAYMENT
    // ==================================================
    
    if (paymentMethod === "WALLET") {
        const user = await userModel.findById(userId);
        
        if (!user) {
            return {
                success: false,
                statusCode: 404,
                message: MESSAGES.USER_NOT_FOUND
            };
        }
        
        const walletBalance = user.wallet || 0;
        
        if (walletBalance < total) {
            return {
                success: false,
                statusCode: 400,
                message: "Insufficient wallet balance"
            };
        }
        
        const order = new Order({
            order_number: orderNumber,
            user_id: userId,
            products: orderProducts,
            subtotal: subtotal,
            tax: 0,
            shipping_charge: shipping,
            coupon_discount: couponDiscount,
            applied_coupon_code: couponCode,
            total: total,
            shipping_address: shippingAddress,
            payment_method: "WALLET",
            payment_status: "COMPLETED",
            status: "ORDERED",
            estimated_delivery_date: estimatedDelivery
        });
        
        const savedOrder = await order.save();
        
        // Deduct from wallet
        user.wallet = walletBalance - total;
        await user.save();
        
        // Create wallet transaction
        await WalletTransaction.create({
            user_id: userId,
            amount: total,
            type: "debit",
            description: `Payment for Order #${orderNumber}`,
            order_id: savedOrder._id
        });
        
        // Reduce stock
        await updateStockForOrder(cart.items);
        
        // Clear cart and session
        await clearCartAndSession(userId, session);
        
        // Update coupon
        await updateCouponUsage(couponCode, userId);
        
        // Process referral reward for first order
        await referralService.processReferralReward(userId, total);
        
        return {
            success: true,
            statusCode: 200,
            orderId: savedOrder._id,
            orderNumber: savedOrder.order_number,
            message: "Order placed using wallet"
        };
    }
    
    // ==================================================
    // RAZORPAY PAYMENT
    // ==================================================
    
    if (paymentMethod === "RAZORPAY" || paymentMethod === "ONLINE") {
        if (!razorpayInstance) {
            return {
                success: false,
                statusCode: 500,
                message: "Razorpay is not configured"
            };
        }
        
        const pendingOrder = {
            userId: userId,
            orderProducts: orderProducts,
            subtotal: subtotal,
            shipping: shipping,
            couponDiscount: couponDiscount,
            couponCode: couponCode,
            total: total,
            shippingAddress: shippingAddress,
            estimatedDelivery: estimatedDelivery,
            cartItems: cart.items // Store cart items for stock update
        };
        
        // Save in session (15 minutes expiry)
        session.pendingOrder = pendingOrder;
        session.pendingOrderExpiry = Date.now() + 15 * 60 * 1000;
        
        // Create Razorpay order
        const razorpayOrder = await createRazorpayOrder(total, orderNumber);
        
        return {
            success: true,
            statusCode: 200,
            key: process.env.RAZORPAY_KEY_ID,
            amount: razorpayOrder.amount,
            currency: razorpayOrder.currency,
            razorpayOrderId: razorpayOrder.id,
            orderNumber: orderNumber,
            message: "Proceed to payment"
        };
    }
    
    // Invalid payment method
    return {
        success: false,
        statusCode: 400,
        message: "Invalid payment method"
    };
};

// =====================================================
// 2. CREATE RAZORPAY ORDER
// =====================================================

const createRazorpayOrder = async (amount, orderId) => {
    const amountInPaise = Math.round(amount * 100);
    
    const options = {
        amount: amountInPaise,
        currency: "INR",
        receipt: orderId.toString()
    };
    
    try {
        const order = await razorpayInstance.orders.create(options);
        return order;
    } catch (error) {
        console.error("Razorpay error:", error);
        throw new Error("Unable to create Razorpay order");
    }
};

// =====================================================
// 3. VERIFY RAZORPAY PAYMENT
// =====================================================

const verifyPayment = async (body, session) => {
    try {
        const razorpayOrderId = body.razorpay_order_id;
        const razorpayPaymentId = body.razorpay_payment_id;
        const razorpaySignature = body.razorpay_signature;
        
        // Validate payment details
        if (!razorpayOrderId || !razorpayPaymentId || !razorpaySignature) {
            return {
                success: false,
                statusCode: 400,
                message: "Payment details are missing"
            };
        }
        
        // Generate signature
        const generatedSignature = crypto
            .createHmac("sha256", process.env.RAZORPAY_KEY_SECRET)
            .update(razorpayOrderId + "|" + razorpayPaymentId)
            .digest("hex");
        
        // Verify signature
        if (generatedSignature !== razorpaySignature) {
            delete session.pendingOrder;
            delete session.pendingOrderExpiry;
            
            return {
                success: false,
                statusCode: 400,
                message: "Payment verification failed"
            };
        }
        
        // Get pending order
        const pendingOrder = session.pendingOrder;
        
        if (!pendingOrder) {
            return {
                success: false,
                statusCode: 400,
                message: "Pending order not found"
            };
        }
        
        // Check expiry
        if (Date.now() > session.pendingOrderExpiry) {
            delete session.pendingOrder;
            delete session.pendingOrderExpiry;
            
            return {
                success: false,
                statusCode: 400,
                message: "Payment session expired"
            };
        }
        
        // Generate order number
        const orderNumber = await generateOrderNumber();
        
        // Create order
        const order = new Order({
            order_number: orderNumber,
            user_id: pendingOrder.userId,
            products: pendingOrder.orderProducts,
            subtotal: pendingOrder.subtotal,
            tax: 0,
            shipping_charge: pendingOrder.shipping,
            coupon_discount: pendingOrder.couponDiscount,
            applied_coupon_code: pendingOrder.couponCode,
            total: pendingOrder.total,
            shipping_address: pendingOrder.shippingAddress,
            payment_method: "RAZORPAY",
            payment_status: "COMPLETED",
            status: "ORDERED",
            estimated_delivery_date: pendingOrder.estimatedDelivery,
            razorpay: {
                order_id: razorpayOrderId,
                payment_id: razorpayPaymentId,
                signature: razorpaySignature
            }
        });
        
        const savedOrder = await order.save();
        
        // Reduce stock
        await updateStockForOrder(pendingOrder.cartItems);
        
        // Clear cart
        await Cart.deleteMany({ userId: pendingOrder.userId });
        
        // Update coupon
        await updateCouponUsage(pendingOrder.couponCode, pendingOrder.userId);
        
        // Process referral reward for first order
        await referralService.processReferralReward(pendingOrder.userId, pendingOrder.total);
        
        // Clear session
        delete session.pendingOrder;
        delete session.pendingOrderExpiry;
        delete session.appliedCoupon;
        
        return {
            success: true,
            statusCode: 200,
            orderId: savedOrder._id,
            orderNumber: savedOrder.order_number,
            message: "Payment verified and order placed successfully"
        };
    } catch (error) {
        console.error("Payment verification error:", error);
        
        delete session.pendingOrder;
        delete session.pendingOrderExpiry;
        
        return {
            success: false,
            statusCode: 500,
            message: "Payment verification failed"
        };
    }
};

// =====================================================
// 4. GET USER ORDERS (WITH PAGINATION)
// =====================================================

const getUserOrders = async (userId, query) => {
    try {
        // Fetch user details for navbar
        const user = await userModel.findById(userId).select('name');
        const userName = user ? user.name : "";
        
        // Get cart and wishlist counts for navbar
        const Cart = require("../../models/cartModel");
        const Wishlist = require("../../models/wishlistModel");
        
        const cart = await Cart.findOne({ userId: userId });
        const cartCount = (cart && cart.items) ? cart.items.length : 0;
        
        const wishlist = await Wishlist.findOne({ userId: userId });
        const wishlistCount = (wishlist && wishlist.items) ? wishlist.items.length : 0;
        
        // Parse query parameters (clean like category service)
        const search = query.search ? query.search.trim() : "";
        const status = query.status || "";
        const dateFilter = query.dateFilter || "";
        const page = Math.max(parseInt(query.page) || 1, 1);
        const limit = parseInt(query.limit) || 10;
        const skip = (page - 1) * limit;
        
        // Build filter
        const filter = { user_id: userId };
        
        // Search using regex (like category service)
        if (search) {
            const searchRegex = { $regex: search, $options: "i" };
            filter.$or = [
                { order_number: searchRegex },
                { "products.name": searchRegex }
            ];
        }
        
        // Status filter
        if (status) {
            filter.status = status;
        }
        
        // Date filter
        if (dateFilter) {
            const days = parseInt(dateFilter);
            const date = new Date();
            date.setDate(date.getDate() - days);
            filter.createdAt = { $gte: date };
        }
        
        // Get total count first
        const totalOrders = await Order.countDocuments(filter);
        const totalPages = Math.ceil(totalOrders / limit) || 1;
        
        // Get orders
        const orders = await Order.find(filter)
            .sort({ createdAt: -1 })
            .skip(skip)
            .limit(limit);
        
        return {
            success: true,
            orders: orders,
            currentPage: page,
            totalPages: totalPages,
            totalOrders: totalOrders,
            hasPrevPage: page > 1,
            hasNextPage: page < totalPages,
            prevPage: page - 1,
            nextPage: page + 1,
            search: search,
            status: status,
            dateFilter: dateFilter,
            name: userName,
            cartCount: cartCount,
            wishlistCount: wishlistCount,
            formatDate: formatDate
        };
    } catch (error) {
        console.error("Get orders error:", error);
        
        return {
            success: false,
            orders: [],
            currentPage: 1,
            totalPages: 0,
            totalOrders: 0,
            hasPrevPage: false,
            hasNextPage: false,
            prevPage: 0,
            nextPage: 2,
            search: "",
            status: "",
            dateFilter: "",
            name: "",
            cartCount: 0,
            wishlistCount: 0,
            formatDate: formatDate
        };
    }
};

// =====================================================
// 5. GET ORDER DETAILS
// =====================================================

const getOrderDetails = async (orderId, userId) => {
    try {
        const order = await Order.findOne({
            _id: orderId,
            user_id: userId
        }).populate("user_id", "firstName lastName email");
        
        if (!order) {
            return {
                success: false,
                message: MESSAGES.ORDER_NOT_FOUND
            };
        }
        
        let name = "";
        if (order.user_id) {
            name = order.user_id.firstName + " " + order.user_id.lastName;
        }
        
        return {
            success: true,
            data: {
                order: order,
                name: name,
                formatDate: formatDate,
                formatDateTime: formatDateTime
            }
        };
    } catch (error) {
        console.error("Get order details error:", error);
        
        return {
            success: false,
            message: "Unable to get order details"
        };
    }
};

// =====================================================
// 6. CANCEL ORDER
// =====================================================

const cancelOrder = async (orderId, userId, body = {}) => {
    try {
        const reason = body?.reason || "Cancelled by customer";
        const comments = body?.comments || "";
        const productId = body?.productId;
        
        // Find order
        const order = await Order.findOne({
            _id: orderId,
            user_id: userId
        });
        
        if (!order) {
            return {
                success: false,
                statusCode: 404,
                message: MESSAGES.ORDER_NOT_FOUND
            };
        }
        
        // Validate order status
        if (order.status === "CANCELLED") {
            return {
                success: false,
                statusCode: 400,
                message: "Order already cancelled"
            };
        }
        
        if (order.status === "DELIVERED") {
            return {
                success: false,
                statusCode: 400,
                message: "Delivered order cannot be cancelled"
            };
        }
        
        // ==================================================
        // CANCEL SINGLE PRODUCT
        // ==================================================
        
        if (productId) {
            const product = order.products.id(productId);
            
            if (!product) {
                return {
                    success: false,
                    statusCode: 404,
                    message: "Product not found in order"
                };
            }
            
            // Validate product status
            if (product.status === "CANCELLED") {
                return {
                    success: false,
                    statusCode: 400,
                    message: "Product already cancelled"
                };
            }
            
            if (product.status === "DELIVERED") {
                return {
                    success: false,
                    statusCode: 400,
                    message: "Delivered product cannot be cancelled"
                };
            }
            
            if (product.status !== "ORDERED") {
                return {
                    success: false,
                    statusCode: 400,
                    message: "This product cannot be cancelled now"
                };
            }
            
            // Cancel product
            product.status = "CANCELLED";
            product.cancellation_reason = reason;
            product.cancellation_comments = comments;
            product.cancelled_at = new Date();
            
            // Calculate refund
            const refundAmount = calculateProductRefund(product);
            
            // Restore stock
            await restoreStock(product);
            
            // Check if all products cancelled
            let allCancelled = true;
            for (const item of order.products) {
                if (item.status !== "CANCELLED") {
                    allCancelled = false;
                    break;
                }
            }
            
            if (allCancelled) {
                order.status = "CANCELLED";
                order.cancelled_at = new Date();
            }
            
            await order.save();
            
            // Process refund if payment completed
            if (order.payment_status === "COMPLETED") {
                await addRefundToWallet(userId, refundAmount, order.order_number, order._id);
            }
            
            return {
                success: true,
                statusCode: 200,
                message: "Product cancelled successfully",
                refundAmount: refundAmount,
                paymentCompleted: order.payment_status === "COMPLETED"
            };
        }
        
        // ==================================================
        // CANCEL FULL ORDER
        // ==================================================
        
        let refundAmount = 0;
        
        for (const product of order.products) {
            if (product.status === "CANCELLED") {
                continue;
            }
            
            product.status = "CANCELLED";
            product.cancellation_reason = reason;
            product.cancellation_comments = comments;
            product.cancelled_at = new Date();
            
            // Calculate refund
            refundAmount += calculateProductRefund(product);
            
            // Restore stock
            await restoreStock(product);
        }
        
        order.status = "CANCELLED";
        order.cancelled_at = new Date();
        order.cancellation_reason = reason;
        
        await order.save();
        
        // Process refund if payment completed
        if (order.payment_status === "COMPLETED") {
            await addRefundToWallet(userId, refundAmount, order.order_number, order._id);
        }
        
        return {
            success: true,
            statusCode: 200,
            message: "Order cancelled successfully",
            refundAmount: refundAmount,
            paymentCompleted: order.payment_status === "COMPLETED"
        };
    } catch (error) {
        console.error("Cancel order error:", error);
        
        return {
            success: false,
            statusCode: 500,
            message: error.message
        };
    }
};

// =====================================================
// 7. REQUEST RETURN
// =====================================================

const requestReturn = async (userId, body) => {
    try {
        const orderId = body.orderId;
        const productId = body.productId;
        const reason = body.reason;
        const comments = body.comments || "";
        
        // Validate required fields
        if (!orderId || !productId || !reason) {
            return {
                success: false,
                statusCode: 400,
                message: "Order, product and reason are required"
            };
        }
        
        // Find order
        const order = await Order.findOne({
            _id: orderId,
            user_id: userId
        });
        
        if (!order) {
            return {
                success: false,
                statusCode: 404,
                message: MESSAGES.ORDER_NOT_FOUND
            };
        }
        
        // Find product
        const product = order.products.id(productId);
        
        if (!product) {
            return {
                success: false,
                statusCode: 404,
                message: "Product not found"
            };
        }
        
        // Validate product status
        if (product.status === "RETURN_REQUESTED") {
            return {
                success: false,
                statusCode: 400,
                message: "Return already requested"
            };
        }
        
        if (product.status !== "DELIVERED") {
            return {
                success: false,
                statusCode: 400,
                message: "Only delivered products can be returned"
            };
        }
        
        // Create return request
        product.status = "RETURN_REQUESTED";
        product.return_details = {
            reason: reason,
            comments: comments,
            requested_at: new Date(),
            status: "PENDING"
        };
        
        await order.save();
        
        return {
            success: true,
            statusCode: 200,
            message: "Return request submitted successfully"
        };
    } catch (error) {
        console.error("Return request error:", error);
        
        return {
            success: false,
            statusCode: 500,
            message: error.message
        };
    }
};

// =====================================================
// 8. ORDER SUCCESS
// =====================================================

const getOrderSuccess = async (orderId, userId) => {
    try {
        const order = await Order.findOne({
            _id: orderId,
            user_id: userId
        }).populate("user_id", "firstName lastName");
        
        if (!order) {
            return {
                success: false,
                message: MESSAGES.ORDER_NOT_FOUND
            };
        }
        
        let name = "";
        if (order.user_id) {
            name = order.user_id.firstName + " " + order.user_id.lastName;
        }
        
        return {
            success: true,
            order: order,
            name: name
        };
    } catch (error) {
        console.error("Order success error:", error);
        
        return {
            success: false,
            message: "Unable to get order"
        };
    }
};

// =====================================================
// 9. ORDER FAILURE
// =====================================================

const getOrderFailure = async (session) => {
    if (session.pendingOrder) {
        delete session.pendingOrder;
        delete session.pendingOrderExpiry;
    }
    
    return {
        success: true,
        order: {
            _id: null,
            orderNumber: "N/A",
            total: 0,
            paymentDetails: {
                method: "RAZORPAY",
                status: "FAILED"
            },
            failureReason: "Payment cancelled or failed"
        },
        name: ""
    };
};

// =====================================================
// 10. PAYMENT CANCELLATION
// =====================================================

const handlePaymentCancellation = async (session) => {
    if (session.pendingOrder) {
        delete session.pendingOrder;
        delete session.pendingOrderExpiry;
    }
    
    return {
        success: true,
        message: "Payment cancelled successfully"
    };
};

// =====================================================
// 11. DOWNLOAD INVOICE
// =====================================================

const downloadInvoice = async (orderId, userId) => {
    const { generateInvoicePDF } = require('../../utils/invoiceGenerator');
    
    const order = await Order.findOne({
        _id: orderId,
        user_id: userId
    }).populate("user_id", "firstName lastName email");
    
    if (!order) {
        return {
            success: false,
            message: MESSAGES.ORDER_NOT_FOUND
        };
    }
    
    try {
        const pdfBuffer = await generateInvoicePDF(order);
        
        return {
            success: true,
            invoice: pdfBuffer,
            fileName: `Invoice-${order.order_number}.pdf`,
            contentType: 'application/pdf'
        };
    } catch (error) {
        console.error('Invoice generation error:', error);
        return {
            success: false,
            message: 'Failed to generate invoice'
        };
    }
};

// =====================================================
// EXPORT ALL FUNCTIONS
// =====================================================

module.exports = {
    placeOrder,
    createRazorpayOrder,
    verifyPayment,
    getUserOrders,
    getOrderDetails,
    cancelOrder,
    requestReturn,
    getOrderSuccess,
    getOrderFailure,
    handlePaymentCancellation,
    downloadInvoice
};
