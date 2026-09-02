const Cart = require("../../models/cartModel");
const Wishlist = require("../../models/wishlistModel");

const navDefaults = { query: {}, cartCount: 0, wishlistCount: 0 };

const loadHome = async (req, res) => {
    try {
        let cartCount = 0;
        let wishlistCount = 0;

        // Get cart and wishlist counts if user is logged in
        if (req.session.userId) {
            const cart = await Cart.findOne({ userId: req.session.userId });
            cartCount = cart && cart.items ? cart.items.length : 0;

            const wishlist = await Wishlist.findOne({ userId: req.session.userId });
            wishlistCount = wishlist && wishlist.items ? wishlist.items.length : 0;
        }

        res.render("user/home", {
            ...navDefaults,
            cartCount,
            wishlistCount,
            name: req.session.userId || ""
        });
    } catch (error) {
        console.error("loadHome:", error.message);
        res.status(500).send("Something went wrong");
    }
};

module.exports = { loadHome };