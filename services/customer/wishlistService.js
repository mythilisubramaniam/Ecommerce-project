
/**
 * Wishlist Service - Clean & Simple Version
 * Easy to understand for beginners
 */

const Wishlist = require("../../models/wishlistModel");
const Product = require("../../models/productModel");
const User = require("../../models/userModel");
const { MESSAGES } = require("../../constants");

// =====================================================
// HELPER FUNCTIONS (Small reusable functions)
// =====================================================

/**
 * Get active variants from product
 */
const getActiveVariants = (product) => {
    return product.variants.filter(variant => variant.isActive);
};

/**
 * Find minimum price from variants
 */
const getMinPrice = (variants) => {
    let minPrice = variants[0].salePrice;

    for (const variant of variants) {
        if (variant.salePrice < minPrice) {
            minPrice = variant.salePrice;
        }
    }

    return minPrice;
};

/**
 * Find maximum price from variants
 */
const getMaxPrice = (variants) => {
    let maxPrice = variants[0].regularPrice;

    for (const variant of variants) {
        if (variant.regularPrice > maxPrice) {
            maxPrice = variant.regularPrice;
        }
    }

    return maxPrice;
};

/**
 * Calculate discount percentage
 */
const calculateDiscount = (originalPrice, salePrice) => {
    if (originalPrice <= salePrice) {
        return 0;
    }

    const discount = ((originalPrice - salePrice) / originalPrice) * 100;
    return Math.round(discount);
};

/**
 * Check if any variant has stock
 */
const hasStock = (variants) => {
    for (const variant of variants) {
        for (const size of variant.sizes) {
            if (size.stock > 0) {
                return true;
            }
        }
    }
    return false;
};

/**
 * Format variant data for frontend
 */
const formatVariants = (variants) => {
    const formattedVariants = [];

    for (const variant of variants) {
        // Format sizes
        const sizes = variant.sizes.map(size => ({
            size: size.size,
            stock: size.stock,
            available: size.stock > 0
        }));

        // Add formatted variant
        formattedVariants.push({
            _id: variant._id,
            color: variant.color,
            salePrice: variant.salePrice,
            regularPrice: variant.regularPrice,
            images: variant.images,
            sizes: sizes
        });
    }

    return formattedVariants;
};

/**
 * Check if product exists in wishlist
 */
const productExistsInWishlist = (wishlist, productId) => {
    return wishlist.products.some(
        product => product.toString() === productId.toString()
    );
};

/**
 * Find product index in wishlist
 */
const findProductIndex = (wishlist, productId) => {
    return wishlist.products.findIndex(
        product => product.toString() === productId.toString()
    );
};

// =====================================================
// 1. GET WISHLIST WITH DETAILS
// =====================================================

const getWishlistWithDetails = async (userId) => {
    // Get user name
    const user = await User.findById(userId).select("firstName");

    // Get wishlist with products
    const wishlist = await Wishlist.findOne({ userId })
        .populate({
            path: "products",
            match: {
                isDeleted: false,
                isListed: true
            },
            select: "name brand images category variants"
        });

    const wishlistItems = [];

    // Process each product in wishlist
    if (wishlist && wishlist.products) {
        for (const product of wishlist.products) {
            // Skip if product is null
            if (!product) {
                continue;
            }

            // Get active variants
            const activeVariants = getActiveVariants(product);

            // Skip if no active variants
            if (activeVariants.length === 0) {
                continue;
            }

            // Get prices
            const minPrice = getMinPrice(activeVariants);
            const maxPrice = getMaxPrice(activeVariants);

            // Calculate discount
            const discount = calculateDiscount(maxPrice, minPrice);

            // Get first image
            const image = product.images && product.images.length > 0
                ? product.images[0]
                : null;

            // Check if product is in stock
            const inStock = hasStock(activeVariants);

            // Format variants for frontend
            const variants = formatVariants(activeVariants);

            // Add to wishlist items
            wishlistItems.push({
                _id: product._id,
                name: product.name,
                brand: product.brand,
                image: image,
                price: minPrice,
                originalPrice: maxPrice,
                discount: discount,
                inStock: inStock,
                variants: variants
            });
        }
    }

    return {
        userName: user ? user.firstName : "",
        wishlistItems: wishlistItems,
        itemCount: wishlistItems.length
    };
};

