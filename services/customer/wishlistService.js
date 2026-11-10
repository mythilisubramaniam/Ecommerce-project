
const Wishlist = require("../../models/wishlistModel");
const Product = require("../../models/productModel");
const User = require("../../models/userModel");
const { MESSAGES } = require("../../constants");


const getActiveVariants = (product) => {
    return product.variants.filter(variant => variant.isActive);
};


  //Find minimum price from variants
 
const getMinPrice = (variants) => {
    let minPrice = variants[0].salePrice;

    for (const variant of variants) {
        if (variant.salePrice < minPrice) {
            minPrice = variant.salePrice;
        }
    }

    return minPrice;
};

 //Find maximum price from variants

const getMaxPrice = (variants) => {
    let maxPrice = variants[0].regularPrice;

    for (const variant of variants) {
        if (variant.regularPrice > maxPrice) {
            maxPrice = variant.regularPrice;
        }
    }

    return maxPrice;
};


 //Calculate discount percentage

const calculateDiscount = (originalPrice, salePrice) => {
    if (originalPrice <= salePrice) {
        return 0;
    }

    const discount = ((originalPrice - salePrice) / originalPrice) * 100;
    return Math.round(discount);
};


 // Check if any variant has stock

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


 //Format variant data for frontend
 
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

 //Check if product exists in wishlist

const productExistsInWishlist = (wishlist, productId) => {
    return wishlist.products.some(
        product => product.toString() === productId.toString()
    );
};


 //Find product index in wishlist
 
const findProductIndex = (wishlist, productId) => {
    return wishlist.products.findIndex(
        product => product.toString() === productId.toString()
    );
};

// 1. GET WISHLIST WITH DETAILS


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

// 3. REMOVE FROM WISHLIST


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


// 4. TOGGLE WISHLIST (Add or Remove)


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


// 6. MOVE TO CART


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



module.exports = {
    getWishlistWithDetails,
    addToWishlist,
    removeFromWishlist,
    toggleWishlist,
    getWishlistCount,
    moveToCart
};

