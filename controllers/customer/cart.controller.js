const cartService = require("../../services/customer/cartService");
const { getNavbarCounts } = require("../../utils/navbarHelper");

// POST /cart/add - Add item to cart
const addToCart = async (req, res) => {
    try {
        if (!req.session.userId) {
            return res.status(401).json({ 
                success: false, 
                message: "Please login to add items to cart",
                redirect: "/user/login"
            });
        }

        console.log("📦 Add to cart request body:", req.body);

        // Support both old format (product_variation_id) and new format (productId, variantId, size)
        let productId, variantId, size, quantity;
        
        if (req.body.product_variation_id) {
            // Old format from product detail page
            const Product = require("../../models/productModel");
            const product = await Product.findOne({
                "variants._id": req.body.product_variation_id
            });
            
            if (!product) {
                console.log("❌ Product not found for variant:", req.body.product_variation_id);
                return res.status(400).json({ 
                    success: false, 
                    message: "Product variant not found" 
                });
            }
            
            const variant = product.variants.id(req.body.product_variation_id);
            if (!variant) {
                console.log("❌ Variant not found:", req.body.product_variation_id);
                return res.status(400).json({ 
                    success: false, 
                    message: "Product variant not found" 
                });
            }
            
            productId = product._id;
            variantId = variant._id;
            quantity = parseInt(req.body.quantity) || 1;
            size = req.body.size;
            
            console.log("✅ Extracted from product_variation_id:", { productId, variantId, size, quantity });
            
            // We need size - if not provided, reject
            if (!size) {
                console.log("❌ Size not provided");
                return res.status(400).json({ 
                    success: false, 
                    message: "Please select a size" 
                });
            }
            
        } else {
            // New format
            productId = req.body.productId;
            variantId = req.body.variantId;
            size = req.body.size;
            quantity = parseInt(req.body.quantity) || 1;
            
            console.log("✅ Using new format:", { productId, variantId, size, quantity });
        }

        if (!productId || !variantId || !size) {
            console.log("❌ Missing fields after extraction:", { productId, variantId, size });
            return res.status(400).json({ 
                success: false, 
                message: "Missing required fields (productId, variantId, or size)" 
            });
        }

        console.log("🚀 Calling cartService.addToCart with:", { productId, variantId, size, quantity });

        const result = await cartService.addToCart(req.session.userId, {
            productId,
            variantId,
            size,
            quantity
        });

        console.log("✅ Cart updated successfully");

        let message = "Added to cart";
        if (result.removedFromWishlist) {
            message = "Added to cart and removed from wishlist";
        }

        return res.json({ 
            success: true, 
            message,
            cartCount: result.cart.totalItems,
            removedFromWishlist: result.removedFromWishlist
        });

    } catch (err) {
        console.error("❌ addToCart error:", err.message);
        console.error("❌ Full error:", err);

        if (err.message === "PRODUCT_UNAVAILABLE") {
            return res.status(400).json({ 
                success: false, 
                message: "This product is no longer available" 
            });
        }

        if (err.message === "VARIANT_UNAVAILABLE") {
            return res.status(400).json({ 
                success: false, 
                message: "This variant is no longer available" 
            });
        }

        if (err.message === "OUT_OF_STOCK") {
            return res.status(400).json({ 
                success: false, 
                message: "This item is out of stock" 
            });
        }

        if (err.message.startsWith("STOCK_LIMIT:")) {
            const stock = err.message.split(":")[1];
            return res.status(400).json({ 
                success: false, 
                message: `Only ${stock} items available in stock` 
            });
        }

        if (err.message.startsWith("MAX_QUANTITY_LIMIT:")) {
            const limit = err.message.split(":")[1];
            return res.status(400).json({ 
                success: false, 
                message: `Maximum ${limit} items allowed per product` 
            });
        }

        return res.status(500).json({ 
            success: false, 
            message: "Failed to add to cart" 
        });
    }
};

