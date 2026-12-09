
const Cart = require("../../models/cartModel");
const Product = require("../../models/productModel");
const Wishlist = require("../../models/wishlistModel");
const offerService = require("./offerService");

// Add product to cart
const addToCart = async (userId, { productId, variantId, size, quantity = 1 }) => {

    // Find product
    const product = await Product.findOne({
        _id: productId,
        isDeleted: false,
        isListed: true
    }).populate('category', '_id');

    if (!product) {
        throw new Error("PRODUCT_UNAVAILABLE");
    }

    // Find variant
    const variant = product.variants.id(variantId);

    if (!variant || !variant.isActive) {
        throw new Error("VARIANT_UNAVAILABLE");
    }

    // Find size
    const sizeItem = variant.sizes.find(item => item.size === size);

    if (!sizeItem || sizeItem.stock < 1) {
        throw new Error("OUT_OF_STOCK");
    }

    // Validate quantity
    if (quantity < 1) {
        throw new Error("INVALID_QUANTITY");
    }

    if (quantity > 10) {
        throw new Error("MAX_QUANTITY_LIMIT:10");
    }

    if (quantity > sizeItem.stock) {
        throw new Error(`STOCK_LIMIT:${sizeItem.stock}`);
    }

    // Find user's cart
    let cart = await Cart.findOne({ userId });

    // Create cart if not available
    if (!cart) {
        cart = new Cart({
            userId,
            items: []
        });
    }

    // Check whether same item already exists
    let existingItem = null;

    for (const item of cart.items) {
        if (
            item.productId.toString() === productId.toString() &&
            item.variantId.toString() === variantId.toString() &&
            item.size === size
        ) {
            existingItem = item;
            break;
        }
    }

    if (existingItem) {

        const newQuantity = existingItem.quantity + quantity;

        // Check maximum quantity
        if (newQuantity > 10) {
            throw new Error("MAX_QUANTITY_LIMIT:10");
        }

        // Check stock
        if (newQuantity > sizeItem.stock) {
            throw new Error(`STOCK_LIMIT:${sizeItem.stock}`);
        }

        existingItem.quantity = newQuantity;
        existingItem.price = variant.salePrice; // Store original price, offer applied at display time

    } else {

        cart.items.push({
            productId,
            variantId,
            size,
            quantity,
            price: variant.salePrice // Store original price, offer applied at display time
        });
    }

    // Calculate cart total
    cart.calculateTotals();

    await cart.save();

    // Remove product from wishlist
    let removedFromWishlist = false;

    try {

        const wishlist = await Wishlist.findOne({
            userId,
            products: productId
        });

        if (wishlist) {

            await Wishlist.updateOne(
                { userId },
                {
                    $pull: {
                        products: productId
                    }
                }
            );

            removedFromWishlist = true;
        }

    } catch (error) {

        console.log("Wishlist update failed:", error.message);
    }

    return {
        cart,
        removedFromWishlist
    };
};


