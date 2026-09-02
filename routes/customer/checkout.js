const express = require('express');
const router = express.Router();
const checkoutController = require('../../controllers/customer/checkout.controller');
const {isLogin} = require('../../middlewares/auth');

//router.get('/available-coupons', checkoutController.getAvailableCoupons); // No auth for testing

router.use(isLogin);

router.get('/', checkoutController.checkout);

module.exports = router;