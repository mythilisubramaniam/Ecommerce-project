
// const Cart = require("../../models/cartModel");
// const Product = require("../../models/productModel");
// const Wishlist = require("../../models/wishlistModel");

// const MAX_QUANTITY = 10;

// // Validate quantity
// const validateQuantity = (quantity) => {
//     const value = Number(quantity);

//     if (
//         !Number.isInteger(value) ||
//         value < 1 ||
//         value > MAX_QUANTITY
//     ) {
//         throw new Error("INVALID_QUANTITY");
//     }

//     return value;
// };

// // Find product and check stock
// const getAvailableProduct = async (productId, variantId, size) => {
//     const product = await Product.findOne({
//         _id: productId,
//         isDeleted: false,
//         isListed: true
//     });

//     if (!product) {
//         throw new Error("PRODUCT_UNAVAILABLE");
//     }

//     const variant = product.variants.id(variantId);

//     if (!variant || !variant.isActive) {
//         throw new Error("VARIANT_UNAVAILABLE");
//     }

//     const sizeDetails = variant.sizes.find(
//         (item) => item.size === size
//     );

//     if (!sizeDetails || sizeDetails.stock < 1) {
//         throw new Error("OUT_OF_STOCK");
//     }

//     return {
//         product,
//         variant,
//         sizeDetails
//     };
// };

// // Add product to cart
// const addToCart = async (
//     userId,
//     { productId, variantId, size, quantity = 1 }
// ) => {
//     quantity = validateQuantity(quantity);

//     const { product, variant, sizeDetails } = await getAvailableProduct(
//         productId,
//         variantId,
//         size
//     );

//     if (quantity > sizeDetails.stock) {
//         throw new Error("OUT_OF_STOCK");
//     }

//     let cart = await Cart.findOne({ userId });

//     if (!cart) {
//         cart = new Cart({
//             userId,
//             items: []
//         });
//     }

//     const existingItem = cart.items.find(
//         (item) =>
//             item.productId.toString() === productId.toString() &&
//             item.variantId.toString() === variantId.toString() &&
//             item.size === size
//     );

//     if (existingItem) {
//         const newQuantity = existingItem.quantity + quantity;

//         if (newQuantity > MAX_QUANTITY) {
//             throw new Error("INVALID_QUANTITY");
//         }

//         if (newQuantity > sizeDetails.stock) {
//             throw new Error("OUT_OF_STOCK");
//         }

//         existingItem.quantity = newQuantity;
//     } else {
//         // Get the sale price from variant
//         const price = variant.salePrice;
        
//         cart.items.push({
//             productId,
//             variantId,
//             size,
//             quantity,
//             price  // ✅ Added price field
//         });
//     }

//     cart.calculateTotals();
//     await cart.save();

//     // Remove the product from wishlist after adding to cart
//     let removedFromWishlist = false;

//     const wishlist = await Wishlist.findOne({ userId });

//     if (wishlist) {
//         const oldLength = wishlist.products.length;

//         wishlist.products = wishlist.products.filter(
//             (id) => id.toString() !== productId.toString()
//         );

//         if (wishlist.products.length !== oldLength) {
//             await wishlist.save();
//             removedFromWishlist = true;
//         }
//     }

//     return {
//         cart,
//         removedFromWishlist
//     };
// };

// // Get cart details
// const getCart = async (userId) => {
//     const cart = await Cart.findOne({ userId }).populate({
//         path: "items.productId",
//         select: "name brand images variants isListed isDeleted"
//     });

//     if (!cart) {
//         return {
//             items: [],
//             totalAmount: 0,
//             totalItems: 0
//         };
//     }

//     const validItems = [];
//     let totalAmount = 0;
//     let totalItems = 0;
//     let cartNeedsUpdate = false;

//     for (const item of cart.items) {
//         const product = item.productId;

//         // Remove deleted or unlisted products
//         if (
//             !product ||
//             product.isDeleted ||
//             !product.isListed
//         ) {
//             cartNeedsUpdate = true;
//             continue;
//         }

//         const variant = product.variants.id(item.variantId);

