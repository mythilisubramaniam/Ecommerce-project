const Wishlist = require("../../models/wishlistModel");
const Product = require("../../models/productModel");
const User = require("../../models/userModel");

/**
 * Get wishlist with populated product details
 * @param {String} userId - User ID
 * @returns {Object} { userName, wishlistItems, itemCount }
 */
const getWishlistWithDetails = async (userId) => {
    // Get user name
    const user = await User.findById(userId).select("firstName");
    const userName = user ? user.firstName : "";

    // Get wishlist with populated products
    const wishlist = await Wishlist.findOne({ userId })
        .populate({
            path: 'products',
            match: { isDeleted: false, isListed: true },
            select: 'name brand images category variants'
        });

    let wishlistItems = [];
    
    if (wishlist && wishlist.products) {
        wishlistItems = wishlist.products
            .filter(product => product != null) // Filter out null products
            .map(product => {
                // Get active variants
                const activeVariants = product.variants.filter(v => v.isActive);
                
                if (activeVariants.length === 0) {
                    return null;
                }

                // Get minimum price from active variants
                const minPrice = Math.min(...activeVariants.map(v => v.salePrice));
                const maxPrice = Math.max(...activeVariants.map(v => v.regularPrice));
                
                // Calculate discount
                const discount = maxPrice > minPrice ? 
                    Math.round(((maxPrice - minPrice) / maxPrice) * 100) : 0;

                // Get first image
                const image = product.images && product.images.length > 0 ? 
                    product.images[0] : null;

                return {
                    _id: product._id,
                    name: product.name,
                    brand: product.brand,
                    image: image,
                    price: minPrice,
                    originalPrice: maxPrice,
                    discount: discount,
                    inStock: activeVariants.some(v => 
                        v.sizes.some(s => s.stock > 0)
                    )
                };
            })
            .filter(item => item !== null); // Remove null items
    }

    return {
        userName,
        wishlistItems,
        itemCount: wishlistItems.length
    };
};

/**
 * Toggle product in wishlist (add or remove)
 * @param {String} userId - User ID
 * @param {String} productId - Product ID
 * @returns {Object} { action: 'added' | 'removed', message }
 */
const toggleWishlist = async (userId, productId) => {
    if (!productId) {
        throw new Error("Product ID is required");
    }

    let wishlist = await Wishlist.findOne({ userId });

    if (!wishlist) {
        // Create new wishlist with the product
        wishlist = new Wishlist({
            userId,
            products: [productId]
        });
        await wishlist.save();
        return { action: "added", message: "Added to wishlist" };
    }

    // Check if product already in wishlist
    const productIndex = wishlist.products.findIndex(
        pid => pid.toString() === productId.toString()
    );

    if (productIndex > -1) {
        // Remove from wishlist
        wishlist.products.splice(productIndex, 1);
        await wishlist.save();
        return { action: "removed", message: "Removed from wishlist" };
    } else {
        // Add to wishlist
        wishlist.products.push(productId);
        await wishlist.save();
        return { action: "added", message: "Added to wishlist" };
    }
};

/**
 * Add product to wishlist
 * @param {String} userId - User ID
 * @param {String} productId - Product ID
 * @returns {Object} { message }
 */
const addToWishlist = async (userId, productId) => {
    if (!productId) {
        throw new Error("Product ID is required");
    }

    let wishlist = await Wishlist.findOne({ userId });

    if (!wishlist) {
        // Create new wishlist with the product
        wishlist = new Wishlist({
            userId,
            products: [productId]
        });
        await wishlist.save();
        return { message: "Added to wishlist" };
    }

    // Check if product already in wishlist
    const productExists = wishlist.products.some(
        pid => pid.toString() === productId.toString()
    );

    if (productExists) {
        return { message: "Already in wishlist" };
    }

    // Add to wishlist
    wishlist.products.push(productId);
    await wishlist.save();
    return { message: "Added to wishlist" };
};

/**
 * Remove product from wishlist
 * @param {String} userId - User ID
 * @param {String} productId - Product ID
 * @returns {Object} { message }
 */
const removeFromWishlist = async (userId, productId) => {
    if (!productId) {
        throw new Error("Product ID is required");
    }

    let wishlist = await Wishlist.findOne({ userId });

    if (!wishlist) {
        throw new Error("Wishlist not found");
    }

    // Find and remove the product
    const productIndex = wishlist.products.findIndex(
        pid => pid.toString() === productId.toString()
    );

    if (productIndex === -1) {
        return { message: "Product not in wishlist" };
    }

    wishlist.products.splice(productIndex, 1);
    await wishlist.save();
    return { message: "Removed from wishlist" };
};

/**
 * Get wishlist item count
 * @param {String} userId - User ID
 * @returns {Number} count
 */
const getWishlistCount = async (userId) => {
    if (!userId) {
        return 0;
    }

    const wishlist = await Wishlist.findOne({ userId });
    return wishlist ? wishlist.products.length : 0;
};

module.exports = {
    getWishlistWithDetails,
    toggleWishlist,
    addToWishlist,
    removeFromWishlist,
    getWishlistCount
};
