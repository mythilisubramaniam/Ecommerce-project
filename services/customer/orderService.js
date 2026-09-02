const userModel = require("../../models/userModel");
const ProductVariation = require("../../models/productVariationModel");
const Address = require("../../models/addressModel");
const Cart = require("../../models/cartModel");
const Order = require("../../models/orderModel");
const WalletTransaction = require("../../models/walletModel");
const Coupon = require("../../models/couponModel");

const {
    generateOrderNumber
} = require("../../utils/orderNumberGenerator");

const razorpayInstance = require("../../config/razorpay");

const {
    calculateCartTotals
} = require("../../utils/cartCalculator");

const crypto = require("crypto");
// const PDFDocument = require("pdfkit"); // TODO: Install pdfkit for invoice generation

const {
    formatDate,
    formatDateTime,
    formatDateForInput
} = require("../../utils/dateFormatter");


// ======================================================
// PLACE ORDER
// ======================================================

const placeOrder = async (userId, body, session) => {

    const {
        addressId,
        paymentMethod = "COD"
    } = body;


    // -----------------------------
    // Validation
    // -----------------------------

    if (!addressId || !paymentMethod) {
        return {
            success: false,
            statusCode: 400,
            message: "Missing required fields: addressId or paymentMethod"
        };
    }


    if (!userId) {
        return {
            success: false,
            statusCode: 401,
            message: "User not authenticated"
        };
    }


    // -----------------------------
    // Get cart details
    // -----------------------------

    const cartCalculation =
        await calculateCartTotals(userId, session);


    if (!cartCalculation.success) {
        return {
            success: false,
            statusCode: 400,
            message:
                cartCalculation.message ||
                "Unable to calculate cart totals"
        };
    }


    if (cartCalculation.items.length === 0) {
        return {
            success: false,
            statusCode: 400,
            message: "No available products to order"
        };
    }


    // -----------------------------
    // Get address
    // -----------------------------

    const address = await Address.findById(addressId);


    if (!address) {
        return {
            success: false,
            statusCode: 400,
            message: "Shipping address not found"
        };
    }


    // -----------------------------
    // Cart totals
    // -----------------------------

    const subtotal = cartCalculation.subtotal;

    const shipping_charge =
        cartCalculation.shipping;

    const couponDiscount =
        cartCalculation.couponDiscount;

    const appliedCouponCode =
        cartCalculation.appliedCouponCode;

    const total =
        cartCalculation.total;


    // -----------------------------
    // COD restriction
    // -----------------------------

    if (
        paymentMethod === "COD" &&
        total > 1000
    ) {
        return {
            success: false,
            statusCode: 400,
            message:
                "Cash on Delivery is not available for orders above Rs 1000. Please choose another payment method."
        };
    }


    // -----------------------------
    // Convert cart items
    // -----------------------------

    const originalSubtotal =
        cartCalculation.items.reduce(
            (sum, item) =>
                sum +
                (item.originalPrice * item.quantity),
            0
        );


    const orderProducts =
        cartCalculation.items.map(item => {

            const originalItemTotal =
                item.originalPrice * item.quantity;


            const couponAllocation =
                couponDiscount > 0
                    ? Math.round(
                        (
                            couponDiscount *
                            originalItemTotal
                        ) /
                        originalSubtotal *
                        100
                    ) / 100
                    : 0;


            return {
                variation: item.variation,

                name: item.name,

                quantity: item.quantity,

                price: item.price,

                original_price:
                    item.originalPrice,

                discount_percentage:
                    Math.round(
                        (
                            item.originalPrice -
                            item.price
                        ) /
                        item.originalPrice *
                        100
                    ),

                appliedOfferType:
                    "Calculated Offer",

                color: item.color,

                size: item.size,

                images: item.images,

                status: "ORDERED",

                coupon_discount_allocated:
                    couponAllocation
            };
        });


    // -----------------------------
    // Stock updates
    // -----------------------------

    const stockUpdates =
        cartCalculation.items.map(item => ({
            updateOne: {
                filter: {
                    _id: item.variation
                },

                update: {
                    $inc: {
                        stock_quantity:
                            -item.quantity
                    }
                }
            }
        }));


    // -----------------------------
    // Shipping address
    // -----------------------------

    const shippingAddress = {
        name: address.name,

        label: address.label,

        type: address.type || "HOME",

        house_number:
            address.house_number,

        street:
            address.street || "",

        locality:
            address.locality,

        city:
            address.city,

        state:
            address.state,

        pincode:
            address.pincode.toString(),

        phone_number:
            address.phone_number
    };


    // -----------------------------
    // Order number
    // -----------------------------

    const orderNumber =
        await generateOrderNumber();


    const estimatedDelivery =
        new Date();

    estimatedDelivery.setDate(
        estimatedDelivery.getDate() + 3
    );


    // ==================================================
    // COD
    // ==================================================

    if (paymentMethod === "COD") {

        const order = new Order({

            order_number:
                orderNumber,

            user_id:
                userId,

            products:
                orderProducts,

            total,

            subtotal,

            tax: 0,

            shipping_charge,

            coupon_discount:
                couponDiscount,

            applied_coupon_code:
                appliedCouponCode,

            shipping_address:
                shippingAddress,

            payment_method:
                paymentMethod,

            estimated_delivery_date:
                estimatedDelivery,

            status:
                "ORDERED",

            payment_status:
                "PENDING"
        });


        const savedOrder =
            await order.save();
        console.log('✅ COD Order saved:', savedOrder.order_number);


        // Reduce stock
        await ProductVariation.bulkWrite(
            stockUpdates
        );
        console.log('✅ Stock reduced');


        // Clear cart
        console.log('🔍 COD - Clearing cart for user:', userId);
        const cartDeleteResult = await Cart.deleteMany({
            user_id: userId
        });
        console.log(`✅ COD - Cart cleared for user ${userId}:`, cartDeleteResult.deletedCount, 'items removed');


        // Coupon usage
        await updateCouponUsage(
            appliedCouponCode,
            userId
        );


        delete session.appliedCoupon;


        return {
            success: true,
            statusCode: 200,

            orderId:
                savedOrder._id,

            orderNumber:
                savedOrder.order_number,

            message:
                "Order placed successfully (COD)"
        };
    }


    // ==================================================
    // WALLET
    // ==================================================

    if (paymentMethod === "WALLET") {

        const user =
            await userModel.findById(userId);


        if (!user) {
            return {
                success: false,
                statusCode: 404,
                message: "User not found"
            };
        }


        const walletBalance =
            user.wallet || 0;


        if (walletBalance < total) {
            return {
                success: false,
                statusCode: 400,
                message: "Not enough wallet balance"
            };
        }


        const order = new Order({

            order_number:
                orderNumber,

            user_id:
                userId,

            products:
                orderProducts,

            total,

            subtotal,

            tax: 0,

            shipping_charge,

            coupon_discount:
                couponDiscount,

            applied_coupon_code:
                appliedCouponCode,

            shipping_address:
                shippingAddress,

            payment_method:
                "WALLET",

            estimated_delivery_date:
                estimatedDelivery,

            status:
                "ORDERED",

            payment_status:
                "COMPLETED"
        });


        const savedOrder =
            await order.save();


        // Deduct wallet
        user.wallet =
            walletBalance - total;

        await user.save();


        // Wallet transaction
        await WalletTransaction.create({

            user_id:
                userId,

            amount:
                total,

            type:
                "debit",

            description:
                `Order payment for Order #${orderNumber}`
        });


        // Reduce stock
        await ProductVariation.bulkWrite(
            stockUpdates
        );


        // Clear cart
        const cartDeleteResult = await Cart.deleteMany({
            user_id: userId
        });
        console.log(`✅ Cart cleared for user ${userId}:`, cartDeleteResult.deletedCount, 'items removed');


        // Coupon
        await updateCouponUsage(
            appliedCouponCode,
            userId
        );


        delete session.appliedCoupon;


        return {
            success: true,
            statusCode: 200,

            orderId:
                savedOrder._id,

            orderNumber:
                savedOrder.order_number,

            message:
                "Order placed successfully using Wallet"
        };
    }


    // ==================================================
    // RAZORPAY
    // ==================================================

    if (
        paymentMethod === "RAZORPAY" ||
        paymentMethod === "RAZOR_PAY" ||
        paymentMethod === "ONLINE"
    ) {

        if (!razorpayInstance) {
            throw new Error(
                "Razorpay is not initialized"
            );
        }


        const orderData = {

            userId,

            orderProducts,

            subtotal,

            shipping_charge,

            couponDiscount,

            appliedCouponCode,

            total,

            shippingAddress,

            paymentMethod,

            estimatedDelivery,

            stockUpdates,

            cartItems:
                cartCalculation.items
        };


        // Save temporary order data
        session.pendingOrder =
            orderData;

        session.pendingOrderExpiry =
            Date.now() +
            (15 * 60 * 1000);


        const razorpayOrder =
            await createRazorpayOrder(
                total,
                `ord_${Date.now()}`
            );


        return {
            success: true,
            statusCode: 200,

            key:
                process.env.RAZORPAY_KEY_ID,

            amount:
                razorpayOrder.amount,

            currency:
                razorpayOrder.currency,

            razorpayOrderId:
                razorpayOrder.id,

            message:
                "Proceed to payment",

            tempOrderData: {
                total,

                orderNumber
            }
        };
    }


    return {
        success: false,
        statusCode: 400,
        message: "Invalid payment method"
    };
};


