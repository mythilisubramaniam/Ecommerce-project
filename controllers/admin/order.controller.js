const orderService = require("../../services/admin/orderService");
const { formatDate, formatDateTime } = require("../../utils/dateFormatter");

/**
 * GET /admin/orders - List all orders with search, filter, sort, and pagination
 */
const getOrderList = async (req, res) => {
    try {
        const page = parseInt(req.query.page) || 1;
        const limit = parseInt(req.query.limit) || 10;
        const search = req.query.search || "";
        const status = req.query.status || "";
        const sortBy = req.query.sortBy || "ordered_at";
        const sortOrder = req.query.sortOrder || "desc";

        const result = await orderService.getOrderList({
            page,
            limit,
            search,
            status,
            sortBy,
            sortOrder
        });

        res.render("admin/orders", {
            orders: result.orders,
            currentPage: result.currentPage,
            totalPages: result.totalPages,
            totalOrders: result.totalOrders,
            search,
            status,
            sortBy,
            sortOrder,
            limit
        });

    } catch (err) {
        console.error("getOrderList error:", err.message);
        res.status(500).render("admin/500", { 
            message: "Failed to load orders" 
        });
    }
};


 //GET /admin/orders/:id - View order details

const getOrderDetail = async (req, res) => {
    try {
        const orderId = req.params.id;
        const order = await orderService.getOrderDetail(orderId);

        if (!order) {
            return res.status(404).render("admin/500", { 
                message: "Order not found" 
            });
        }

        res.render("admin/orderDetails", { 
            order,
            name: req.session.adminName || "Admin",
            formatDate,
            formatDateTime
        });

    } catch (err) {
        console.error("getOrderDetail error:", err.message);
        res.status(500).render("admin/500", { 
            message: "Failed to load order details" 
        });
    }
};

/**
 * PATCH /admin/orders/:id/status - Update overall order status
 */
const updateOrderStatus = async (req, res) => {
    try {
        const orderId = req.params.id;
        const { status } = req.body;

        if (!status) {
            return res.status(400).json({ 
                success: false, 
                message: "Status is required" 
            });
        }

        const order = await orderService.updateOrderStatus(orderId, status);

        return res.json({ 
            success: true, 
            message: "Order status updated successfully",
            order
        });

    } catch (err) {
        console.error("updateOrderStatus error:", err.message);
        return res.status(500).json({ 
            success: false, 
            message: err.message || "Failed to update order status" 
        });
    }
};

/**
 * PATCH /admin/orders/:id/product-status - Update individual product status
 */
const updateProductStatus = async (req, res) => {
    try {
        const orderId = req.params.id;
        const { productId, status } = req.body;

        if (!productId || !status) {
            return res.status(400).json({ 
                success: false, 
                message: "Product ID and status are required" 
            });
        }

        const order = await orderService.updateProductStatus(orderId, productId, status);

        return res.json({ 
            success: true, 
            message: "Product status updated successfully",
            order
        });

    } catch (err) {
        console.error("updateProductStatus error:", err.message);
        
        // Handle specific error cases
        if (err.message === "CANNOT_CHANGE_TERMINAL_STATUS") {
            return res.status(400).json({ 
                success: false, 
                message: "Cannot change the status of a product that is delivered, cancelled, or returned" 
            });
        }
        
        if (err.message === "CANNOT_REVERT_TO_PREVIOUS_STATUS") {
            return res.status(400).json({ 
                success: false, 
                message: "Cannot revert order to a previous status. Order status can only move forward" 
            });
        }
        
        if (err.message === "INVALID_PRODUCT_STATUS") {
            return res.status(400).json({ 
                success: false, 
                message: "Invalid product status" 
            });
        }
        
        if (err.message === "ORDER_NOT_FOUND") {
            return res.status(404).json({ 
                success: false, 
                message: "Order not found" 
            });
        }
        
        if (err.message === "ORDER_PRODUCT_NOT_FOUND") {
            return res.status(404).json({ 
                success: false, 
                message: "Product not found in order" 
            });
        }
        
        return res.status(500).json({ 
            success: false, 
            message: err.message || "Failed to update product status" 
        });
    }
};

/**
 * PATCH /admin/orders/:id/cancel - Cancel order
 */
const cancelOrder = async (req, res) => {
    try {
        const orderId = req.params.id;
        const { reason } = req.body;

        const order = await orderService.cancelOrder(orderId, reason);

        return res.json({ 
            success: true, 
            message: "Order cancelled successfully",
            order
        });

    } catch (err) {
        console.error("cancelOrder error:", err.message);
        return res.status(500).json({ 
            success: false, 
            message: err.message || "Failed to cancel order" 
        });
    }
};

/**
 * PATCH /admin/orders/:id/return/verify - Verify return request
 */
const verifyReturn = async (req, res) => {
    try {
        const orderId = req.params.id;
        const { productId, approved, refundAmount } = req.body;

        if (!productId || approved === undefined) {
            return res.status(400).json({ 
                success: false, 
                message: "Product ID and approval status are required" 
            });
        }

        const order = await orderService.verifyReturn(orderId, productId, approved, refundAmount);

        return res.json({ 
            success: true, 
            message: approved ? "Return approved" : "Return rejected",
            order
        });

    } catch (err) {
        console.error("verifyReturn error:", err.message);
        return res.status(500).json({ 
            success: false, 
            message: err.message || "Failed to process return" 
        });
    }
};

module.exports = {
    getOrderList,
    getOrderDetail,
    updateOrderStatus,
    updateProductStatus,
    cancelOrder,
    verifyReturn
};