// =====================================================
// 2. ADD TO WISHLIST
// =====================================================

const addToWishlist = async (userId, productId) => {
    // Check if product ID is provided
    if (!productId) {
        throw new Error(MESSAGES.PRODUCT_NOT_FOUND);
    }

    // Find wishlist
    let wishlist = await Wishlist.findOne({ userId });

    // Create new wishlist if doesn't exist
    if (!wishlist) {
        wishlist = new Wishlist({
            userId: userId,
            products: [productId]
        });

        await wishlist.save();

        return {
            message: "Added to wishlist"
        };
    }

    // Check if product already in wishlist
    const exists = productExistsInWishlist(wishlist, productId);

    if (exists) {
        return {
            message: "Already in wishlist"
        };
    }

    // Add product to wishlist
    wishlist.products.push(productId);
    await wishlist.save();

    return {
        message: "Added to wishlist"
    };
};

// =====================================================
// 3. REMOVE FROM WISHLIST
// =====================================================

const removeFromWishlist = async (userId, productId) => {
    // Check if product ID is provided
    if (!productId) {
        throw new Error(MESSAGES.PRODUCT_NOT_FOUND);
    }

    // Find wishlist
    const wishlist = await Wishlist.findOne({ userId });

    if (!wishlist) {
        throw new Error("Wishlist not found");
    }

    // Find product index
    const productIndex = findProductIndex(wishlist, productId);

    // Product not found in wishlist
    if (productIndex === -1) {
        return {
            message: "Product not in wishlist"
        };
    }

    // Remove product
    wishlist.products.splice(productIndex, 1);
    await wishlist.save();

    return {
        message: "Removed from wishlist"
    };
};

// =====================================================
// 4. TOGGLE WISHLIST (Add or Remove)
// =====================================================

const toggleWishlist = async (userId, productId) => {
    // Check if product ID is provided
    if (!productId) {
        throw new Error(MESSAGES.PRODUCT_NOT_FOUND);
    }

    // Find wishlist
    let wishlist = await Wishlist.findOne({ userId });

    // Create new wishlist if doesn't exist
    if (!wishlist) {
        wishlist = new Wishlist({
            userId: userId,
            products: [productId]
        });

        await wishlist.save();

        return {
            action: "added",
            message: "Added to wishlist"
        };
    }

    // Find product index
    const productIndex = findProductIndex(wishlist, productId);

    // Product exists - remove it
    if (productIndex !== -1) {
        wishlist.products.splice(productIndex, 1);
        await wishlist.save();

        return {
            action: "removed",
            message: "Removed from wishlist"
        };
    }

    // Product doesn't exist - add it
    wishlist.products.push(productId);
    await wishlist.save();

    return {
        action: "added",
        message: "Added to wishlist"
    };
};

// =====================================================
// 5. GET WISHLIST COUNT
// =====================================================

const getWishlistCount = async (userId) => {
    // Return 0 if no user ID
    if (!userId) {
        return 0;
    }

    // Find wishlist
    const wishlist = await Wishlist.findOne({ userId });

    // Return 0 if no wishlist
    if (!wishlist) {
        return 0;
    }

    // Return product count
    return wishlist.products.length;
};

// =====================================================
// 6. MOVE TO CART
// =====================================================

const moveToCart = async (userId, data) => {
    const { productId, variantId, size } = data;

    // Check required fields
    if (!productId || !variantId || !size) {
        throw new Error("Product, variant and size are required");
    }

    // Find product
    const product = await Product.findOne({
        _id: productId,
        isDeleted: false,
        isListed: true
    }).select("name variants");

    if (!product) {
        throw new Error(MESSAGES.PRODUCT_UNAVAILABLE);
    }

    // Find variant
    const variant = product.variants.id(variantId);

    if (!variant || !variant.isActive) {
        throw new Error(MESSAGES.VARIANT_UNAVAILABLE);
    }

    // Find size
    const sizeItem = variant.sizes.find(s => s.size === size);

    if (!sizeItem || sizeItem.stock <= 0) {
        throw new Error(MESSAGES.OUT_OF_STOCK);
    }

    // Add to cart
    const cartService = require("./cartService");

    await cartService.addToCart(userId, {
        productId: productId,
        variantId: variantId,
        size: size,
        quantity: 1
    });

    // Remove from wishlist
    const wishlist = await Wishlist.findOne({ userId });

    if (wishlist) {
        const productIndex = findProductIndex(wishlist, productId);

        if (productIndex !== -1) {
            wishlist.products.splice(productIndex, 1);
            await wishlist.save();
        }
    }

    return {
        message: "Product added to cart",
        removedFromWishlist: true
    };
};

