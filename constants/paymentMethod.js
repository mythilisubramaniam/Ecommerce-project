/**
 * Payment Method Constants
 * Use these constants instead of hardcoded strings
 */

const PAYMENT_METHOD = {
    COD: "COD",
    CASH_ON_DELIVERY: "COD",
    RAZORPAY: "RAZORPAY",
    RAZOR_PAY: "RAZORPAY", // Alias for consistency
    ONLINE: "RAZORPAY", // Alias for online payments
    WALLET: "WALLET"
};

// Validation helper
PAYMENT_METHOD.isValid = (method) => {
    return Object.values(PAYMENT_METHOD).includes(method);
};

// Get display name
PAYMENT_METHOD.getDisplayName = (method) => {
    const displayNames = {
        COD: "Cash on Delivery",
        RAZORPAY: "Online Payment (Razorpay)",
        WALLET: "Wallet"
    };
    return displayNames[method] || method;
};

module.exports = PAYMENT_METHOD;