// ======================================================
// RAZORPAY ORDER
// ======================================================

const createRazorpayOrder =
    async (amount, orderId) => {

        const finalAmount =
            Math.round(amount);

        const amountInPaise =
            finalAmount * 100;


        const orderOptions = {

            amount:
                amountInPaise,

            currency:
                "INR",

            receipt:
                orderId.toString()
        };


        try {

            const order =
                await razorpayInstance.orders.create(
                    orderOptions
                );

            return order;

        } catch (error) {

            let message =
                "Unknown Razorpay error";


            if (error.error) {
                message =
                    error.error.description ||
                    error.error.code ||
                    message;
            }
            else if (error.message) {
                message =
                    error.message;
            }


            throw new Error(
                `Razorpay order creation failed: ${message}`
            );
        }
    };


// ======================================================
// COUPON USAGE
// ======================================================

const updateCouponUsage =
    async (couponCode, userId) => {

        if (!couponCode) {
            return;
        }


        const coupon =
            await Coupon.findOne({
                code: couponCode
            });


        if (!coupon) {
            return;
        }


        const index =
            coupon.usedBy.findIndex(
                user =>
                    user.userId &&
                    user.userId.toString() ===
                    userId.toString()
            );


        if (index >= 0) {

            coupon.usedBy[index].count += 1;

        } else {

            coupon.usedBy.push({
                userId,
                count: 1
            });
        }


        await coupon.save();
    };