// =====================================================
// EXPORT ALL FUNCTIONS
// =====================================================

module.exports = {
    getWishlistWithDetails,
    addToWishlist,
    removeFromWishlist,
    toggleWishlist,
    getWishlistCount,
    moveToCart
};


// const Wishlist = require("../../models/wishlistModel");
// const Product = require("../../models/productModel");
// const User = require("../../models/userModel");

// /**
//  * Get wishlist with populated product details
//  * @param {String} userId - User ID
//  * @returns {Object} { userName, wishlistItems, itemCount }
//  */
// const getWishlistWithDetails = async (userId) => {
//     // Get user name
//     const user = await User.findById(userId).select("firstName");
//     const userName = user ? user.firstName : "";

//     // Get wishlist with populated products
//     const wishlist = await Wishlist.findOne({ userId })
//         .populate({
//             path: 'products',
//             match: { isDeleted: false, isListed: true },
//             select: 'name brand images category variants'
//         });

//     let wishlistItems = [];
    
//     if (wishlist && wishlist.products) {
//         wishlistItems = wishlist.products
//             .filter(product => product != null) // Filter out null products
//             .map(product => {
//                 // Get active variants
//                 const activeVariants = product.variants.filter(v => v.isActive);
                
//                 if (activeVariants.length === 0) {
//                     return null;
//                 }

//                 // Get minimum price from active variants
//                 const minPrice = Math.min(...activeVariants.map(v => v.salePrice));
//                 const maxPrice = Math.max(...activeVariants.map(v => v.regularPrice));
                
//                 // Calculate discount
//                 const discount = maxPrice > minPrice ? 
//                     Math.round(((maxPrice - minPrice) / maxPrice) * 100) : 0;

//                 // Get first image
//                 const image = product.images && product.images.length > 0 ? 
//                     product.images[0] : null;

//                 // Check if any variant has stock
//                 const inStock = activeVariants.some(v => 
//                     v.sizes.some(s => s.stock > 0)
//                 );

//                 // Format variants with availability info
//                 const variants = activeVariants.map(v => ({
//                     _id: v._id,
//                     color: v.color,
//                     salePrice: v.salePrice,
//                     regularPrice: v.regularPrice,
//                     images: v.images,
//                     sizes: v.sizes.map(s => ({
//                         size: s.size,
//                         stock: s.stock,
//                         available: s.stock > 0
//                     }))
//                 }));

//                 return {
//                     _id: product._id,
//                     name: product.name,
//                     brand: product.brand,
//                     image: image,
//                     price: minPrice,
//                     originalPrice: maxPrice,
//                     discount: discount,
//                     inStock: inStock,
//                     variants: variants
//                 };
//             })
//             .filter(item => item !== null); // Remove null items
//     }

//     return {
//         userName,
//         wishlistItems,
//         itemCount: wishlistItems.length
//     };
// };

// /**
//  * Toggle product in wishlist (add or remove)
//  * @param {String} userId - User ID
//  * @param {String} productId - Product ID
//  * @returns {Object} { action: 'added' | 'removed', message }
//  */
// const toggleWishlist = async (userId, productId) => {
//     if (!productId) {
//         throw new Error("Product ID is required");
//     }

//     let wishlist = await Wishlist.findOne({ userId });

//     if (!wishlist) {
//         // Create new wishlist with the product
//         wishlist = new Wishlist({
//             userId,
//             products: [productId]
//         });
//         await wishlist.save();
//         return { action: "added", message: "Added to wishlist" };
//     }

