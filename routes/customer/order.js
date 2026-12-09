const express = require('express');
const router = express.Router();
const orderController = require('../../controllers/customer/order.controller');
// const couponController = require('../../controllers/customer/coupon.controller'); // TODO: Create coupon controller
const {isLogin} = require('../../middlewares/auth');

router.use(isLogin);

// Debug: Log all requests to this router
router.use((req, res, next) => {
    console.log(`📦 Order Route: ${req.method} ${req.path}`);
    next();
});

router.post('/place-order', orderController.placeOrder);
router.post('/verifyPayment', orderController.verifyPayment);
router.post('/cancelPayment', orderController.handlePaymentCancellation);
router.post('/return-request', orderController.requestReturn);
router.delete('/cancel/:orderId/product', orderController.cancelOrder);
router.delete('/cancel/:orderId', orderController.cancelOrder);
router.get('/orderSuccess/:orderId', orderController.getOrderSuccess);
router.get('/orderFailure', orderController.getOrderFailure);
router.get('/orderFailure/:orderId', orderController.getOrderFailure);
router.get('/my-orders', orderController.getUserOrders);
router.get('/details/:orderId', orderController.getOrderDetails);
router.get('/download-invoice/:orderId', orderController.downloadInvoice);

module.exports = router;