// GET /cart - View cart
const viewCart = async (req, res) => {
    try {
        if (!req.session.userId) {
            return res.redirect("/user/login");
        }

        const cartData = await cartService.getCart(req.session.userId);
        const name = req.session.userId
            ? (await require("../../models/userModel").findById(req.session.userId).select("firstName"))?.firstName || ""
            : "";

        // Get navbar counts
        const { cartCount, wishlistCount } = await getNavbarCounts(req.session.userId);

        // Transform cart data to match the view's expected format
        const items = cartData.items.map(item => ({
            _id: `${item.productId}_${item.variantId}_${item.size}`,
            name: item.productName,
            image: item.variantImages || item.productImage || '/images/placeholder.png',
            size: item.size,
            color: item.variantColor,
            quantity: item.quantity,
            priceBefore: item.price, // For now, using sale price for both
            priceAfter: item.price,
            discount: 0,
            total: item.subtotal,
            stock: item.maxStock,
            isActive: item.maxStock > 0,
            productId: item.productId,
            variantId: item.variantId
        }));

        // Check if any items are out of stock or inactive
        const hasInactiveItems = items.some(item => !item.isActive || item.stock === 0);

        res.render("user/cart", {
            items,
            subtotal: cartData.totalAmount,
            shipping: 0, // Free shipping for now
            total: cartData.totalAmount,
            name,
            cartCount,
            wishlistCount,
            hasInactiveItems
        });

    } catch (err) {
        console.error("viewCart error:", err.message);
        res.redirect("/products");
    }
};

// POST /cart/update - Update item quantity
const updateQuantity = async (req, res) => {
    try {
        if (!req.session.userId) {
            return res.status(401).json({ 
                success: false, 
                message: "Please login first" 
            });
        }

        const { productId, variantId, size, quantity } = req.body;

        const cart = await cartService.updateQuantity(req.session.userId, {
            productId,
            variantId,
            size,
            quantity: parseInt(quantity)
        });

        return res.json({ 
            success: true, 
            message: "Cart updated",
            cartCount: cart.totalItems
        });

    } catch (err) {
        console.error("updateQuantity error:", err.message);

        if (err.message.startsWith("STOCK_LIMIT:")) {
            const stock = err.message.split(":")[1];
            return res.status(400).json({ 
                success: false, 
                message: `Only ${stock} items available` 
            });
        }

        if (err.message.startsWith("MAX_QUANTITY_LIMIT:")) {
            const limit = err.message.split(":")[1];
            return res.status(400).json({ 
                success: false, 
                message: `Maximum ${limit} items allowed` 
            });
        }

        return res.status(400).json({ 
            success: false, 
            message: err.message || "Failed to update cart" 
        });
    }
};

// POST /cart/remove - Remove item from cart
const removeItem = async (req, res) => {
    try {
        if (!req.session.userId) {
            return res.status(401).json({ 
                success: false, 
                message: "Please login first" 
            });
        }

        const { productId, variantId, size } = req.body;

        const cart = await cartService.removeItem(req.session.userId, {
            productId,
            variantId,
            size
        });

        return res.json({ 
            success: true, 
            message: "Item removed from cart",
            cartCount: cart.totalItems
        });

    } catch (err) {
        console.error("removeItem error:", err.message);
        return res.status(500).json({ 
            success: false, 
            message: "Failed to remove item" 
        });
    }
};

// POST /cart/clear - Clear entire cart
const clearCart = async (req, res) => {
    try {
        if (!req.session.userId) {
            return res.status(401).json({ 
                success: false, 
                message: "Please login first" 
            });
        }

        await cartService.clearCart(req.session.userId);

        return res.json({ 
            success: true, 
            message: "Cart cleared" 
        });

    } catch (err) {
        console.error("clearCart error:", err.message);
        return res.status(500).json({ 
            success: false, 
            message: "Failed to clear cart" 
        });
    }
};