//     // Check if product already in wishlist
//     const productIndex = wishlist.products.findIndex(
//         pid => pid.toString() === productId.toString()
//     );

//     if (productIndex > -1) {
//         // Remove from wishlist
//         wishlist.products.splice(productIndex, 1);
//         await wishlist.save();
//         return { action: "removed", message: "Removed from wishlist" };
//     } else {
//         // Add to wishlist
//         wishlist.products.push(productId);
//         await wishlist.save();
//         return { action: "added", message: "Added to wishlist" };
//     }
// };

// /**
//  * Add product to wishlist
//  * @param {String} userId - User ID
//  * @param {String} productId - Product ID
//  * @returns {Object} { message }
//  */
// const addToWishlist = async (userId, productId) => {
//     if (!productId) {
//         throw new Error("Product ID is required");
//     }

//     let wishlist = await Wishlist.findOne({ userId });

//     if (!wishlist) {
//         // Create new wishlist with the product
//         wishlist = new Wishlist({
//             userId,
//             products: [productId]
//         });
//         await wishlist.save();
//         return { message: "Added to wishlist" };
//     }

//     // Check if product already in wishlist
//     const productExists = wishlist.products.some(
//         pid => pid.toString() === productId.toString()
//     );

//     if (productExists) {
//         return { message: "Already in wishlist" };
//     }

//     // Add to wishlist
//     wishlist.products.push(productId);
//     await wishlist.save();
//     return { message: "Added to wishlist" };
// };

// /**
//  * Remove product from wishlist
//  * @param {String} userId - User ID
//  * @param {String} productId - Product ID
//  * @returns {Object} { message }
//  */
// const removeFromWishlist = async (userId, productId) => {
//     if (!productId) {
//         throw new Error("Product ID is required");
//     }

//     let wishlist = await Wishlist.findOne({ userId });

//     if (!wishlist) {
//         throw new Error("Wishlist not found");
//     }

//     // Find and remove the product
//     const productIndex = wishlist.products.findIndex(
//         pid => pid.toString() === productId.toString()
//     );

//     if (productIndex === -1) {
//         return { message: "Product not in wishlist" };
//     }

//     wishlist.products.splice(productIndex, 1);
//     await wishlist.save();
//     return { message: "Removed from wishlist" };
// };

// /**
//  * Get wishlist item count
//  * @param {String} userId - User ID
//  * @returns {Number} count
//  */
// const getWishlistCount = async (userId) => {
//     if (!userId) {
//         return 0;
//     }

//     const wishlist = await Wishlist.findOne({ userId });
//     return wishlist ? wishlist.products.length : 0;
// };

// /**
//  * Move product from wishlist to cart
//  * @param {String} userId - User ID
//  * @param {Object} data - { productId, variantId, size }
//  * @returns {Object} { message, removedFromWishlist }
//  */
// const moveToCart = async (userId, { productId, variantId, size }) => {
//     const cartService = require("./cartService");

//     // Validate product and variant availability
//     const product = await Product.findOne({
//         _id: productId,
//         isDeleted: false,
//         isListed: true
//     }).select('name variants');

//     if (!product) {
//         throw new Error("PRODUCT_UNAVAILABLE");
//     }

//     // Find the specific variant
//     const variant = product.variants.id(variantId);
//     if (!variant || !variant.isActive) {
//         throw new Error("VARIANT_UNAVAILABLE");
//     }

//     // Check size and stock
//     const sizeItem = variant.sizes.find(s => s.size === size);
//     if (!sizeItem || sizeItem.stock < 1) {
//         throw new Error("OUT_OF_STOCK");
//     }

//     // Add to cart using existing cart service
//     const { cart, removedFromWishlist } = await cartService.addToCart(userId, {
//         productId,
//         variantId,
//         size,
//         quantity: 1
//     });

//     return {
//         message: "Product added to cart",
//         removedFromWishlist
//     };
// };

// module.exports = {
//     getWishlistWithDetails,
//     toggleWishlist,
//     addToWishlist,
//     removeFromWishlist,
//     getWishlistCount,
//     moveToCart
// };
