const orderService = require("../../services/admin/orderService");
const { formatDate, formatDateTime, formatDateForInput } = require("../../utils/dateFormatter");

const getOrderList = async (req, res) => {
    try {

        const data = await orderService.getOrderList(
            req.query,
            req.session.userId
        );

        res.render("admin/orders", {
            ...data,
            formatDate,
            formatDateTime,
            formatDateForInput
        });

    } catch (error) {

        console.error("Error loading orders:", error);

        res.status(500).render("admin/500", {
            message: "Unable to load order information at the moment."
        });
    }
};
const getOrderDetail = async (req, res) => {
    try {

        const order = await orderService.getOrderDetail(
            req.params.id
        );

        res.render("admin/orderDetails", {
            order,
            formatDate,
            formatDateTime,
            formatDateForInput
        });

    } catch (error) {

        console.error("Error loading order details:", error);

        res.status(500).render("admin/500", {
            message: error.message
        });
    }
};
const updateOrderStatus = async (req, res) => {
    try {

        const result = await orderService.updateOrderStatus(
            req.params.id,
            req.body.status
        );

        res.json({
            success: true,
            message: result.message
        });

    } catch (error) {

        console.error("Error updating order status:", error);

        res.status(400).json({
            success: false,
            message: error.message
        });
    }
};
const cancelOrder = async (req, res) => {
    try {

        const { productId, reason } = req.body;

        const result = await orderService.cancelOrder(
            req.params.id,
            productId,
            reason
        );

        res.json({
            success: true,
            message: result.message
        });

    } catch (error) {

        console.error("Error cancelling order:", error);

        res.status(400).json({
            success: false,
            message: error.message
        });
    }
};
const returnProduct = async (req, res) => {
    try {

        const { productId, reason } = req.body;

        const result = await orderService.returnProduct(
            req.params.id,
            productId,
            reason
        );

        res.json({
            success: true,
            message: result.message
        });

    } catch (error) {

        res.status(400).json({
            success: false,
            message: error.message
        });
    }
};
const updateProductStatus = async (req, res) => {
    try {

        const result = await orderService.updateProductStatus(
            req.params.id,
            req.body.productId,
            req.body.status
        );

        res.json({
            success: true,
            message: result.message
        });

    } catch (error) {

        res.status(400).json({
            success: false,
            message: error.message
        });
    }
};
const verifyReturn = async (req, res) => {
    try {

        const { productId, action } = req.body;

        const result = await orderService.verifyReturn(
            req.params.id,
            productId,
            action
        );

        res.json({
            success: true,
            message: result.message
        });

    } catch (error) {

        res.status(400).json({
            success: false,
            message: error.message
        });
    }
};

module.exports = {
    getOrderList,
    getOrderDetail,
    cancelOrder,
    returnProduct,
    updateOrderStatus,
    updateProductStatus,
    verifyReturn
};
