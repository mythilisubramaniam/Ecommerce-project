const Cart = require("../../models/cartModel");
const Product = require("../../models/productModel");
const Wishlist = require("../../models/wishlistModel");

// Add item to cart
const addToCart = async (userId, { productId, variantId, size, quantity = 1 }) => {
    // Validate product availability
    const product = await Product.findOne({
        _id: productId,
        isDeleted: false,
        isListed: true
    });

    if (!product) {
        throw new Error("PRODUCT_UNAVAILABLE");
    }

    // Find the specific variant
    const variant = product.variants.id(variantId);
    if (!variant || !variant.isActive) {
        throw new Error("VARIANT_UNAVAILABLE");
    }

    // Check size and stock
    const sizeItem = variant.sizes.find(s => s.size === size);
    if (!sizeItem || sizeItem.stock < 1) {
        throw new Error("OUT_OF_STOCK");
    }

    // Get or create cart
    let cart = await Cart.findOne({ userId });
    if (!cart) {
        cart = new Cart({ userId, items: [] });
    }

    // Check if item already exists in cart
    const existingItemIndex = cart.items.findIndex(
        item => item.productId.toString() === productId.toString() &&
                item.variantId.toString() === variantId.toString() &&
                item.size === size
    );

    if (existingItemIndex > -1) {
        // Update quantity
        const newQuantity = cart.items[existingItemIndex].quantity + quantity;
        
        // Check stock limit
        if (newQuantity > sizeItem.stock) {
            throw new Error(`STOCK_LIMIT:${sizeItem.stock}`);
        }
        
        // Maximum quantity limit per item
        if (newQuantity > 10) {
            throw new Error("MAX_QUANTITY_LIMIT:10");
        }

        cart.items[existingItemIndex].quantity = newQuantity;
        cart.items[existingItemIndex].price = variant.salePrice;
    } else {
        // Add new item
        if (quantity > sizeItem.stock) {
            throw new Error(`STOCK_LIMIT:${sizeItem.stock}`);
        }

        cart.items.push({
            productId,
            variantId,
            size,
            quantity,
            price: variant.salePrice
        });
    }

    cart.calculateTotals();
    await cart.save();

    // Remove from wishlist if present
    let removedFromWishlist = false;
    try {
        const result = await Wishlist.findOneAndUpdate(
            { userId, products: productId },
            { $pull: { products: productId } },
            { new: true }
        );
        if (result) {
            removedFromWishlist = true;
        }
    } catch (err) {
        console.log("Wishlist update failed:", err.message);
    }

    return { cart, removedFromWishlist };
};

