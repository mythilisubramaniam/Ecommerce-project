
// Apply product and category offers

const Offer = require("../../models/offerModel");

//active offer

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

const getActiveOffersForCategory = async (categoryId) => {
    try {
        const now = new Date();
        
        console.log(`  📅 Current date: ${now.toISOString()}`);
        console.log(`  🔍 Searching offers for category: ${categoryId}`);
        
        const offers = await Offer.find({
            isActive: true,
            offerType: 'category',
            category: categoryId,
            validFrom: { $lte: now },
            validTo: { $gte: now }
        });
        
        console.log(`  ✅ Found ${offers.length} active category offers`);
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

// Get active offers for a specific product
const getActiveOffersForProduct = async (productId) => {
    try {
        const now = new Date();
        
        console.log(`  📅 Current date: ${now.toISOString()}`);
        console.log(`  🔍 Searching offers for product: ${productId}`);
        
        const offers = await Offer.find({
            isActive: true,
            offerType: 'product',
            products: productId,
            validFrom: { $lte: now },
            validTo: { $gte: now }
        });
        
        console.log(`  ✅ Found ${offers.length} active product offers`);
        if (offers.length > 0) {
            offers.forEach(offer => {
                console.log(`    - ${offer.name}: ${offer.discountValue}${offer.discountType === 'percentage' ? '%' : '₹'} (${offer.validFrom.toLocaleDateString()} - ${offer.validTo.toLocaleDateString()})`);
            });
        }
        
        return offers;
    } catch (error) {
        console.error("Get product offers error:", error);
        return [];
    }
};

const calculateBestPrice = async (originalPrice, categoryId, productId) => {
    try {
        if (!originalPrice || originalPrice <= 0) {
            return {
                finalPrice: originalPrice,
                discountPercentage: 0,
                appliedOffer: null
            };
        }

        // Get active offers for both category and product
        const categoryOffers = categoryId ? await getActiveOffersForCategory(categoryId) : [];
        const productOffers = productId ? await getActiveOffersForProduct(productId) : [];
        
        // Combine all offers
        const allOffers = [...categoryOffers, ...productOffers];
        
        if (!allOffers || allOffers.length === 0) {
            return {
                finalPrice: originalPrice,
                discountPercentage: 0,
                appliedOffer: null
            };
        }

        let bestPrice = originalPrice;
        let bestOffer = null;

        // Compare all offers and find the best one
        for (const offer of allOffers) {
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
                description: bestOffer.description,
                offerType: bestOffer.offerType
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

const applyOfferToVariant = async (variant, categoryId, productId) => {
    try {
        const originalPrice = variant.salePrice || variant.regularPrice;
        
        const offerResult = await calculateBestPrice(originalPrice, categoryId, productId);
        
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


const applyOffersToProduct = async (product) => {
    try {
        if (!product.variants || product.variants.length === 0) {
            return product;
        }

        const categoryId = product.category?._id || product.category;
        const productId = product._id;
        
        // Apply offers to each variant
        const enhancedVariants = [];
        for (const variant of product.variants) {
            const enhancedVariant = await applyOfferToVariant(variant, categoryId, productId);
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
    getActiveOffersForProduct,
    calculateBestPrice,
    applyOfferToVariant,
    applyOffersToProduct
};
