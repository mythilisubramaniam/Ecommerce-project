const wishlistService = require("../../services/customer/wishlistService");
const { getNavbarCounts } = require("../../utils/navbarHelper");

/**
 * GET /wishlist - View wishlist page
 */
const viewWishlist = async (req, res) => {
    try {
        // Check authentication
        if (!req.session.userId) {
            return res.redirect("/user/login");
        }

        // Get wishlist data from service
        const { userName, wishlistItems, itemCount } = await wishlistService.getWishlistWithDetails(req.session.userId);

        // Get navbar counts
        const { cartCount, wishlistCount } = await getNavbarCounts(req.session.userId);

        // Render wishlist page
        res.render("user/wishlist", {
            name: userName,
            items: wishlistItems,
            itemCount,
            cartCount,
            wishlistCount
        });

    } catch (err) {
        console.error("viewWishlist error:", err.message);
        res.redirect("/products");
    }
};

/**
 * POST /wishlist/toggle - Toggle product in wishlist
 */
const toggleWishlist = async (req, res) => {
    try {
        // Check authentication
        if (!req.session.userId) {
            return res.status(401).json({ success: false, message: "Please login first" });
        }

        // Extract product ID
        const { productId } = req.body;
        if (!productId) {
            return res.status(400).json({ success: false, message: "Product ID is required" });
        }

        // Call service to toggle wishlist
        const result = await wishlistService.toggleWishlist(req.session.userId, productId);

        // Return response
        return res.json({ 
            success: true, 
            action: result.action, 
            message: result.message 
        });

    } catch (err) {
        console.error("toggleWishlist error:", err.message);
        return res.status(500).json({ success: false, message: "Something went wrong" });
    }
};

/**
 * POST /wishlist/add - Add product to wishlist
 */
const addToWishlist = async (req, res) => {
    try {
        // Check authentication
        if (!req.session.userId) {
            return res.status(401).json({ success: false, message: "Please login first" });
        }

        // Extract product ID
        const { productId } = req.body;
        if (!productId) {
            return res.status(400).json({ success: false, message: "Product ID is required" });
        }

        // Call service to add to wishlist
        const result = await wishlistService.addToWishlist(req.session.userId, productId);

        // Return response
        return res.json({ success: true, message: result.message });

    } catch (err) {
        console.error("addToWishlist error:", err.message);
        return res.status(500).json({ success: false, message: "Something went wrong" });
    }
};

/**
 * POST /wishlist/remove - Remove product from wishlist
 */
const removeFromWishlist = async (req, res) => {
    try {
        // Check authentication
        if (!req.session.userId) {
            return res.status(401).json({ success: false, message: "Please login first" });
        }

        // Extract product ID
        const { productId } = req.body;
        if (!productId) {
            return res.status(400).json({ success: false, message: "Product ID is required" });
        }

        // Call service to remove from wishlist
        const result = await wishlistService.removeFromWishlist(req.session.userId, productId);

        // Return response
        return res.json({ success: true, message: result.message });

    } catch (err) {
        console.error("removeFromWishlist error:", err.message);
        
        // Handle specific error cases
        if (err.message === "Wishlist not found") {
            return res.status(404).json({ success: false, message: err.message });
        }
        
        return res.status(500).json({ success: false, message: "Something went wrong" });
    }
};

/**
 * GET /wishlist/count - Get wishlist item count
 */
const getWishlistCount = async (req, res) => {
    try {
        // Check if user is logged in
        if (!req.session.userId) {
            return res.json({ success: true, count: 0 });
        }

        // Call service to get count
        const count = await wishlistService.getWishlistCount(req.session.userId);

        // Return response
        return res.json({ success: true, count });

    } catch (err) {
        console.error("getWishlistCount error:", err.message);
        return res.json({ success: true, count: 0 });
    }
};

module.exports = { 
    viewWishlist, 
    toggleWishlist, 
    addToWishlist, 
    removeFromWishlist, 
    getWishlistCount 
};
