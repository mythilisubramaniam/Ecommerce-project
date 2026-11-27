
// OFFER SERVICE - Database operations

const Offer = require("../../models/offerModel");
const Category = require("../../models/categoryModel");
const Product = require("../../models/productModel");

// --------------------------------------------
// 1. GET ALL OFFERS (for listing page)
// --------------------------------------------
const getAllOffers = async () => {
    try {
        // Find all offers with categories and product details, newest first
        const offers = await Offer.find()
            .populate('categories', 'name') // Category field
            .populate('products', 'name brand')  // Product fields
            .sort({ createdAt: -1 });
        
        return {
            success: true,
            offers: offers
        };
    } catch (error) {
        console.error("Get all offers error:", error);
        return {
            success: false,
            message: "Failed to fetch offers"
        };
    }
};

// 2. GET SINGLE OFFER BY ID (for edit page)

const getOfferById = async (offerId) => {
    try {
        const offer = await Offer.findById(offerId)
            .populate('categories', 'name') // Category field
            .populate('products', 'name brand');  // Product fields
        
        if (!offer) {
            return {
                success: false,
                message: "Offer not found"
            };
        }
        
        return {
            success: true,
            offer: offer
        };
    } catch (error) {
        console.error("Get offer by ID error:", error);
        return {
            success: false,
            message: "Failed to fetch offer"
        };
    }
};

// 3. GET ALL CATEGORIES (for dropdown in form)

const getAllCategories = async () => {
    try {
        const categories = await Category.find({ isDeleted: false })
            .select('name')
            .sort({ name: 1 }); // A to Z
        
        return {
            success: true,
            categories: categories
        };
    } catch (error) {
        console.error("Get categories error:", error);
        return {
            success: false,
            categories: []
        };
    }
};

// 4. GET ALL PRODUCTS (for checkbox list in form)

const getAllProducts = async () => {
    try {
        const products = await Product.find({ 
            isListed: true,
            isDeleted: false 
        })
            .select('name brand category')
            .populate('category', 'name')
            .sort({ name: 1 }); // A to Z
        
        return {
            success: true,
            products: products
        };
    } catch (error) {
        console.error("Get products error:", error);
        return {
            success: false,
            products: []
        };
    }
};


// 5. CREATE NEW OFFER

