const express = require("express");
const router = express.Router();
const wishlistController = require("../../controllers/customer/wishlist.controller");

router.get("/", wishlistController.viewWishlist);
router.get("/count", wishlistController.getWishlistCount);
router.post("/toggle", wishlistController.toggleWishlist);
router.post("/add", wishlistController.addToWishlist);
router.post("/remove", wishlistController.removeFromWishlist);
router.delete("/remove", wishlistController.removeFromWishlist);
router.post("/move-to-cart", wishlistController.moveToCart);

module.exports = router;
