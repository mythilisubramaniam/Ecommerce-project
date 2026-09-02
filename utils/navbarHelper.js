const Cart = require("../models/cartModel");
const Wishlist = require("../models/wishlistModel");

/**
 * Get cart and wishlist counts for navbar display
 * @param {String} userId - User ID from session
 * @returns {Object} { cartCount: Number, wishlistCount: Number }
 */
const getNavbarCounts = async (userId) => {
    try {
        if (!userId) {
            return { cartCount: 0, wishlistCount: 0 };
        }

        // Get cart count
        const cart = await Cart.findOne({ userId });
        const cartCount = cart && cart.items ? cart.items.length : 0;

        // Get wishlist count
        const wishlist = await Wishlist.findOne({ userId });
        const wishlistCount = wishlist && wishlist.products ? wishlist.products.length : 0;

        return { cartCount, wishlistCount };
    } catch (error) {
        console.error("getNavbarCounts error:", error.message);
        return { cartCount: 0, wishlistCount: 0 };
    }
};

module.exports = { getNavbarCounts };