//         const sizeDetails = variant
//             ? variant.sizes.find(
//                 (sizeItem) => sizeItem.size === item.size
//             )
//             : null;

//         const isActive = Boolean(
//             variant &&
//             variant.isActive &&
//             sizeDetails &&
//             sizeDetails.stock > 0
//         );

//         // Keep unavailable items visible in cart
//         validItems.push({
//             ...item.toObject(),
//             productId: product,
//             variant,
//             isActive
//         });

//         // Only available items are included in totals
//         if (isActive) {
//             const price = Number(variant.salePrice || 0);

//             totalAmount += price * item.quantity;
//             totalItems += item.quantity;
//         }
//     }

//     // Save removal of unavailable products
//     if (cartNeedsUpdate) {
//         cart.items = cart.items.filter((item) => {
//             const product = item.productId;

//             return (
//                 product &&
//                 !product.isDeleted &&
//                 product.isListed
//             );
//         });

//         cart.calculateTotals();
//         await cart.save();
//     }

//     return {
//         items: validItems,
//         totalAmount,
//         totalItems
//     };
// };

// // Update quantity
// const updateQuantity = async (
//     userId,
//     { productId, variantId, size, quantity }
// ) => {
//     quantity = validateQuantity(quantity);

//     const { sizeDetails } = await getAvailableProduct(
//         productId,
//         variantId,
//         size
//     );

//     if (quantity > sizeDetails.stock) {
//         throw new Error("OUT_OF_STOCK");
//     }

//     const cart = await Cart.findOne({ userId });

//     if (!cart) {
//         throw new Error("CART_NOT_FOUND");
//     }

//     const cartItem = cart.items.find(
//         (item) =>
//             item.productId.toString() === productId.toString() &&
//             item.variantId.toString() === variantId.toString() &&
//             item.size === size
//     );

//     if (!cartItem) {
//         throw new Error("CART_ITEM_NOT_FOUND");
//     }

//     cartItem.quantity = quantity;

//     cart.calculateTotals();
//     await cart.save();

//     return cart;
// };

// // Remove item from cart
// const removeItem = async (
//     userId,
//     { productId, variantId, size }
// ) => {
//     const cart = await Cart.findOne({ userId });

//     if (!cart) {
//         throw new Error("CART_NOT_FOUND");
//     }

//     const oldLength = cart.items.length;

//     cart.items = cart.items.filter(
//         (item) =>
//             !(
//                 item.productId.toString() === productId.toString() &&
//                 item.variantId.toString() === variantId.toString() &&
//                 item.size === size
//             )
//     );

//     if (cart.items.length === oldLength) {
//         throw new Error("CART_ITEM_NOT_FOUND");
//     }

//     cart.calculateTotals();
//     await cart.save();

//     return cart;
// };

// // Clear cart
// const clearCart = async (userId) => {
//     const cart = await Cart.findOne({ userId });

//     if (!cart) {
//         return null;
//     }

//     cart.items = [];
//     cart.calculateTotals();

//     await cart.save();

//     return cart;
// };