const createOffer = async (data) => {
    try {
        // ===== VALIDATION =====
        
        // 1. Validate offer name
        const name = data.name?.trim();
        if (!name || name.length < 3 || name.length > 100) {
            return {
                success: false,
                message: "Offer name must be between 3 and 100 characters"
            };
        }
        
        // Check if offer name already exists
        const existingOffer = await Offer.findOne({ name: name });
        if (existingOffer) {
            return {
                success: false,
                message: "Offer name already exists"
            };
        }
        
        // 2. Validate discount type
        const discountType = data.discountType?.toLowerCase();
        if (!discountType || !["percentage", "fixed"].includes(discountType)) {
            return {
                success: false,
                message: "Invalid discount type. Must be 'percentage' or 'fixed'"
            };
        }
        
        // 3. Validate discount value
        const discountValue = parseFloat(data.discountValue);
        if (isNaN(discountValue) || discountValue <= 0) {
            return {
                success: false,
                message: "Discount value must be greater than 0"
            };
        }
        
        if (discountType === "percentage") {
            if (discountValue > 100) {
                return {
                    success: false,
                    message: "Percentage discount cannot exceed 100%"
                };
            }
            if (discountValue < 1) {
                return {
                    success: false,
                    message: "Percentage discount must be at least 1%"
                };
            }
        }
        
        // 4. Validate dates
        const validFrom = new Date(data.validFrom);
        const validTo = new Date(data.validTo);
        
        if (isNaN(validFrom.getTime()) || isNaN(validTo.getTime())) {
            return {
                success: false,
                message: "Invalid date format"
            };
        }
        
        if (validFrom >= validTo) {
            return {
                success: false,
                message: "Valid From date must be before Valid To date"
            };
        }
        
        // 5. Validate description
        const description = data.description?.trim() || "";
        if (description.length > 500) {
            return {
                success: false,
                message: "Description cannot exceed 500 characters"
            };
        }
        
        // 6. Validate offer type and targets
        const offerType = data.offerType || "category";
        if (!["category", "product"].includes(offerType)) {
            return {
                success: false,
                message: "Invalid offer type. Must be 'category' or 'product'"
            };
        }

        // Validate categories for category offers
        let validatedCategories = [];
        if (offerType === "category") {
            if (!data.categories || data.categories.length === 0) {
                return {
                    success: false,
                    message: "At least one category is required for category-level offers"
                };
            }

            // Convert to array if string (single selection)
            const categoryIds = Array.isArray(data.categories) ? data.categories : [data.categories];

            // Validate each category exists and is active
            for (const categoryId of categoryIds) {
                const category = await Category.findById(categoryId);
                if (!category || category.isDeleted) {
                    return {
                        success: false,
                        message: `Category not found or inactive: ${categoryId}`
                    };
                }
                validatedCategories.push(categoryId);
            }

            if (validatedCategories.length === 0) {
                return {
                    success: false,
                    message: "No valid categories selected"
                };
            }
        }

        // Validate products for product offers
        let validatedProducts = [];
        if (offerType === "product") {
            if (!data.products || data.products.length === 0) {
                return {
                    success: false,
                    message: "At least one product is required for product-level offers"
                };
            }

            // Convert to array if string
            const productIds = Array.isArray(data.products) ? data.products : [data.products];

            // Validate each product exists and is active
            for (const productId of productIds) {
                const product = await Product.findById(productId);
                if (!product || product.isDeleted || !product.isListed) {
                    return {
                        success: false,
                        message: `Product not found or inactive: ${productId}`
                    };
                }
                validatedProducts.push(productId);
            }

            if (validatedProducts.length === 0) {
                return {
                    success: false,
                    message: "No valid products selected"
                };
            }
        }
        
        // ===== CREATE OFFER =====
        const offerData = {
            name: name,
            description: description,
            offerType: offerType,
            discountType: discountType,
            discountValue: discountValue,
            validFrom: validFrom,
            validTo: validTo,
            isActive: true
        };

        // Add categories or products based on type
        if (offerType === "category") {
            offerData.categories = validatedCategories;
            offerData.products = [];
        } else {
            offerData.products = validatedProducts;
            offerData.categories = [];
        }

        const newOffer = new Offer(offerData);
        await newOffer.save();
        
        return {
            success: true,
            message: `${offerType === 'product' ? 'Product' : 'Category'} offer created successfully`,
            offer: newOffer
        };
    } catch (error) {
        console.error("Create offer error:", error);
        return {
            success: false,
            message: error.message || "Failed to create offer"
        };
    }
};


// 6. UPDATE EXISTING OFFER

