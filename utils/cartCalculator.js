const Cart = require("../models/cartModel");
const Product = require("../models/productModel");

/**
 * Calculate cart totals including subtotal, shipping, discount, and total
 * @param {String} userId - User ID
 * @param {Object} session - Express session object
 * @returns {Object} { success, subtotal, shipping, couponDiscount, total, items, couponValidationMessage }
 */
const calculateCartTotals = async (userId, session = {}) => {
    try {
        // Get cart with populated product details
        const cart = await Cart.findOne({ userId })
            .populate({
                path: 'items.productId',
                select: 'name brand images variants category'
            });

        if (!cart || !cart.items || cart.items.length === 0) {
            return {
                success: false,
                subtotal: 0,
                shipping: 0,
                couponDiscount: 0,
                total: 0,
                items: [],
                couponValidationMessage: ""
            };
        }

        // Build items array with all details needed for order
        const items = [];
        let subtotal = 0;

        for (const item of cart.items) {
            if (!item.productId) continue;

            const product = item.productId;

            // Find the variant
            const variant = product.variants.id(item.variantId);
            if (!variant) continue;

            // Find size info
            const sizeInfo = variant.sizes.find(s => s.size === item.size);
            if (!sizeInfo) continue;

            // Use stored price from cart (original sale price without offer)
            const itemPrice = item.price || variant.salePrice;
            
            // Apply offer at display time
            const categoryId = product.category?._id || product.category;
            const offerService = require('../services/customer/offerService');
            const offerResult = await offerService.calculateBestPrice(itemPrice, categoryId);
            const finalPrice = offerResult.finalPrice;
            
            const itemTotal = finalPrice * item.quantity;
            subtotal += itemTotal;

            // Add to items array
            items.push({
                productId: product._id,
                variantId: variant._id,
                variation: variant._id, // For backward compatibility
                name: product.name,
                brand: product.brand,
                quantity: item.quantity,
                size: item.size,
                color: variant.color,
                price: finalPrice, // Final price with offer applied
                originalPrice: variant.regularPrice,
                images: variant.images && variant.images.length > 0 ? variant.images : 
                        (product.images && product.images.length > 0 ? product.images : []),
                stock: sizeInfo.stock
            });
        }

        // Calculate shipping (free shipping over ₹500, otherwise ₹50)
        const shipping = subtotal >= 500 ? 0 : 50;

        // Get coupon discount from session
        const couponDiscount = (session.appliedCoupon && session.appliedCoupon.discount) || 0;
        const appliedCouponCode = (session.appliedCoupon && session.appliedCoupon.code) || null;
        const couponValidationMessage = session.couponValidationMessage || "";

        // Calculate total
        const total = subtotal + shipping - couponDiscount;

        return {
            success: true,
            subtotal: Math.round(subtotal),
            shipping: Math.round(shipping),
            couponDiscount: Math.round(couponDiscount),
            total: Math.max(0, Math.round(total)),
            items: items,
            appliedCouponCode: appliedCouponCode,
            couponValidationMessage
        };

    } catch (error) {
        console.error("calculateCartTotals error:", error.message);
        return {
            success: false,
            subtotal: 0,
            shipping: 0,
            couponDiscount: 0,
            total: 0,
            items: [],
            couponValidationMessage: ""
        };
    }
};

module.exports = { calculateCartTotals };
