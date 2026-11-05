const orderService = require("../../services/customer/orderService");

const placeOrder = async (req, res) => {
    try {
        const result = await orderService.placeOrder(
            req.session.userId,
            req.body,
            req.session
        );

        return res.status(result.statusCode).json(result);

    } catch (error) {
        console.error("Place order error:", error);

        return res.status(500).json({
            success: false,
            message: error.message
        });
    }
};


const getOrderSuccess = async (req, res) => {
    try {
        const result = await orderService.getOrderSuccess(
            req.params.orderId,
            req.session.userId
        );

        if (!result.success) {
            return res.redirect("/");
        }

        res.render("user/orderSuccess", {
            order: result.order,
            name: result.name
        });

    } catch (error) {
        console.error("Order success error:", error);
        res.redirect("/");
    }
};


const getOrderFailure = async (req, res) => {
    try {
        const result = await orderService.getOrderFailure(
            req.session
        );

        res.render("user/orderFailure", {
            order: result.order,
            name: result.name
        });

    } catch (error) {
        console.error("Order failure error:", error);

        res.render("user/orderFailure", {
            order: {
                _id: null,
                orderNumber: "N/A",
                total: 0,
                paymentDetails: {
                    method: "N/A",
                    status: "FAILED"
                },
                failureReason: "Something went wrong. Please try again."
            },
            name: ""
        });
    }
};


const verifyPayment = async (req, res) => {
    try {
        const result = await orderService.verifyPayment(
            req.body,
            req.session
        );

        return res.status(result.statusCode).json(result);

    } catch (error) {
        console.error("Payment verification error:", error);

        return res.status(500).json({
            success: false,
            message: error.message
        });
    }
};


const getUserOrders = async (req, res) => {
    try {
        const result = await orderService.getUserOrders(
            req.session.userId,
            req.query
        );

        res.render("user/orders", result);

    } catch (error) {
        console.error("Get orders error:", error);

        res.status(500).json({
            error: "Failed to fetch orders"
        });
    }
};


const getOrderDetails = async (req, res) => {
    try {
        const result = await orderService.getOrderDetails(
            req.params.orderId,
            req.session.userId
        );

        if (!result.success) {
            return res.status(404).json({
                error: result.message
            });
        }

        res.render("user/orderDetails", result.data);

    } catch (error) {
        console.error("Order details error:", error);

        res.status(500).json({
            error: "Failed to fetch order details"
        });
    }
};


const requestReturn = async (req, res) => {
    try {
        const result = await orderService.requestReturn(
            req.session.userId,
            req.body
        );

        return res.status(result.statusCode).json(result);

    } catch (error) {
        console.error("Return request error:", error);

        return res.status(500).json({
            success: false,
            message: error.message
        });
    }
};


const downloadInvoice = async (req, res) => {
    try {
        const result = await orderService.downloadInvoice(
            req.params.orderId,
            req.session.userId
        );

        if (!result.success) {
            return res.status(404).send("Invoice not found");
        }

        // Set PDF headers
        res.setHeader('Content-Type', result.contentType || 'application/pdf');
        res.setHeader('Content-Disposition', `attachment; filename="${result.fileName}"`);
        
        return res.send(result.invoice);

    } catch (error) {
        console.error("Invoice error:", error);
        res.status(500).send("Error generating invoice");
    }
};


const cancelOrder = async (req, res) => {
    try {
        const result = await orderService.cancelOrder(
            req.params.orderId,
            req.session.userId,
            req.body
        );

        return res.status(result.statusCode).json(result);

    } catch (error) {
        console.error("Cancel order error:", error);

        return res.status(500).json({
            success: false,
            message: "Error cancelling order"
        });
    }
};


const handlePaymentCancellation = async (req, res) => {
    try {
        const result = await orderService.handlePaymentCancellation(
            req.session
        );

        return res.json(result);

    } catch (error) {
        console.error("Payment cancellation error:", error);

        return res.status(500).json({
            success: false,
            message: "Error handling payment cancellation"
        });
    }
};


module.exports = {
    placeOrder,
    getOrderSuccess,
    getOrderFailure,
    verifyPayment,
    getUserOrders,
    getOrderDetails,
    requestReturn,
    downloadInvoice,
    cancelOrder,
    handlePaymentCancellation
};