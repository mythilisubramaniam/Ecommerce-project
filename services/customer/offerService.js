// ============================================
// CUSTOMER OFFER SERVICE
// Apply product and category offers
// ============================================

const Offer = require("../../models/offerModel");

/**
 * Get all active offers
 * @returns {Array} Active offers
 */
const getActiveOffers = async () => {
    try {
        const now = new Date();
        
        const offers = await Offer.find({
            isActive: true,
            validFrom: { $lte: now },
            validTo: { $gte: now }
        }).populate('category', '_id name');
        
        return offers;
    } catch (error) {
        console.error("Get active offers error:", error);
        return [];
    }
};

/**
 * Get active offers for a specific category
 * @param {String} categoryId - Category ID
 * @returns {Array} Active category offers
 */
const getActiveOffersForCategory = async (categoryId) => {
    try {
        const now = new Date();
        
        console.log(`  📅 Current date: ${now.toISOString()}`);
        console.log(`  🔍 Searching offers for category: ${categoryId}`);
        
        const offers = await Offer.find({
            isActive: true,
            category: categoryId,
            validFrom: { $lte: now },
            validTo: { $gte: now }
        });
        
        console.log(`  ✅ Found ${offers.length} active offers`);
        if (offers.length > 0) {
            offers.forEach(offer => {
                console.log(`    - ${offer.name}: ${offer.discountValue}${offer.discountType === 'percentage' ? '%' : '₹'} (${offer.validFrom.toLocaleDateString()} - ${offer.validTo.toLocaleDateString()})`);
            });
        }
        
        return offers;
    } catch (error) {
        console.error("Get category offers error:", error);
        return [];
    }
};

/**
 * Calculate best price after applying offers
 * @param {Number} originalPrice - Original sale price
 * @param {String} categoryId - Product category ID
 * @returns {Object} { finalPrice, discountPercentage, appliedOffer }
 */
const calculateBestPrice = async (originalPrice, categoryId) => {
    try {
        if (!originalPrice || originalPrice <= 0) {
            return {
                finalPrice: originalPrice,
                discountPercentage: 0,
                appliedOffer: null
            };
        }

        // Get active offers for this category
        const offers = await getActiveOffersForCategory(categoryId);
        
        if (!offers || offers.length === 0) {
            return {
                finalPrice: originalPrice,
                discountPercentage: 0,
                appliedOffer: null
            };
        }

        let bestPrice = originalPrice;
        let bestOffer = null;

        // Compare all offers and find the best one
        for (const offer of offers) {
            let discountedPrice = originalPrice;

            if (offer.discountType === "percentage") {
                discountedPrice = originalPrice * (1 - offer.discountValue / 100);
            } else if (offer.discountType === "fixed") {
                discountedPrice = originalPrice - offer.discountValue;
            }

            // Ensure price doesn't go below 0
            discountedPrice = Math.max(0, discountedPrice);

            // Keep the lowest price (best for customer)
            if (discountedPrice < bestPrice) {
                bestPrice = discountedPrice;
                bestOffer = offer;
            }
        }

        // Calculate discount percentage
        const discountPercentage = bestOffer 
            ? Math.round(((originalPrice - bestPrice) / originalPrice) * 100)
            : 0;

        return {
            finalPrice: Math.round(bestPrice),
            discountPercentage: discountPercentage,
            appliedOffer: bestOffer ? {
                _id: bestOffer._id,
                name: bestOffer.name,
                description: bestOffer.description
            } : null
        };
    } catch (error) {
        console.error("Calculate best price error:", error);
        return {
            finalPrice: originalPrice,
            discountPercentage: 0,
            appliedOffer: null
        };
    }
};

/**
 * Apply offer to variant
 * @param {Object} variant - Product variant
 * @param {String} categoryId - Product category ID
 * @returns {Object} Enhanced variant with offer applied
 */
const applyOfferToVariant = async (variant, categoryId) => {
    try {
        const originalPrice = variant.salePrice || variant.regularPrice;
        
        const offerResult = await calculateBestPrice(originalPrice, categoryId);
        
        return {
            ...variant,
            originalSalePrice: originalPrice,
            finalPrice: offerResult.finalPrice,
            offerDiscount: offerResult.discountPercentage,
            appliedOffer: offerResult.appliedOffer,
            hasOffer: offerResult.discountPercentage > 0
        };
    } catch (error) {
        console.error("Apply offer to variant error:", error);
        return variant;
    }
};

/**
 * Apply offers to all product variants
 * @param {Object} product - Product with variants
 * @returns {Object} Product with offers applied to variants
 */
const applyOffersToProduct = async (product) => {
    try {
        if (!product.variants || product.variants.length === 0) {
            return product;
        }

        const categoryId = product.category?._id || product.category;
        
        // Apply offers to each variant
        const enhancedVariants = [];
        for (const variant of product.variants) {
            const enhancedVariant = await applyOfferToVariant(variant, categoryId);
            enhancedVariants.push(enhancedVariant);
        }
        
        // Calculate overall product price range with offers
        const activePrices = enhancedVariants
            .filter(v => v.isActive !== false)
            .map(v => v.finalPrice || v.salePrice);
        
        const minPrice = activePrices.length > 0 ? Math.min(...activePrices) : 0;
        const maxPrice = activePrices.length > 0 ? Math.max(...activePrices) : 0;
        
        // Check if any variant has an offer
        const hasAnyOffer = enhancedVariants.some(v => v.hasOffer);
        
        return {
            ...product,
            variants: enhancedVariants,
            minOfferPrice: minPrice,
            maxOfferPrice: maxPrice,
            hasOffer: hasAnyOffer
        };
    } catch (error) {
        console.error("Apply offers to product error:", error);
        return product;
    }
};

module.exports = {
    getActiveOffers,
    getActiveOffersForCategory,
    calculateBestPrice,
    applyOfferToVariant,
    applyOffersToProduct
};