// ======================================================
// GET ORDER FAILURE
// ======================================================

const getOrderFailure = async (session) => {
    
    // Clear pending order from session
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
            failureReason: "Payment was cancelled or failed. Please try again."
        },
        name: ""
    };
};


// ======================================================
// GET ORDER SUCCESS
// ======================================================

const getOrderSuccess = async (orderId, userId) => {
    
    try {
        const order = await Order.findOne({
            _id: orderId,
            user_id: userId
        }).populate("user_id", "firstName lastName");
        
        if (!order) {
            return {
                success: false,
                message: "Order not found"
            };
        }
        
        return {
            success: true,
            order: order,
            name: order.user_id ? `${order.user_id.firstName} ${order.user_id.lastName}` : ""
        };
        
    } catch (error) {
        console.error("Error in getOrderSuccess:", error);
        return {
            success: false,
            message: "Error fetching order"
        };
    }
};


// ======================================================
// VERIFY PAYMENT
// ======================================================

const verifyPayment = async (body, session) => {
    
    try {
        const {
            razorpay_order_id,
            razorpay_payment_id,
            razorpay_signature
        } = body;
        
        if (!razorpay_order_id || !razorpay_payment_id || !razorpay_signature) {
            return {
                success: false,
                statusCode: 400,
                message: "Missing payment details"
            };
        }
        
        // Verify signature
        const generatedSignature = crypto
            .createHmac("sha256", process.env.RAZORPAY_KEY_SECRET)
            .update(`${razorpay_order_id}|${razorpay_payment_id}`)
            .digest("hex");
        
        if (generatedSignature !== razorpay_signature) {
            // Clear pending order
            if (session.pendingOrder) {
                delete session.pendingOrder;
                delete session.pendingOrderExpiry;
            }
            
            return {
                success: false,
                statusCode: 400,
                message: "Payment verification failed"
            };
        }
        
        // Payment verified - now create the order
        const pendingOrder = session.pendingOrder;
        
        if (!pendingOrder) {
            return {
                success: false,
                statusCode: 400,
                message: "No pending order found. Session may have expired."
            };
        }
        
        // Check if session expired
        if (Date.now() > session.pendingOrderExpiry) {
            delete session.pendingOrder;
            delete session.pendingOrderExpiry;
            
            return {
                success: false,
                statusCode: 400,
                message: "Order session expired. Please try again."
            };
        }
        
        // Generate order number
        const orderNumber = await generateOrderNumber();
        
        // Create the order
        const order = new Order({
            order_number: orderNumber,
            user_id: pendingOrder.userId,
            products: pendingOrder.orderProducts,
            total: pendingOrder.total,
            subtotal: pendingOrder.subtotal,
            tax: 0,
            shipping_charge: pendingOrder.shipping_charge,
            coupon_discount: pendingOrder.couponDiscount,
            applied_coupon_code: pendingOrder.appliedCouponCode,
            shipping_address: pendingOrder.shippingAddress,
            payment_method: "RAZORPAY",
            estimated_delivery_date: pendingOrder.estimatedDelivery,
            status: "ORDERED",
            payment_status: "COMPLETED",
            razorpay: {
                order_id: razorpay_order_id,
                payment_id: razorpay_payment_id,
                signature: razorpay_signature
            }
        });
        
        const savedOrder = await order.save();
        console.log('✅ Order saved:', savedOrder.order_number);
        
        // Reduce stock
        await ProductVariation.bulkWrite(pendingOrder.stockUpdates);
        console.log('✅ Stock reduced');
        
        // Clear cart
        console.log('🔍 Clearing cart for user:', pendingOrder.userId);
        const cartDeleteResult = await Cart.deleteMany({ user_id: pendingOrder.userId });
        console.log(`✅ Cart cleared for user ${pendingOrder.userId}:`, cartDeleteResult.deletedCount, 'items removed');
        
        // Update coupon usage
        await updateCouponUsage(
            pendingOrder.appliedCouponCode,
            pendingOrder.userId
        );
        
        // Clear session data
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
        console.error("Error in verifyPayment:", error);
        
        // Clear pending order on error
        if (session.pendingOrder) {
            delete session.pendingOrder;
            delete session.pendingOrderExpiry;
        }
        
        return {
            success: false,
            statusCode: 500,
            message: error.message
        };
    }
};


