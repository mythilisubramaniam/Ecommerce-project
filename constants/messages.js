/**
 * Application Messages Constants
 * Centralized message strings for consistency
 */

const MESSAGES = {
    // Success messages
    SUCCESS: "Operation completed successfully",
    ORDER_PLACED: "Order placed successfully",
    ORDER_CANCELLED: "Order cancelled successfully",
    PRODUCT_CANCELLED: "Product cancelled successfully",
    PAYMENT_VERIFIED: "Payment verified successfully",
    ITEM_ADDED_TO_CART: "Item added to cart",
    ITEM_REMOVED_FROM_CART: "Item removed from cart",
    CART_CLEARED: "Cart cleared successfully",
    WISHLIST_UPDATED: "Wishlist updated successfully",
    ADDRESS_SAVED: "Address saved successfully",
    PROFILE_UPDATED: "Profile updated successfully",
    RETURN_REQUESTED: "Return request submitted successfully",
    
    // Error messages - General
    INTERNAL_ERROR: "Internal server error",
    SOMETHING_WENT_WRONG: "Something went wrong",
    INVALID_REQUEST: "Invalid request",
    MISSING_REQUIRED_FIELDS: "Missing required fields",
    UNAUTHORIZED_ACCESS: "Unauthorized access",
    FORBIDDEN_ACCESS: "Access forbidden",
    
    // Error messages - Order
    ORDER_NOT_FOUND: "Order not found",
    CANNOT_CANCEL_ORDER: "Cannot cancel this order",
    CANNOT_CANCEL_DELIVERED_ORDER: "Cannot cancel a delivered order. Please request a return instead.",
    ORDER_ALREADY_CANCELLED: "This order has already been cancelled",
    PRODUCT_NOT_FOUND_IN_ORDER: "Product not found in order",
    PRODUCT_ALREADY_CANCELLED: "This product has already been cancelled",
    PRODUCT_ALREADY_DELIVERED: "Cannot cancel a delivered product. Please request a return instead.",
    INVALID_ORDER_STATUS: "Invalid order status",
    ONLY_DELIVERED_CAN_RETURN: "Only delivered products can be returned",
    RETURN_ALREADY_REQUESTED: "Return already requested for this product",
    
    // Error messages - Product
    PRODUCT_NOT_FOUND: "Product not found",
    PRODUCT_UNAVAILABLE: "Product is not available",
    VARIANT_UNAVAILABLE: "Selected variant is not available",
    OUT_OF_STOCK: "Product is out of stock",
    INSUFFICIENT_STOCK: "Insufficient stock available",
    STOCK_LIMIT_EXCEEDED: "Stock limit exceeded",
    MAX_QUANTITY_LIMIT: "Maximum quantity limit reached",
    MIN_IMAGES_REQUIRED: "Minimum 3 images required",
    INVALID_PRODUCT_DATA: "Invalid product data",
    
    // Error messages - Cart
    CART_NOT_FOUND: "Cart not found",
    CART_EMPTY: "Your cart is empty",
    ITEM_NOT_FOUND: "Item not found in cart",
    INVALID_QUANTITY: "Invalid quantity",
    
    // Error messages - User/Auth
    USER_NOT_FOUND: "User not found",
    USER_NOT_AUTHENTICATED: "User not authenticated",
    INVALID_CREDENTIALS: "Invalid credentials",
    EMAIL_ALREADY_EXISTS: "Email already exists",
    PHONE_ALREADY_EXISTS: "Phone number already exists",
    
    // Error messages - Address
    ADDRESS_NOT_FOUND: "Address not found",
    INVALID_ADDRESS: "Invalid address details",
    ADDRESS_REQUIRED: "Shipping address is required",
    
    // Error messages - Payment
    PAYMENT_FAILED: "Payment failed",
    PAYMENT_CANCELLED: "Payment cancelled",
    INVALID_PAYMENT_METHOD: "Invalid payment method",
    RAZORPAY_NOT_INITIALIZED: "Razorpay is not initialized",
    PAYMENT_VERIFICATION_FAILED: "Payment verification failed",
    INSUFFICIENT_WALLET_BALANCE: "Insufficient wallet balance",
    
    // Error messages - Coupon
    COUPON_NOT_FOUND: "Coupon not found",
    COUPON_EXPIRED: "Coupon has expired",
    COUPON_ALREADY_USED: "Coupon already used",
    COUPON_NOT_APPLICABLE: "Coupon not applicable",
    MIN_ORDER_VALUE_NOT_MET: "Minimum order value not met",
    
    // Error messages - Validation
    INVALID_EMAIL: "Invalid email address",
    INVALID_PHONE: "Invalid phone number",
    INVALID_PINCODE: "Invalid pincode",
    INVALID_OBJECT_ID: "Invalid ID format",
    PASSWORD_TOO_SHORT: "Password must be at least 6 characters",
    PASSWORDS_DO_NOT_MATCH: "Passwords do not match",
    
    // Error messages - File Upload
    FILE_TOO_LARGE: "File size too large",
    INVALID_FILE_TYPE: "Invalid file type",
    FILE_UPLOAD_FAILED: "File upload failed",
    
    // Info messages
    PROCEED_TO_PAYMENT: "Proceed to payment",
    REFUND_TO_WALLET: "Refund will be credited to your wallet",
    STOCK_RESTORED: "Stock has been restored",
    ORDER_CANCELLATION_REASON_REQUIRED: "Cancellation reason is required"
};

// Helper to format message with variables
MESSAGES.format = (message, ...args) => {
    return message.replace(/{(\d+)}/g, (match, index) => {
        return typeof args[index] !== 'undefined' ? args[index] : match;
    });
};

// Example: MESSAGES.format("Only {0} items available", 5)
// Result: "Only 5 items available"

module.exports = MESSAGES;
