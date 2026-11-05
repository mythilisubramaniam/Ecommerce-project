const couponService = require("../../services/customer/coupon.service");

// Apply Coupon Controller
const applyCoupon = async (req, res) => {
  try {
    // 1. Get user ID from session
    const userId = req.session.userId;
    // 2. Get coupon code from request body
    const { couponCode } = req.body;

    console.log(`[COUPON CONTROLLER] User ID from session: ${userId}, Coupon: ${couponCode}`);

    // 3. Check user login
    if (!userId) {
      return res.json({
        success: false,
        message: "Login required"
      });
    }

    // 4. Validate coupon code
    if (!couponCode || !couponCode.trim()) {
      return res.json({
        success: false,
        message: "Please enter coupon code"
      });
    }

    // 5. Call service
    const result = await couponService.applyCoupon(
      userId,
      couponCode.trim()
    );

    console.log(`[COUPON CONTROLLER] Service result:`, result);

    // 6. Store coupon details in session
    req.session.appliedCoupon = {
      couponId: result.couponId,
      code: result.code,
      discount: result.discount
    };

    // 7. Send success response
    return res.json({
      success: true,
      discount: result.discount,
      grandTotal: result.grandTotal,
      message: "Coupon applied successfully!"
    });
  } catch (error) {
    console.error("Coupon Apply Error:", error);
    return res.json({
      success: false,
      message: error.message ||
        "Unable to apply coupon at the moment. Please try again later."
    });
  }
};

// Remove Coupon Controller
const removeCoupon = async (req, res) => {
  try {
    // 1. Check user login
    const userId = req.session.userId;
    if (!userId) {
      return res.json({
        success: false,
        message: "Login required"
      });
    }

    // 2. Call service
    const result = couponService.removeCoupon();

    // 3. Remove coupon from session
    delete req.session.appliedCoupon;

    // 4. Send response
    return res.json({
      success: true,
      message: result.message
    });
  } catch (error) {
    console.error("Remove Coupon Error:", error);
    return res.json({
      success: false,
      message: "Unable to remove coupon at the moment. Please try again later."
    });
  }
};

module.exports = {
  applyCoupon,
  removeCoupon
};
