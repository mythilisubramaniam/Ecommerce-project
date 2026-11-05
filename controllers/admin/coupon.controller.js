// ============================================
// COUPON CONTROLLER - Handle web requests
// ============================================

const couponService = require("../../services/admin/couponService");

// --------------------------------------------
// 1. SHOW COUPON LIST PAGE
// GET /admin/coupons
// --------------------------------------------
const getCouponsPage = async (req, res) => {
    try {
        // Get all coupons from service
        const result = await couponService.getAllCoupons();
        
        // Render the list page with coupons data
        res.render("admin/couponList", {
            coupons: result.coupons || [],
            name: req.session.admin || "Admin", // Admin name for navbar
            success: req.query.success || null,
            error: req.query.error || null
        });
    } catch (error) {
        console.error("Get coupons page error:", error);
        res.status(500).render("admin/500");
    }
};

// --------------------------------------------
// 2. SHOW CREATE COUPON FORM
// GET /admin/coupons/add
// --------------------------------------------
const getAddCouponPage = (req, res) => {
    try {
        // Render empty form (no coupon data)
        res.render("admin/couponForm", {
            coupon: null, // null = create new
            name: req.session.admin || "Admin",
            success: req.query.success || null,
            error: req.query.error || null
        });
    } catch (error) {
        console.error("Get add coupon page error:", error);
        res.status(500).render("admin/500");
    }
};

// --------------------------------------------
// 3. SHOW EDIT COUPON FORM
// GET /admin/coupons/edit/:id
// --------------------------------------------
const getEditCouponPage = async (req, res) => {
    try {
        const couponId = req.params.id;
        
        // Get coupon data from service
        const result = await couponService.getCouponById(couponId);
        
        if (!result.success) {
            return res.redirect("/admin/coupons");
        }
        
        // Render form with coupon data
        res.render("admin/couponForm", {
            coupon: result.coupon, // existing coupon = edit mode
            name: req.session.admin || "Admin",
            success: req.query.success || null,
            error: req.query.error || null
        });
    } catch (error) {
        console.error("Get edit coupon page error:", error);
        res.status(500).render("admin/500");
    }
};

// --------------------------------------------
// 4. CREATE NEW COUPON (Form submission)
// POST /admin/coupons/add
// --------------------------------------------
const createCoupon = async (req, res) => {
    try {
        // Get form data from request body
        const data = req.body;
        
        // Call service to create coupon
        const result = await couponService.createCoupon(data);
        
        // Send JSON response
        res.json({
            success: result.success,
            message: result.message
        });
    } catch (error) {
        console.error("Create coupon error:", error);
        res.json({
            success: false,
            message: "Failed to create coupon"
        });
    }
};

// --------------------------------------------
// 5. UPDATE EXISTING COUPON (Form submission)
// POST /admin/coupons/edit/:id
// --------------------------------------------
const updateCoupon = async (req, res) => {
    try {
        const couponId = req.params.id;
        const data = req.body;
        
        // Call service to update coupon
        const result = await couponService.updateCoupon(couponId, data);
        
        // Send JSON response
        res.json({
            success: result.success,
            message: result.message
        });
    } catch (error) {
        console.error("Update coupon error:", error);
        res.json({
            success: false,
            message: "Failed to update coupon"
        });
    }
};

// --------------------------------------------
// 6. DELETE COUPON
// DELETE /admin/coupons/:id
// --------------------------------------------
const deleteCoupon = async (req, res) => {
    try {
        const couponId = req.params.id;
        
        // Call service to delete coupon
        const result = await couponService.deleteCoupon(couponId);
        
        // Send JSON response
        res.json({
            success: result.success,
            message: result.message
        });
    } catch (error) {
        console.error("Delete coupon error:", error);
        res.json({
            success: false,
            message: "Failed to delete coupon"
        });
    }
};

// --------------------------------------------
// 7. TOGGLE COUPON STATUS (Active/Inactive)
// PATCH /admin/coupons/:id/toggle
// --------------------------------------------
const toggleCouponStatus = async (req, res) => {
    try {
        const couponId = req.params.id;
        
        // Call service to toggle status
        const result = await couponService.toggleCouponStatus(couponId);
        
        // Send JSON response
        res.json({
            success: result.success,
            message: result.message,
            isActive: result.coupon ? result.coupon.isActive : null
        });
    } catch (error) {
        console.error("Toggle coupon status error:", error);
        res.json({
            success: false,
            message: "Failed to toggle coupon status"
        });
    }
};

// Export all functions
module.exports = {
    getCouponsPage,
    getAddCouponPage,
    getEditCouponPage,
    createCoupon,
    updateCoupon,
    deleteCoupon,
    toggleCouponStatus
};