const updateOffer = async (offerId, data) => {
    try {
        // Find the offer
        const offer = await Offer.findById(offerId);
        
        if (!offer) {
            return {
                success: false,
                message: "Offer not found"
            };
        }
        
        // ===== VALIDATION =====
        
        // 1. Validate offer name
        const name = data.name?.trim();
        if (!name || name.length < 3 || name.length > 100) {
            return {
                success: false,
                message: "Offer name must be between 3 and 100 characters"
            };
        }
        
        // Check if changing name to one that already exists
        if (name !== offer.name) {
            const existingOffer = await Offer.findOne({ 
                name: name,
                _id: { $ne: offerId }
            });
            
            if (existingOffer) {
                return {
                    success: false,
                    message: "Offer name already exists"
                };
            }
        }
        
        // 2. Validate discount type
        const discountType = data.discountType?.toLowerCase();
        if (!discountType || !["percentage", "fixed"].includes(discountType)) {
            return {
                success: false,
                message: "Invalid discount type"
            };
        }
        
        // 3. Validate discount value
        const discountValue = parseFloat(data.discountValue);
        if (isNaN(discountValue) || discountValue <= 0) {
            return {
                success: false,
                message: "Discount value must be greater than 0"
            };
        }
        
        if (discountType === "percentage") {
            if (discountValue > 100) {
                return {
                    success: false,
                    message: "Percentage discount cannot exceed 100%"
                };
            }
            if (discountValue < 1) {
                return {
                    success: false,
                    message: "Percentage discount must be at least 1%"
                };
            }
        }
        
        // 4. Validate dates
        const validFrom = new Date(data.validFrom);
        const validTo = new Date(data.validTo);
        
        if (isNaN(validFrom.getTime()) || isNaN(validTo.getTime())) {
            return {
                success: false,
                message: "Invalid date format"
            };
        }
        
        if (validFrom >= validTo) {
            return {
                success: false,
                message: "Valid From date must be before Valid To date"
            };
        }
        
        // 5. Validate description
        const description = data.description?.trim() || "";
        if (description.length > 500) {
            return {
                success: false,
                message: "Description cannot exceed 500 characters"
            };
        }
        
        // 6. Validate offer type and targets
        const offerType = data.offerType || offer.offerType || "category";
        if (!["category", "product"].includes(offerType)) {
            return {
                success: false,
                message: "Invalid offer type. Must be 'category' or 'product'"
            };
        }

        // Validate categories for category offers
        let validatedCategories = [];
        if (offerType === "category") {
            if (!data.categories || data.categories.length === 0) {
                return {
                    success: false,
                    message: "At least one category is required for category-level offers"
                };
            }

            const categoryIds = Array.isArray(data.categories) ? data.categories : [data.categories];

            for (const categoryId of categoryIds) {
                const category = await Category.findById(categoryId);
                if (!category || category.isDeleted) {
                    return {
                        success: false,
                        message: `Category not found or inactive: ${categoryId}`
                    };
                }
                validatedCategories.push(categoryId);
            }
        }

        // Validate products for product offers
        let validatedProducts = [];
        if (offerType === "product") {
            if (!data.products || data.products.length === 0) {
                return {
                    success: false,
                    message: "At least one product is required for product-level offers"
                };
            }

            const productIds = Array.isArray(data.products) ? data.products : [data.products];

            for (const productId of productIds) {
                const product = await Product.findById(productId);
                if (!product || product.isDeleted || !product.isListed) {
                    return {
                        success: false,
                        message: `Product not found or inactive: ${productId}`
                    };
                }
                validatedProducts.push(productId);
            }
        }
        
        // ===== UPDATE OFFER =====
        offer.name = name;
        offer.description = description;
        offer.offerType = offerType;
        offer.discountType = discountType;
        offer.discountValue = discountValue;
        offer.validFrom = validFrom;
        offer.validTo = validTo;

        // Update categories or products based on type
        if (offerType === "category") {
            offer.categories = validatedCategories;
            offer.products = [];
        } else {
            offer.products = validatedProducts;
            offer.categories = [];
        }
        
        await offer.save();
        
        return {
            success: true,
            message: `${offerType === 'product' ? 'Product' : 'Category'} offer updated successfully`,
            offer: offer
        };
    } catch (error) {
        console.error("Update offer error:", error);
        return {
            success: false,
            message: error.message || "Failed to update offer"
        };
    }
};

// --------------------------------------------
// 7. DELETE OFFER (Soft delete - set inactive)
// --------------------------------------------
const deleteOffer = async (offerId) => {
    try {
        const offer = await Offer.findById(offerId);
        
        if (!offer) {
            return {
                success: false,
                message: "Offer not found"
            };
        }
        
        // Soft delete - set isActive to false
        offer.isActive = false;
        await offer.save();
        
        return {
            success: true,
            message: "Offer deleted successfully"
        };
    } catch (error) {
        console.error("Delete offer error:", error);
        return {
            success: false,
            message: "Failed to delete offer"
        };
    }
};

// 8. TOGGLE OFFER STATUS (Active/Inactive)

const toggleOfferStatus = async (offerId) => {
    try {
        const offer = await Offer.findById(offerId);
        
        if (!offer) {
            return {
                success: false,
                message: "Offer not found"
            };
        }
        
        // Toggle: true becomes false, false becomes true
        offer.isActive = !offer.isActive;
        await offer.save();
        
        return {
            success: true,
            message: `Offer ${offer.isActive ? 'activated' : 'deactivated'} successfully`,
            offer: offer
        };
    } catch (error) {
        console.error("Toggle offer status error:", error);
        return {
            success: false,
            message: "Failed to toggle offer status"
        };
    }
};

// Export all functions
module.exports = {
    getAllOffers,
    getOfferById,
    getAllCategories,
    getAllProducts,
    createOffer,
    updateOffer,
    deleteOffer,
    toggleOfferStatus
};
