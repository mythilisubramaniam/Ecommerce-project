// ============================================
// COUPON SERVICE - Database operations
// ============================================

const Coupon = require("../../models/couponModel");
const User = require("../../models/userModel");

// --------------------------------------------
// 1. GET ALL COUPONS (for listing page)
// --------------------------------------------
const getAllCoupons = async () => {
    try {
        // Find all coupons, newest first, and populate user details
        const coupons = await Coupon.find()
            .populate('usedBy.userId', 'firstName lastName email')
            .sort({ createdAt: -1 }); // -1 = descending (newest first)
        
        return {
            success: true,
            coupons: coupons
        };
    } catch (error) {
        console.error("Get all coupons error:", error);
        return {
            success: false,
            message: "Failed to fetch coupons"
        };
    }
};

// --------------------------------------------
// 2. GET SINGLE COUPON BY ID (for edit page)
// --------------------------------------------
const getCouponById = async (couponId) => {
    try {
        const coupon = await Coupon.findById(couponId);
        
        if (!coupon) {
            return {
                success: false,
                message: "Coupon not found"
            };
        }
        
        return {
            success: true,
            coupon: coupon
        };
    } catch (error) {
        console.error("Get coupon by ID error:", error);
        return {
            success: false,
            message: "Failed to fetch coupon"
        };
    }
};