// Get user's cart with populated product details
const getCart = async (userId) => {
    const cart = await Cart.findOne({ userId })
        .populate({
            path: 'items.productId',
            select: 'name brand images category isDeleted isListed variants',
            populate: { path: 'category', select: 'name' }
        });

    if (!cart) {
        return { items: [], totalAmount: 0, totalItems: 0 };
    }

    // Filter out unavailable products and validate stock
    const validItems = [];
    let needsUpdate = false;

    for (const item of cart.items) {
        const product = item.productId;
        
        // Check if product is deleted or unlisted - REMOVE these
        if (!product || product.isDeleted || !product.isListed) {
            needsUpdate = true;
            continue; // Skip completely deleted/unlisted products
        }

        // Find variant
        const variant = product.variants.id(item.variantId);
        
        // Check if variant is inactive - KEEP but mark as inactive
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
                productImage: product.images && product.images.length > 0 ? product.images[0] : null,
                variantColor: variant ? variant.color : 'N/A',
                variantImages: variant && variant.images && variant.images.length > 0 ? variant.images[0] : null,
                maxStock: 0,
                subtotal: item.price * item.quantity,
                isActive: false // Mark as inactive
            });
            continue;
        }

        // Check size stock
        const sizeItem = variant.sizes.find(s => s.size === item.size);
        
        // If no stock - KEEP but mark as out of stock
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
                productImage: product.images && product.images.length > 0 ? product.images[0] : null,
                variantColor: variant.color,
                variantImages: variant.images && variant.images.length > 0 ? variant.images[0] : null,
                maxStock: 0,
                subtotal: item.price * item.quantity,
                isActive: false // Mark as out of stock
            });
            continue;
        }

        // Adjust quantity if exceeds stock
        let adjustedQuantity = item.quantity;
        if (item.quantity > sizeItem.stock) {
            adjustedQuantity = sizeItem.stock;
            needsUpdate = true;
        }

        validItems.push({
            _id: item._id,
            productId: product._id,
            variantId: item.variantId,
            size: item.size,
            quantity: adjustedQuantity,
            price: item.price,
            productName: product.name,
            productBrand: product.brand,
            productImage: product.images && product.images.length > 0 ? product.images[0] : null,
            variantColor: variant.color,
            variantImages: variant.images && variant.images.length > 0 ? variant.images[0] : null,
            maxStock: sizeItem.stock,
            subtotal: item.price * adjustedQuantity,
            isActive: true // Active and in stock
        });
    }

    // Update cart only if deleted/unlisted products were removed
    // Keep ALL valid items including out-of-stock ones - user must manually delete them
    if (needsUpdate) {
        cart.items = validItems.map(item => ({
            productId: item.productId,
            variantId: item.variantId,
            size: item.size,
            quantity: item.quantity,
            price: item.price
        }));
        cart.calculateTotals();
        await cart.save();
    }

    return {
        items: validItems,
        totalAmount: cart.totalAmount,
        totalItems: cart.totalItems
    };
};

// Update item quantity
const updateQuantity = async (userId, { productId, variantId, size, quantity }) => {
    const cart = await Cart.findOne({ userId });
    if (!cart) {
        throw new Error("CART_NOT_FOUND");
    }

    const itemIndex = cart.items.findIndex(
        item => item.productId.toString() === productId.toString() &&
                item.variantId.toString() === variantId.toString() &&
                item.size === size
    );

    if (itemIndex === -1) {
        throw new Error("ITEM_NOT_FOUND");
    }

    // Validate stock
    const product = await Product.findOne({ _id: productId, isDeleted: false, isListed: true });
    if (!product) {
        throw new Error("PRODUCT_UNAVAILABLE");
    }

    const variant = product.variants.id(variantId);
    if (!variant || !variant.isActive) {
        throw new Error("VARIANT_UNAVAILABLE");
    }

    const sizeItem = variant.sizes.find(s => s.size === size);
    if (!sizeItem || quantity > sizeItem.stock) {
        throw new Error(`STOCK_LIMIT:${sizeItem.stock}`);
    }

    if (quantity > 10) {
        throw new Error("MAX_QUANTITY_LIMIT:10");
    }

    if (quantity < 1) {
        throw new Error("INVALID_QUANTITY");
    }

    cart.items[itemIndex].quantity = quantity;
    cart.items[itemIndex].price = variant.salePrice; // Update price in case it changed
    cart.calculateTotals();
    await cart.save();

    return cart;
};

// Remove item from cart
const removeItem = async (userId, { productId, variantId, size }) => {
    const cart = await Cart.findOne({ userId });
    if (!cart) {
        throw new Error("CART_NOT_FOUND");
    }

    cart.items = cart.items.filter(
        item => !(item.productId.toString() === productId.toString() &&
                  item.variantId.toString() === variantId.toString() &&
                  item.size === size)
    );

    cart.calculateTotals();
    await cart.save();

    return cart;
};

// Clear entire cart
const clearCart = async (userId) => {
    const cart = await Cart.findOne({ userId });
    if (cart) {
        cart.items = [];
        cart.calculateTotals();
        await cart.save();
    }
    return cart;
};

module.exports = {
    addToCart,
    getCart,
    updateQuantity,
    removeItem,
    clearCart
};
