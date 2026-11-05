const Coupon = require("../../models/couponModel");
const Cart = require("../../models/cartModel");
const Offer = require("../../models/offerModel");
const { calculateBestOffer } = require("../../utils/offerCalculator");

// Apply Coupon Service
const applyCoupon = async (userId, couponCode) => {
  // 1. Find coupon
  const coupon = await Coupon.findOne({
    code: couponCode.toUpperCase()
  });
  if (!coupon) {
    throw new Error("Invalid coupon code");
  }

  // 2. Check coupon validity
  const now = new Date();
  if (now < coupon.validFrom || now > coupon.validTo) {
    throw new Error("Coupon expired or not yet valid");
  }

  // 3. Check usage limit
  if (coupon.usedBy && coupon.usedBy.length > 0) {
    const usedData = coupon.usedBy.find(
      u => u.userId &&
      u.userId.toString() === userId.toString()
    );
    if (
      usedData &&
      usedData.count >= coupon.usageLimitPerUser
    ) {
      throw new Error(
        "You have already used this coupon maximum times"
      );
    }
  }

  // 4. Get cart with items
  const cart = await Cart.findOne({
    userId: userId
  });

  console.log(`[COUPON DEBUG] User ID: ${userId}, Cart Found: ${cart ? 'Yes' : 'No'}, Items: ${cart?.items?.length || 0}`);

  if (!cart || !cart.items || cart.items.length === 0) {
    throw new Error("Cart is empty");
  }

  // 5. Calculate cart total from stored prices (already includes offers)
  let cartTotal = 0;
  cart.items.forEach((item, index) => {
    const itemTotal = item.price * item.quantity;
    console.log(`[COUPON DEBUG] Item ${index + 1}: Price: ₹${item.price}, Qty: ${item.quantity}, Total: ₹${itemTotal}`);
    cartTotal += itemTotal;
  });

  console.log(`[COUPON DEBUG] Final Cart Total: ₹${cartTotal}`);

  // 6. Check minimum purchase
  if (cartTotal < (coupon.minimumPurchase || 0)) {
    throw new Error(
      `Minimum purchase of ₹${coupon.minimumPurchase} required`
    );
  }

  // 7. Calculate discount
  let discount = 0;
  if (coupon.discountType === "PERCENTAGE") {
    discount = Math.round(
      (cartTotal * coupon.discountValue) / 100
    );
    // Maximum discount validation
    if (
      coupon.maxDiscount &&
      coupon.maxDiscount > 0 &&
      discount > coupon.maxDiscount
    ) {
      discount = coupon.maxDiscount;
    }
  } else {
    // Fixed amount coupon validation
    const minPurchase = coupon.minimumPurchase || 0;
    if (minPurchase <= coupon.discountValue) {
      throw new Error(
        `This coupon violates business rules: minimum purchase (₹${minPurchase}) must be greater than discount (₹${coupon.discountValue}). Please contact support.`
      );
    }
    discount = Math.min(
      coupon.discountValue,
      cartTotal
    );
  }

  // 8. Calculate shipping and grand total
  const shipping = cartTotal > 1000 ? 0 : 50;
  const grandTotal = Math.round(
    cartTotal + shipping - discount
  );

  console.log(`[COUPON DEBUG] Returning: discount=${discount}, cartTotal=${cartTotal}, shipping=${shipping}, grandTotal=${grandTotal}`);

  // 9. Return calculated coupon details
  return {
    couponId: coupon._id,
    code: coupon.code,
    discount: Math.round(discount),
    cartTotal,
    shipping,
    grandTotal
  };
};

// Remove Coupon Service
const removeCoupon = () => {
  // No database operation is required.
  // Session deletion is handled by controller.
  return {
    message: "Coupon removed successfully"
  };
};

// Get Available Coupons for User
const getAvailableCoupons = async (userId) => {
  try {
    const now = new Date();
    
    // Find all active and valid coupons
    const allCoupons = await Coupon.find({
      validFrom: { $lte: now },
      validTo: { $gte: now }
    }).lean();

    // Filter coupons based on user usage
    const availableCoupons = allCoupons.filter(coupon => {
      if (!coupon.usedBy || coupon.usedBy.length === 0) {
        return true; // Coupon not used by anyone
      }

      const usedData = coupon.usedBy.find(
        u => u.userId && u.userId.toString() === userId.toString()
      );

      if (!usedData) {
        return true; // User hasn't used this coupon
      }

      // Check if user can still use this coupon
      return usedData.count < coupon.usageLimitPerUser;
    });

    return availableCoupons;
  } catch (error) {
    console.error("Get Available Coupons Error:", error);
    return [];
  }
};

module.exports = {
  applyCoupon,
  removeCoupon,
  getAvailableCoupons
};