// module.exports = {
//     addToCart,
//     getCart,
//     updateQuantity,
//     removeItem,
//     clearCart
// };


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

        // Product deleted or unlisted
        if (!product || product.isDeleted || !product.isListed) {
            needsUpdate = true;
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

        // Apply offers to cart item price
        const categoryId = product.category?._id || product.category;
        const offerResult = await offerService.calculateBestPrice(item.price, categoryId);
        const finalPrice = offerResult.finalPrice;
        const hasOffer = offerResult.discountPercentage > 0;

        validItems.push({
            _id: item._id,
            productId: product._id,
            variantId: item.variantId,
            size: item.size,
            quantity,
            price: finalPrice, // Use offer price if available
            originalPrice: item.price,
            hasOffer: hasOffer,
            offerDiscount: offerResult.discountPercentage,
            appliedOffer: offerResult.appliedOffer,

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

// const Cart = require("../../models/cartModel");
// const Product = require("../../models/productModel");
// const Wishlist = require("../../models/wishlistModel");

// // Add item to cart
// const addToCart = async (userId, { productId, variantId, size, quantity = 1 }) => {
//     // Validate product availability
//     const product = await Product.findOne({
//         _id: productId,
//         isDeleted: false,
//         isListed: true
//     });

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

//     // Get or create cart
//     let cart = await Cart.findOne({ userId });
//     if (!cart) {
//         cart = new Cart({ userId, items: [] });
//     }

//     // Check if item already exists in cart
//     const existingItemIndex = cart.items.findIndex(
//         item => item.productId.toString() === productId.toString() &&
//                 item.variantId.toString() === variantId.toString() &&
//                 item.size === size
//     );

//     if (existingItemIndex > -1) {
//         // Update quantity
//         const newQuantity = cart.items[existingItemIndex].quantity + quantity;
        
//         // Check stock limit
//         if (newQuantity > sizeItem.stock) {
//             throw new Error(`STOCK_LIMIT:${sizeItem.stock}`);
//         }
        
//         // Maximum quantity limit per item
//         if (newQuantity > 10) {
//             throw new Error("MAX_QUANTITY_LIMIT:10");
//         }

//         cart.items[existingItemIndex].quantity = newQuantity;
//         cart.items[existingItemIndex].price = variant.salePrice;
//     } else {
//         // Add new item
//         if (quantity > sizeItem.stock) {
//             throw new Error(`STOCK_LIMIT:${sizeItem.stock}`);
//         }

//         cart.items.push({
//             productId,
//             variantId,
//             size,
//             quantity,
//             price: variant.salePrice
//         });
//     }

//     cart.calculateTotals();
//     await cart.save();

//     // Remove from wishlist if present
//     let removedFromWishlist = false;
//     try {
//         const result = await Wishlist.findOneAndUpdate(
//             { userId, products: productId },
//             { $pull: { products: productId } },
//             { new: true }
//         );
//         if (result) {
//             removedFromWishlist = true;
//         }
//     } catch (err) {
//         console.log("Wishlist update failed:", err.message);
//     }

//     return { cart, removedFromWishlist };
// };

// // Get user's cart with populated product details
// const getCart = async (userId) => {
//     const cart = await Cart.findOne({ userId })
//         .populate({
//             path: 'items.productId',
//             select: 'name brand images category isDeleted isListed variants',
//             populate: { path: 'category', select: 'name' }
//         });

//     if (!cart) {
//         return { items: [], totalAmount: 0, totalItems: 0 };
//     }

//     // Filter out unavailable products and validate stock
//     const validItems = [];
//     let needsUpdate = false;

//     for (const item of cart.items) {
//         const product = item.productId;
        
//         // Check if product is deleted or unlisted - REMOVE these
//         if (!product || product.isDeleted || !product.isListed) {
//             needsUpdate = true;
//             continue; // Skip completely deleted/unlisted products
//         }

//         // Find variant
//         const variant = product.variants.id(item.variantId);
        
//         // Check if variant is inactive - KEEP but mark as inactive
//         if (!variant || !variant.isActive) {
//             validItems.push({
//                 _id: item._id,
//                 productId: product._id,
//                 variantId: item.variantId,
//                 size: item.size,
//                 quantity: item.quantity,
//                 price: item.price,
//                 productName: product.name,
//                 productBrand: product.brand,
//                 productImage: product.images && product.images.length > 0 ? product.images[0] : null,
//                 variantColor: variant ? variant.color : 'N/A',
//                 variantImages: variant && variant.images && variant.images.length > 0 ? variant.images[0] : null,
//                 maxStock: 0,
//                 subtotal: item.price * item.quantity,
//                 isActive: false // Mark as inactive
//             });
//             continue;
//         }

//         // Check size stock
//         const sizeItem = variant.sizes.find(s => s.size === item.size);
        
//         // If no stock - KEEP but mark as out of stock
//         if (!sizeItem || sizeItem.stock < 1) {
//             validItems.push({
//                 _id: item._id,
//                 productId: product._id,
//                 variantId: item.variantId,
//                 size: item.size,
//                 quantity: item.quantity,
//                 price: item.price,
//                 productName: product.name,
//                 productBrand: product.brand,
//                 productImage: product.images && product.images.length > 0 ? product.images[0] : null,
//                 variantColor: variant.color,
//                 variantImages: variant.images && variant.images.length > 0 ? variant.images[0] : null,
//                 maxStock: 0,
//                 subtotal: item.price * item.quantity,
//                 isActive: false // Mark as out of stock
//             });
//             continue;
//         }

//         // Adjust quantity if exceeds stock
//         let adjustedQuantity = item.quantity;
//         if (item.quantity > sizeItem.stock) {
//             adjustedQuantity = sizeItem.stock;
//             needsUpdate = true;
//         }

//         validItems.push({
//             _id: item._id,
//             productId: product._id,
//             variantId: item.variantId,
//             size: item.size,
//             quantity: adjustedQuantity,
//             price: item.price,
//             productName: product.name,
//             productBrand: product.brand,
//             productImage: product.images && product.images.length > 0 ? product.images[0] : null,
//             variantColor: variant.color,
//             variantImages: variant.images && variant.images.length > 0 ? variant.images[0] : null,
//             maxStock: sizeItem.stock,
//             subtotal: item.price * adjustedQuantity,
//             isActive: true // Active and in stock
//         });
//     }

//     // Update cart only if deleted/unlisted products were removed
//     // Keep ALL valid items including out-of-stock ones - user must manually delete them
//     if (needsUpdate) {
//         cart.items = validItems.map(item => ({
//             productId: item.productId,
//             variantId: item.variantId,
//             size: item.size,
//             quantity: item.quantity,
//             price: item.price
//         }));
//         cart.calculateTotals();
//         await cart.save();
//     }

//     return {
//         items: validItems,
//         totalAmount: cart.totalAmount,
//         totalItems: cart.totalItems
//     };
// };

// // Update item quantity
// const updateQuantity = async (userId, { productId, variantId, size, quantity }) => {
//     const cart = await Cart.findOne({ userId });
//     if (!cart) {
//         throw new Error("CART_NOT_FOUND");
//     }

//     const itemIndex = cart.items.findIndex(
//         item => item.productId.toString() === productId.toString() &&
//                 item.variantId.toString() === variantId.toString() &&
//                 item.size === size
//     );

//     if (itemIndex === -1) {
//         throw new Error("ITEM_NOT_FOUND");
//     }

//     // Validate stock
//     const product = await Product.findOne({ _id: productId, isDeleted: false, isListed: true });
//     if (!product) {
//         throw new Error("PRODUCT_UNAVAILABLE");
//     }

//     const variant = product.variants.id(variantId);
//     if (!variant || !variant.isActive) {
//         throw new Error("VARIANT_UNAVAILABLE");
//     }

//     const sizeItem = variant.sizes.find(s => s.size === size);
//     if (!sizeItem || quantity > sizeItem.stock) {
//         throw new Error(`STOCK_LIMIT:${sizeItem.stock}`);
//     }

//     if (quantity > 10) {
//         throw new Error("MAX_QUANTITY_LIMIT:10");
//     }

//     if (quantity < 1) {
//         throw new Error("INVALID_QUANTITY");
//     }

//     cart.items[itemIndex].quantity = quantity;
//     cart.items[itemIndex].price = variant.salePrice; // Update price in case it changed
//     cart.calculateTotals();
//     await cart.save();

//     return cart;
// };

// // Remove item from cart
// const removeItem = async (userId, { productId, variantId, size }) => {
//     const cart = await Cart.findOne({ userId });
//     if (!cart) {
//         throw new Error("CART_NOT_FOUND");
//     }

//     cart.items = cart.items.filter(
//         item => !(item.productId.toString() === productId.toString() &&
//                   item.variantId.toString() === variantId.toString() &&
//                   item.size === size)
//     );

//     cart.calculateTotals();
//     await cart.save();

//     return cart;
// };

// // Clear entire cart
// const clearCart = async (userId) => {
//     const cart = await Cart.findOne({ userId });
//     if (cart) {
//         cart.items = [];
//         cart.calculateTotals();
//         await cart.save();
//     }
//     return cart;
// };

// module.exports = {
//     addToCart,
//     getCart,
//     updateQuantity,
//     removeItem,
//     clearCart
// };
