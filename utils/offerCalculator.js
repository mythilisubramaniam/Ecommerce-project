/**
 * Calculate the best offer for a product
 * @param {Object} product - Product object
 * @param {Array} activeOffers - Array of active offers
 * @returns {Object} { finalPrice, discountPercentage, appliedOffer }
 */
const calculateBestOffer = (product, activeOffers = []) => {
    // If no offers, return original price
    if (!activeOffers || activeOffers.length === 0) {
        return {
            finalPrice: product.price || 0,
            discountPercentage: 0,
            appliedOffer: null
        };
    }

    let bestPrice = product.price || 0;
    let bestDiscount = 0;
    let bestOffer = null;

    // Check each offer
    for (const offer of activeOffers) {
        // Check if offer applies to this product's category
        if (offer.category && product.category) {
            const productCategoryId = product.category._id || product.category;
            const offerCategoryId = offer.category._id || offer.category;
            
            if (productCategoryId.toString() !== offerCategoryId.toString()) {
                continue;
            }
        }

        // Calculate discount
        let discountedPrice = bestPrice;
        if (offer.discountType === "percentage") {
            discountedPrice = bestPrice * (1 - offer.discountValue / 100);
        } else if (offer.discountType === "fixed") {
            discountedPrice = bestPrice - offer.discountValue;
        }

        // Ensure price doesn't go below 0
        discountedPrice = Math.max(0, discountedPrice);

        // Check if this is the best offer
        if (discountedPrice < bestPrice) {
            const discountPercentage = ((bestPrice - discountedPrice) / bestPrice) * 100;
            if (discountPercentage > bestDiscount) {
                bestPrice = discountedPrice;
                bestDiscount = discountPercentage;
                bestOffer = offer;
            }
        }
    }

    return {
        finalPrice: Math.round(bestPrice),
        discountPercentage: Math.round(bestDiscount),
        appliedOffer: bestOffer
    };
};

module.exports = { calculateBestOffer };