// Get user's cart
const getCart = async (userId) => {

    const cart = await Cart.findOne({ userId })
        .populate({
            path: "items.productId",
            select: "name brand images category isDeleted isListed variants",
            populate: {
                path: "category",
                select: "name"
            }
        });

    // No cart
    if (!cart) {
        return {
            items: [],
            totalAmount: 0,
            totalItems: 0
        };
    }

    const validItems = [];
    let needsUpdate = false;

    for (const item of cart.items) {

        const product = item.productId;

        // Product deleted or unlisted - show with warning instead of hiding
        if (!product || product.isDeleted || !product.isListed) {
            needsUpdate = true;
            
            // Show unavailable product with details
            if (product) {
                const variant = product.variants.id(item.variantId);
                
                validItems.push({
                    _id: item._id,
                    productId: product._id,
                    variantId: item.variantId,
                    size: item.size,
                    quantity: item.quantity,
                    price: item.price,

                    productName: product.name,
                    productBrand: product.brand,

                    productImage:
                        product.images && product.images.length > 0
                            ? product.images[0]
                            : null,

                    variantColor: variant ? variant.color : "N/A",

                    variantImages:
                        variant && variant.images && variant.images.length > 0
                            ? variant.images[0]
                            : null,

                    maxStock: 0,
                    subtotal: item.price * item.quantity,

                    isActive: false,
                    isUnlisted: !product.isListed,
                    isDeleted: product.isDeleted
                });
            }
            
            continue;
        }

        // Find variant
        const variant = product.variants.id(item.variantId);

        // Variant unavailable
        if (!variant || !variant.isActive) {

            validItems.push({
                _id: item._id,
                productId: product._id,
                variantId: item.variantId,
                size: item.size,
                quantity: item.quantity,
                price: item.price,

                productName: product.name,
                productBrand: product.brand,

                productImage:
                    product.images && product.images.length > 0
                        ? product.images[0]
                        : null,

                variantColor: variant ? variant.color : "N/A",

                variantImages:
                    variant && variant.images && variant.images.length > 0
                        ? variant.images[0]
                        : null,

                maxStock: 0,
                subtotal: item.price * item.quantity,

                isActive: false
            });

            continue;
        }

        // Find selected size
        const sizeItem = variant.sizes.find(
            size => size.size === item.size
        );

        // Size unavailable or out of stock
        if (!sizeItem || sizeItem.stock < 1) {

            validItems.push({
                _id: item._id,
                productId: product._id,
                variantId: item.variantId,
                size: item.size,
                quantity: item.quantity,
                price: item.price,

                productName: product.name,
                productBrand: product.brand,

                productImage:
                    product.images && product.images.length > 0
                        ? product.images[0]
                        : null,

                variantColor: variant.color,

                variantImages:
                    variant.images && variant.images.length > 0
                        ? variant.images[0]
                        : null,

                maxStock: 0,
                subtotal: item.price * item.quantity,

                isActive: false
            });

            continue;
        }

        // Check quantity with available stock
        let quantity = item.quantity;

        if (item.quantity > sizeItem.stock) {

            quantity = sizeItem.stock;
            needsUpdate = true;
        }

        // Apply offers to cart item price with error handling
        let finalPrice = item.price;
        let hasOffer = false;
        let offerDiscount = 0;
        let appliedOffer = null;
        
        try {
            const categoryId = product.category?._id || product.category;
            const offerResult = await offerService.calculateBestPrice(item.price, categoryId);
            finalPrice = offerResult.finalPrice;
            hasOffer = offerResult.discountPercentage > 0;
            offerDiscount = offerResult.discountPercentage;
            appliedOffer = offerResult.appliedOffer;
        } catch (offerError) {
            console.warn(`Failed to calculate offer for product ${product._id}:`, offerError.message);
            // Continue with original price if offer calculation fails
        }

        validItems.push({
            _id: item._id,
            productId: product._id,
            variantId: item.variantId,
            size: item.size,
            quantity,
            price: finalPrice, // Use offer price if available
            originalPrice: item.price,
            hasOffer: hasOffer,
            offerDiscount: offerDiscount,
            appliedOffer: appliedOffer,

            productName: product.name,
            productBrand: product.brand,

            productImage:
                product.images && product.images.length > 0
                    ? product.images[0]
                    : null,

            variantColor: variant.color,

            variantImages:
                variant.images && variant.images.length > 0
                    ? variant.images[0]
                    : null,

            maxStock: sizeItem.stock,

            subtotal: finalPrice * quantity,

            isActive: true
        });
    }

    // Update database when product was removed
    // or quantity was adjusted
    if (needsUpdate) {

        cart.items = [];

        for (const item of validItems) {

            cart.items.push({
                productId: item.productId,
                variantId: item.variantId,
                size: item.size,
                quantity: item.quantity,
                price: item.originalPrice || item.price
            });
        }

        cart.calculateTotals();

        await cart.save();
    }

    // Calculate total with offer prices
    let totalAmount = 0;
    let totalItems = 0;
    
    for (const item of validItems) {
        if (item.isActive) {
            totalAmount += item.subtotal; // Already calculated with offer price
            totalItems += item.quantity;
        }
    }

    return {
        items: validItems,
        totalAmount: totalAmount,
        totalItems: totalItems
    };
};


// Update cart quantity
const updateQuantity = async (
    userId,
    { productId, variantId, size, quantity }
) => {

    // Validate quantity
    if (quantity < 1) {
        throw new Error("INVALID_QUANTITY");
    }

    if (quantity > 10) {
        throw new Error("MAX_QUANTITY_LIMIT:10");
    }

    // Find cart
    const cart = await Cart.findOne({ userId });

    if (!cart) {
        throw new Error("CART_NOT_FOUND");
    }

    // Find cart item
    let cartItem = null;

    for (const item of cart.items) {

        if (
            item.productId.toString() === productId.toString() &&
            item.variantId.toString() === variantId.toString() &&
            item.size === size
        ) {
            cartItem = item;
            break;
        }
    }

    if (!cartItem) {
        throw new Error("ITEM_NOT_FOUND");
    }

    // Find product
    const product = await Product.findOne({
        _id: productId,
        isDeleted: false,
        isListed: true
    });

    if (!product) {
        throw new Error("PRODUCT_UNAVAILABLE");
    }

    // Find variant
    const variant = product.variants.id(variantId);

    if (!variant || !variant.isActive) {
        throw new Error("VARIANT_UNAVAILABLE");
    }

    // Find size
    const sizeItem = variant.sizes.find(
        item => item.size === size
    );

    if (!sizeItem) {
        throw new Error("OUT_OF_STOCK");
    }

    // Check stock
    if (quantity > sizeItem.stock) {
        throw new Error(`STOCK_LIMIT:${sizeItem.stock}`);
    }

    // Update quantity and latest price
    cartItem.quantity = quantity;
    cartItem.price = variant.salePrice;

    // Calculate total
    cart.calculateTotals();

    await cart.save();

    return cart;
};


// Remove item from cart
const removeItem = async (
    userId,
    { productId, variantId, size }
) => {

    const cart = await Cart.findOne({ userId });

    if (!cart) {
        throw new Error("CART_NOT_FOUND");
    }

    const newItems = [];

    for (const item of cart.items) {

        const isSameItem =
            item.productId.toString() === productId.toString() &&
            item.variantId.toString() === variantId.toString() &&
            item.size === size;

        if (!isSameItem) {
            newItems.push(item);
        }
    }

    cart.items = newItems;

    cart.calculateTotals();

    await cart.save();

    return cart;
};


// Clear entire cart
const clearCart = async (userId) => {

    const cart = await Cart.findOne({ userId });

    if (!cart) {
        return null;
    }

    cart.items = [];

    cart.calculateTotals();

    await cart.save();

    return cart;
};


module.exports = {
    addToCart,
    getCart,
    updateQuantity,
    removeItem,
    clearCart
};