// ======================================================
// GET USER ORDERS
// ======================================================

const getUserOrders = async (userId, query) => {
    
    try {
        const page = parseInt(query.page) || 1;
        const limit = parseInt(query.limit) || 10;
        const skip = (page - 1) * limit;
        
        const searchQuery = query.search || "";
        const statusFilter = query.status || "";
        const dateFilter = query.dateFilter || "";
        
        // Build filter
        const filter = { user_id: userId };
        
        if (searchQuery) {
            filter.$or = [
                { order_number: { $regex: searchQuery, $options: "i" } },
                { "products.name": { $regex: searchQuery, $options: "i" } }
            ];
        }
        
        if (statusFilter) {
            filter.status = statusFilter;
        }
        
        if (dateFilter) {
            const days = parseInt(dateFilter);
            const dateFrom = new Date();
            dateFrom.setDate(dateFrom.getDate() - days);
            filter.createdAt = { $gte: dateFrom };
        }
        
        // Get orders
        const orders = await Order.find(filter)
            .sort({ createdAt: -1 })
            .skip(skip)
            .limit(limit);
        
        const totalOrders = await Order.countDocuments(filter);
        const totalPages = Math.ceil(totalOrders / limit);
        const hasPrevPage = page > 1;
        const hasNextPage = page < totalPages;
        const prevPage = page - 1;
        const nextPage = page + 1;
        
        return {
            success: true,
            orders: orders,
            currentPage: page,
            totalPages: totalPages,
            totalOrders: totalOrders,
            hasPrevPage: hasPrevPage,
            hasNextPage: hasNextPage,
            prevPage: prevPage,
            nextPage: nextPage,
            search: searchQuery,
            status: statusFilter,
            dateFilter: dateFilter,
            name: "",
            formatDate: formatDate
        };
        
    } catch (error) {
        console.error("Error in getUserOrders:", error);
        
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
            formatDate: formatDate
        };
    }
};


