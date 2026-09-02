const Order = require("../../models/orderModel");
const User = require("../../models/userModel");
const Product = require("../../models/productModel");

/**
 * Get paginated order list with search, filter, and sort
 */
const getOrderList = async ({ page = 1, limit = 10, search = "", status = "", sortBy = "ordered_at", sortOrder = "desc" }) => {
    const skip = (page - 1) * limit;

    // Build query
    const query = {};

    // Search by order number or user name
    if (search) {
        const users = await User.find({
            $or: [
                { firstName: new RegExp(search, "i") },
                { lastName: new RegExp(search, "i") },
                { email: new RegExp(search, "i") }
            ]
        }).select("_id");

        const userIds = users.map(u => u._id);

        query.$or = [
            { order_number: new RegExp(search, "i") },
            { user_id: { $in: userIds } }
        ];
    }

    // Filter by status
    if (status) {
        query.status = status;
    }

    // Build sort object
    const sort = {};
    sort[sortBy] = sortOrder === "desc" ? -1 : 1;

    // Get total count
    const totalOrders = await Order.countDocuments(query);

    // Get orders
    const orders = await Order.find(query)
        .populate("user_id", "firstName lastName email phoneNumber")
        .sort(sort)
        .skip(skip)
        .limit(limit)
        .lean();

    // Calculate pagination
    const totalPages = Math.ceil(totalOrders / limit);

    return {
        orders,
        currentPage: page,
        totalPages,
        totalOrders
    };
};

/**
 * Get order details by ID
 */
const getOrderDetail = async (orderId) => {
    const order = await Order.findById(orderId)
        .populate("user_id", "firstName lastName email phoneNumber")
        .lean();

    if (!order) {
        throw new Error("Order not found");
    }

    // Populate product details for each item
    for (let product of order.products) {
        // Note: The order model references 'product_variation' which doesn't exist
        // We'll need to handle this gracefully
        product.productDetails = null;
    }

    return order;
};

/**
 * Update overall order status
 */
const updateOrderStatus = async (orderId, newStatus) => {
    const validStatuses = [
        'PENDING', 'ORDERED', 'SHIPPED', 'OUT_FOR_DELIVERY', 
        'DELIVERED', 'CANCELLED', 'RETURNED', 'IN_PROGRESS',
        'PARTIALLY_DELIVERED', 'PARTIALLY_SHIPPED'
    ];

    if (!validStatuses.includes(newStatus)) {
        throw new Error("Invalid status");
    }

    const order = await Order.findById(orderId);
    if (!order) {
        throw new Error("Order not found");
    }

    order.status = newStatus;

    // If delivered, set delivered_at timestamp
    if (newStatus === "DELIVERED" && !order.delivered_at) {
        order.delivered_at = new Date();
        
        // Update all product statuses to DELIVERED
        order.products.forEach(product => {
            if (product.status !== "CANCELLED" && product.status !== "RETURNED") {
                product.status = "DELIVERED";
            }
        });
    }

    // If cancelled, update all products
    if (newStatus === "CANCELLED") {
        order.products.forEach(product => {
            if (product.status !== "DELIVERED" && product.status !== "RETURNED") {
                product.status = "CANCELLED";
            }
        });
        
        // TODO: Restore stock for cancelled items
    }

    await order.save();
    return order;
};

/**
 * Update individual product status within an order
 */
const updateProductStatus = async (orderId, productId, newStatus) => {
    const validProductStatuses = [
        'ORDERED', 'SHIPPED', 'OUT_FOR_DELIVERY', 'DELIVERED',
        'CANCELLED', 'RETURN_REQUESTED', 'RETURNED'
    ];

    if (!validProductStatuses.includes(newStatus)) {
        throw new Error("Invalid product status");
    }

    const order = await Order.findById(orderId);
    if (!order) {
        throw new Error("Order not found");
    }

    const product = order.products.id(productId);
    if (!product) {
        throw new Error("Product not found in order");
    }

    product.status = newStatus;

    // Update overall order status based on product statuses
    const allStatuses = order.products.map(p => p.status);
    
    if (allStatuses.every(s => s === "DELIVERED")) {
        order.status = "DELIVERED";
        order.delivered_at = new Date();
    } else if (allStatuses.every(s => s === "CANCELLED")) {
        order.status = "CANCELLED";
    } else if (allStatuses.every(s => s === "RETURNED")) {
        order.status = "RETURNED";
    } else if (allStatuses.some(s => s === "DELIVERED") && allStatuses.some(s => s !== "DELIVERED")) {
        order.status = "PARTIALLY_DELIVERED";
    } else if (allStatuses.some(s => s === "SHIPPED") && allStatuses.some(s => s !== "SHIPPED")) {
        order.status = "PARTIALLY_SHIPPED";
    } else if (allStatuses.every(s => s === "SHIPPED")) {
        order.status = "SHIPPED";
    } else if (allStatuses.every(s => s === "OUT_FOR_DELIVERY")) {
        order.status = "OUT_FOR_DELIVERY";
    }

    // TODO: If cancelled, restore stock

    await order.save();
    return order;
};

/**
 * Cancel entire order
 */
const cancelOrder = async (orderId, reason = "") => {
    const order = await Order.findById(orderId);
    if (!order) {
        throw new Error("Order not found");
    }

    if (order.status === "DELIVERED" || order.status === "CANCELLED") {
        throw new Error("Cannot cancel delivered or already cancelled order");
    }

    order.status = "CANCELLED";
    order.products.forEach(product => {
        if (product.status !== "DELIVERED") {
            product.status = "CANCELLED";
        }
    });

    order.notes = reason ? `Cancellation reason: ${reason}` : order.notes;

    // TODO: Restore stock for all cancelled items
    // TODO: Process refund if payment was completed

    await order.save();
    return order;
};

/**
 * Verify return request (approve or reject)
 */
const verifyReturn = async (orderId, productId, approved, refundAmount = 0) => {
    const order = await Order.findById(orderId);
    if (!order) {
        throw new Error("Order not found");
    }

    const product = order.products.id(productId);
    if (!product) {
        throw new Error("Product not found in order");
    }

    if (product.status !== "RETURN_REQUESTED") {
        throw new Error("No return request found for this product");
    }

    if (approved) {
        product.status = "RETURNED";
        product.return_details.status = "APPROVED";
        product.return_details.refundAmount = refundAmount || product.price * product.quantity;
        
        // Refund to user wallet
        const User = require("../../models/userModel");
        const WalletTransaction = require("../../models/walletModel");
        
        const user = await User.findById(order.user_id);
        if (user) {
            const refundAmt = product.return_details.refundAmount;
            user.wallet = (user.wallet || 0) + refundAmt;
            await user.save();
            
            // Create wallet transaction
            await WalletTransaction.create({
                user_id: order.user_id,
                amount: refundAmt,
                type: "credit",
                description: `Refund for returned product in Order #${order.order_number}`
            });
        }
        
        // TODO: Restore stock
    } else {
        // Reject return - keep status as DELIVERED
        product.status = "DELIVERED";
        product.return_details.status = "REJECTED";
    }

    // Update overall order status
    const allReturned = order.products.every(p => p.status === "RETURNED");
    if (allReturned) {
        order.status = "RETURNED";
    }

    await order.save();
    return order;
};

module.exports = {
    getOrderList,
    getOrderDetail,
    updateOrderStatus,
    updateProductStatus,
    cancelOrder,
    verifyReturn
};
