const express = require('express');
const router = express.Router();
const checkoutController = require('../../controllers/customer/checkout.controller');
const {isLogin} = require('../../middlewares/auth');

router.use(isLogin);

router.get('/', checkoutController.checkout);
router.get('/available-coupons', checkoutController.getAvailableCoupons);

module.exports = router;