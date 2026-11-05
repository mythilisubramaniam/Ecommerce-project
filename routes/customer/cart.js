const express = require("express");
const router = express.Router();
const cartController = require("../../controllers/customer/cart.controller");
const { validateCartInput, rateLimit } = require("../../middlewares/validation");

// Apply rate limiting to cart operations (100 requests per minute)
router.use(rateLimit(100, 60000));

router.get("/", cartController.viewCart);
router.get("/count", cartController.getCartCount);
router.get("/total", cartController.getCartTotal); // Added for checkout page
router.post("/add", validateCartInput, cartController.addToCart);
router.post("/update", validateCartInput, cartController.updateQuantity);
router.patch("/updateQuantity", cartController.updateQuantityLegacy); // For existing cart.ejs
router.post("/remove", validateCartInput, cartController.removeItem);
router.delete("/remove", cartController.removeItemLegacy); // For existing cart.ejs
router.post("/clear", cartController.clearCart);

// Coupon endpoints
router.post("/apply-coupon", cartController.applyCoupon);
router.post("/remove-coupon", cartController.removeCoupon);

module.exports = router;