// --------------------------------------------
// 3. CREATE NEW COUPON
// --------------------------------------------
const createCoupon = async (data) => {
    try {
        // ===== VALIDATION =====
        
        // 1. Validate code
        const code = data.code?.trim().toUpperCase();
        if (!code || code.length < 3 || code.length > 20) {
            return {
                success: false,
                message: "Coupon code must be between 3 and 20 characters"
            };
        }
        
        // Check if code already exists
        const existingCoupon = await Coupon.findOne({ code: code });
        if (existingCoupon) {
            return {
                success: false,
                message: "Coupon code already exists"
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
        
        // 4. Validate minimum purchase
        const minimumPurchase = parseFloat(data.minimumPurchase) || 0;
        if (minimumPurchase < 0) {
            return {
                success: false,
                message: "Minimum purchase amount cannot be negative"
            };
        }
        
        // 5. Validate max discount
        const maxDiscount = parseFloat(data.maxDiscount) || 0;
        if (maxDiscount < 0) {
            return {
                success: false,
                message: "Maximum discount amount cannot be negative"
            };
        }
        
        // 6. Validate usage limit per user
        const usageLimitPerUser = parseInt(data.usageLimitPerUser) || 1;
        if (usageLimitPerUser <= 0) {
            return {
                success: false,
                message: "Usage limit must be at least 1"
            };
        }
        
        // 7. Validate dates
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
        
        // 8. Validate description length
        const description = data.description?.trim() || "";
        if (description.length > 500) {
            return {
                success: false,
                message: "Description cannot exceed 500 characters"
            };
        }
        
        // ===== CREATE COUPON =====
        const newCoupon = new Coupon({
            code: code,
            description: description,
            discountType: discountType,
            discountValue: discountValue,
            minimumPurchase: minimumPurchase,
            maxDiscount: maxDiscount,
            validFrom: validFrom,
            validTo: validTo,
            usageLimitPerUser: usageLimitPerUser,
            isActive: true
        });
        
        await newCoupon.save();
        
        return {
            success: true,
            message: "Coupon created successfully",
            coupon: newCoupon
        };
    } catch (error) {
        console.error("Create coupon error:", error);
        return {
            success: false,
            message: error.message || "Failed to create coupon"
        };
    }
};

// --------------------------------------------
// 4. UPDATE EXISTING COUPON
// --------------------------------------------
const updateCoupon = async (couponId, data) => {
    try {
        // Find the coupon
        const coupon = await Coupon.findById(couponId);
        
        if (!coupon) {
            return {
                success: false,
                message: "Coupon not found"
            };
        }
        
        // ===== VALIDATION =====
        
        // 1. Validate code
        const code = data.code?.trim().toUpperCase();
        if (!code || code.length < 3 || code.length > 20) {
            return {
                success: false,
                message: "Coupon code must be between 3 and 20 characters"
            };
        }
        
        // Check if changing code to one that already exists
        if (code !== coupon.code) {
            const existingCoupon = await Coupon.findOne({ 
                code: code,
                _id: { $ne: couponId }
            });
            
            if (existingCoupon) {
                return {
                    success: false,
                    message: "Coupon code already exists"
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
        
        // 4. Validate minimum purchase
        const minimumPurchase = parseFloat(data.minimumPurchase) || 0;
        if (minimumPurchase < 0) {
            return {
                success: false,
                message: "Minimum purchase amount cannot be negative"
            };
        }
        
        // 5. Validate max discount
        const maxDiscount = parseFloat(data.maxDiscount) || 0;
        if (maxDiscount < 0) {
            return {
                success: false,
                message: "Maximum discount amount cannot be negative"
            };
        }
        
        // 6. Validate usage limit
        const usageLimitPerUser = parseInt(data.usageLimitPerUser) || 1;
        if (usageLimitPerUser <= 0) {
            return {
                success: false,
                message: "Usage limit must be at least 1"
            };
        }
        
        // 7. Validate dates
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
        
        // 8. Validate description
        const description = data.description?.trim() || "";
        if (description.length > 500) {
            return {
                success: false,
                message: "Description cannot exceed 500 characters"
            };
        }
        
        // ===== UPDATE COUPON =====
        coupon.code = code;
        coupon.description = description;
        coupon.discountType = discountType;
        coupon.discountValue = discountValue;
        coupon.minimumPurchase = minimumPurchase;
        coupon.maxDiscount = maxDiscount;
        coupon.validFrom = validFrom;
        coupon.validTo = validTo;
        coupon.usageLimitPerUser = usageLimitPerUser;
        
        await coupon.save();
        
        return {
            success: true,
            message: "Coupon updated successfully",
            coupon: coupon
        };
    } catch (error) {
        console.error("Update coupon error:", error);
        return {
            success: false,
            message: error.message || "Failed to update coupon"
        };
    }
};

// --------------------------------------------
// 5. DELETE COUPON (Soft delete - set inactive)
// --------------------------------------------
const deleteCoupon = async (couponId) => {
    try {
        const coupon = await Coupon.findById(couponId);
        
        if (!coupon) {
            return {
                success: false,
                message: "Coupon not found"
            };
        }
        
        // Soft delete - just set isActive to false
        coupon.isActive = false;
        await coupon.save();
        
        return {
            success: true,
            message: "Coupon deleted successfully"
        };
    } catch (error) {
        console.error("Delete coupon error:", error);
        return {
            success: false,
            message: "Failed to delete coupon"
        };
    }
};

// --------------------------------------------
// 6. TOGGLE COUPON STATUS (Active/Inactive)
// --------------------------------------------
const toggleCouponStatus = async (couponId) => {
    try {
        const coupon = await Coupon.findById(couponId);
        
        if (!coupon) {
            return {
                success: false,
                message: "Coupon not found"
            };
        }
        
        // Toggle: true becomes false, false becomes true
        coupon.isActive = !coupon.isActive;
        await coupon.save();
        
        return {
            success: true,
            message: `Coupon ${coupon.isActive ? 'activated' : 'deactivated'} successfully`,
            coupon: coupon
        };
    } catch (error) {
        console.error("Toggle coupon status error:", error);
        return {
            success: false,
            message: "Failed to toggle coupon status"
        };
    }
};

// Export all functions
module.exports = {
    getAllCoupons,
    getCouponById,
    createCoupon,
    updateCoupon,
    deleteCoupon,
    toggleCouponStatus
};