// ======================================================
// GET ORDER DETAILS
// ======================================================

const getOrderDetails = async (orderId, userId) => {
    
    try {
        const order = await Order.findOne({
            _id: orderId,
            user_id: userId
        }).populate("user_id", "firstName lastName email");
        
        if (!order) {
            return {
                success: false,
                message: "Order not found"
            };
        }
        
        return {
            success: true,
            data: {
                order: order,
                name: order.user_id ? `${order.user_id.firstName} ${order.user_id.lastName}` : "",
                formatDate: formatDate,
                formatDateTime: formatDateTime
            }
        };
        
    } catch (error) {
        console.error("Error in getOrderDetails:", error);
        
        return {
            success: false,
            message: "Error fetching order details"
        };
    }
};


// ======================================================
// CANCEL ORDER
// ======================================================

const cancelOrder = async (orderId, userId, body) => {
    
    try {
        const { reason } = body;
        
        const order = await Order.findOne({
            _id: orderId,
            user_id: userId
        });
        
        if (!order) {
            return {
                success: false,
                statusCode: 404,
                message: "Order not found"
            };
        }
        
        // Check if order can be cancelled
        if (order.status === "CANCELLED") {
            return {
                success: false,
                statusCode: 400,
                message: "This order has already been cancelled"
            };
        }
        
        if (order.status === "DELIVERED") {
            return {
                success: false,
                statusCode: 400,
                message: "Cannot cancel a delivered order. Please request a return instead."
            };
        }
        
        // Update order status
        order.status = "CANCELLED";
        order.cancelled_at = new Date();
        order.cancellation_reason = reason || "Cancelled by customer";
        
        await order.save();
        
        // Restore stock for all products
        const stockUpdates = order.products.map(product => ({
            updateOne: {
                filter: { _id: product.variation },
                update: { $inc: { stock_quantity: product.quantity } }
            }
        }));
        
        await ProductVariation.bulkWrite(stockUpdates);
        
        // Refund if payment was completed
        if (order.payment_status === "COMPLETED") {
            
            if (order.payment_method === "WALLET" || order.payment_method === "RAZORPAY") {
                // Refund to wallet
                const user = await userModel.findById(userId);
                
                if (user) {
                    user.wallet = (user.wallet || 0) + order.total;
                    await user.save();
                    
                    // Create wallet transaction
                    await WalletTransaction.create({
                        user_id: userId,
                        amount: order.total,
                        type: "credit",
                        description: `Refund for cancelled Order #${order.order_number}`
                    });
                }
            }
        }
        
        return {
            success: true,
            statusCode: 200,
            message: "Order cancelled successfully"
        };
        
    } catch (error) {
        console.error("Error in cancelOrder:", error);
        
        return {
            success: false,
            statusCode: 500,
            message: error.message
        };
    }
};


// ======================================================
// REQUEST RETURN
// ======================================================

