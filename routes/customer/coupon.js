const express = require("express");
const router = express.Router();
const couponController = require("../../controllers/customer/coupon.controller");

router.post("/apply", couponController.applyCoupon);
router.post("/remove", couponController.removeCoupon);

module.exports = router;