// PATCH /cart/updateQuantity - Update quantity (legacy format for existing cart.ejs)
const updateQuantityLegacy = async (req, res) => {
    try {
        if (!req.session.userId) {
            return res.status(401).json({ 
                success: false, 
                message: "Please login first" 
            });
        }

        const { cartItemId, action } = req.body;
        
        // Parse the cartItemId which is in format: productId_variantId_size
        const [productId, variantId, size] = cartItemId.split('_');

        // Get current cart to find current quantity
        const cart = await cartService.getCart(req.session.userId);
        const item = cart.items.find(i => 
            i.productId.toString() === productId && 
            i.variantId.toString() === variantId && 
            i.size === size
        );

        if (!item) {
            return res.status(404).json({ 
                success: false, 
                message: "Item not found in cart" 
            });
        }

        let newQuantity = item.quantity;
        if (action === 'increment') {
            newQuantity += 1;
        } else if (action === 'decrement') {
            newQuantity -= 1;
        }

        if (newQuantity < 1) {
            return res.status(400).json({ 
                success: false, 
                message: "Quantity must be at least 1" 
            });
        }

        const updatedCart = await cartService.updateQuantity(req.session.userId, {
            productId,
            variantId,
            size,
            quantity: newQuantity
        });

        return res.json({ 
            success: true, 
            message: "Cart updated",
            quantity: newQuantity,
            cartCount: updatedCart.totalItems
        });

    } catch (err) {
        console.error("updateQuantityLegacy error:", err.message);

        if (err.message.startsWith("STOCK_LIMIT:")) {
            const stock = err.message.split(":")[1];
            return res.status(400).json({ 
                success: false, 
                message: `Only ${stock} items available in stock` 
            });
        }

        if (err.message.startsWith("MAX_QUANTITY_LIMIT:")) {
            const limit = err.message.split(":")[1];
            return res.status(400).json({ 
                success: false, 
                message: `Maximum ${limit} items allowed per product` 
            });
        }

        return res.status(400).json({ 
            success: false, 
            message: err.message || "Failed to update cart" 
        });
    }
};

// DELETE /cart/remove - Remove item (legacy format for existing cart.ejs)
const removeItemLegacy = async (req, res) => {
    try {
        if (!req.session.userId) {
            return res.status(401).json({ 
                success: false, 
                message: "Please login first" 
            });
        }

        const { cartItemId } = req.body;
        
        // Parse the cartItemId which is in format: productId_variantId_size
        const [productId, variantId, size] = cartItemId.split('_');

        const cart = await cartService.removeItem(req.session.userId, {
            productId,
            variantId,
            size
        });

        return res.json({ 
            success: true, 
            message: "Item removed from cart",
            cartCount: cart.totalItems
        });

    } catch (err) {
        console.error("removeItemLegacy error:", err.message);
        return res.status(500).json({ 
            success: false, 
            message: "Failed to remove item" 
        });
    }
};

// GET /cart/count - Get cart item count
const getCartCount = async (req, res) => {
    try {
        if (!req.session.userId) {
            return res.json({ success: true, count: 0 });
        }

        const cart = await cartService.getCart(req.session.userId);
        const count = cart.totalItems || 0;

        return res.json({ success: true, count });
    } catch (err) {
        console.error("getCartCount error:", err.message);
        return res.json({ success: true, count: 0 });
    }
};

// GET /cart/total - Get cart total for checkout
const getCartTotal = async (req, res) => {
    try {
        if (!req.session.userId) {
            return res.json({ 
                success: true, 
                subtotal: 0, 
                shipping: 0, 
                total: 0,
                items: 0
            });
        }

        const cart = await cartService.getCart(req.session.userId);
        const subtotal = cart.totalAmount || 0;
        const shipping = subtotal >= 500 ? 0 : 50;
        const total = subtotal + shipping;

        return res.json({ 
            success: true, 
            subtotal,
            shipping,
            total,
            items: cart.totalItems || 0
        });
    } catch (err) {
        console.error("getCartTotal error:", err.message);
        return res.json({ 
            success: true, 
            subtotal: 0, 
            shipping: 0, 
            total: 0,
            items: 0
        });
    }
};

module.exports = {
    addToCart,
    viewCart,
    updateQuantity,
    removeItem,
    clearCart,
    updateQuantityLegacy,
    removeItemLegacy,
    getCartCount,
    getCartTotal
};