const requestReturn = async (userId, body) => {
    
    try {
        const { orderId, productId, reason, comments } = body;
        
        if (!orderId || !productId || !reason) {
            return {
                success: false,
                statusCode: 400,
                message: "Missing required fields"
            };
        }
        
        const order = await Order.findOne({
            _id: orderId,
            user_id: userId
        });
        
        if (!order) {
            return {
                success: false,
                statusCode: 404,
                message: "Order not found"
            };
        }
        
        // Find product in order
        const product = order.products.id(productId);
        
        if (!product) {
            return {
                success: false,
                statusCode: 404,
                message: "Product not found in order"
            };
        }
        
        // Check if product is delivered
        if (product.status !== "DELIVERED") {
            return {
                success: false,
                statusCode: 400,
                message: "Only delivered products can be returned"
            };
        }
        
        // Check if already requested
        if (product.status === "RETURN_REQUESTED") {
            return {
                success: false,
                statusCode: 400,
                message: "Return already requested for this product"
            };
        }
        
        // Update product status
        product.status = "RETURN_REQUESTED";
        product.return_details = {
            reason: reason,
            comments: comments || "",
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
        console.error("Error in requestReturn:", error);
        
        return {
            success: false,
            statusCode: 500,
            message: error.message
        };
    }
};


// ======================================================
// DOWNLOAD INVOICE
// ======================================================

const downloadInvoice = async (orderId, userId, res) => {
    
    try {
        const order = await Order.findOne({
            _id: orderId,
            user_id: userId
        }).populate("user_id", "firstName lastName email");
        
        if (!order) {
            throw new Error("Order not found");
        }
        
        // TODO: Implement PDF generation with pdfkit
        // For now, send a simple text response
        res.setHeader("Content-Type", "text/plain");
        res.setHeader("Content-Disposition", `attachment; filename=invoice-${order.order_number}.txt`);
        
        let invoiceText = `INVOICE - NextStep\n`;
        invoiceText += `=================================\n\n`;
        invoiceText += `Order Number: ${order.order_number}\n`;
        invoiceText += `Order Date: ${formatDate(order.createdAt)}\n`;
        invoiceText += `Customer: ${order.user_id.firstName} ${order.user_id.lastName}\n`;
        invoiceText += `Email: ${order.user_id.email}\n\n`;
        invoiceText += `Shipping Address:\n`;
        invoiceText += `${order.shipping_address.name}\n`;
        invoiceText += `${order.shipping_address.house_number}, ${order.shipping_address.locality}\n`;
        invoiceText += `${order.shipping_address.city}, ${order.shipping_address.state} - ${order.shipping_address.pincode}\n`;
        invoiceText += `Phone: ${order.shipping_address.phone_number}\n\n`;
        invoiceText += `=================================\n`;
        invoiceText += `PRODUCTS:\n`;
        invoiceText += `=================================\n\n`;
        
        order.products.forEach((product, index) => {
            invoiceText += `${index + 1}. ${product.name}\n`;
            invoiceText += `   Quantity: ${product.quantity}\n`;
            invoiceText += `   Price: ₹${product.price} each\n`;
            invoiceText += `   Total: ₹${product.price * product.quantity}\n\n`;
        });
        
        invoiceText += `=================================\n`;
        invoiceText += `SUMMARY:\n`;
        invoiceText += `=================================\n`;
        invoiceText += `Subtotal: ₹${order.subtotal}\n`;
        invoiceText += `Shipping: ₹${order.shipping_charge}\n`;
        
        if (order.coupon_discount > 0) {
            invoiceText += `Coupon Discount: -₹${order.coupon_discount}\n`;
        }
        
        invoiceText += `Total: ₹${order.total}\n\n`;
        invoiceText += `Payment Method: ${order.payment_method}\n`;
        invoiceText += `Payment Status: ${order.payment_status}\n`;
        
        res.send(invoiceText);
        
    } catch (error) {
        console.error("Error in downloadInvoice:", error);
        throw error;
    }
};


// ======================================================
// HANDLE PAYMENT CANCELLATION
// ======================================================

const handlePaymentCancellation = async (session) => {
    
    try {
        // Clear pending order from session
        if (session.pendingOrder) {
            delete session.pendingOrder;
            delete session.pendingOrderExpiry;
        }
        
        return {
            success: true,
            message: "Payment cancelled successfully"
        };
        
    } catch (error) {
        console.error("Error in handlePaymentCancellation:", error);
        
        return {
            success: false,
            message: "Error handling payment cancellation"
        };
    }
};


module.exports = {
    placeOrder,
    createRazorpayOrder,
    getOrderFailure,
    getOrderSuccess,
    verifyPayment,
    getUserOrders,
    getOrderDetails,
    cancelOrder,
    requestReturn,
    downloadInvoice,
    handlePaymentCancellation
};