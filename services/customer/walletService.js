// ============================================
// WALLET SERVICE - Business logic for wallet
// ============================================

const userModel = require("../../models/userModel");
const WalletTransaction = require("../../models/walletModel");
const Cart = require("../../models/cartModel");
const Wishlist = require("../../models/wishlistModel");
const crypto = require("crypto");

// --------------------------------------------
// 1. GET WALLET PAGE DATA
// --------------------------------------------
const getWalletPageData = async (userId, page = 1) => {
    try {
        const limit = 10;
        const skip = (page - 1) * limit;

        // Get user with wallet balance
        const user = await userModel.findById(userId)
            .select('firstName lastName email wallet');

        if (!user) {
            return {
                success: false,
                message: "User not found"
            };
        }

        // Get total transaction count
        const totalResults = await WalletTransaction.countDocuments({ user_id: userId });
        const totalPages = Math.ceil(totalResults / limit);

        // Get wallet transactions with pagination
        const transactions = await WalletTransaction.find({ user_id: userId })
            .sort({ createdAt: -1 }) // Newest first
            .skip(skip)
            .limit(limit);

        // Get cart and wishlist counts
        const cart = await Cart.findOne({ userId: userId });
        const cartCount = (cart && cart.items) ? cart.items.length : 0;

        const wishlist = await Wishlist.findOne({ userId: userId });
        const wishlistCount = (wishlist && wishlist.products) ? wishlist.products.length : 0;

        return {
            success: true,
            data: {
                user: user,
                transactions: transactions,
                name: user.firstName,
                cartCount: cartCount,
                wishlistCount: wishlistCount,
                currentPage: page,
                totalPages: totalPages,
                totalResults: totalResults
            }
        };
    } catch (error) {
        console.error("Get wallet page data error:", error);
        return {
            success: false,
            message: "Failed to load wallet data"
        };
    }
};

// --------------------------------------------
// 2. GET WALLET BALANCE
// --------------------------------------------
const getWalletBalance = async (userId) => {
    try {
        const user = await userModel.findById(userId).select('wallet');

        if (!user) {
            return {
                success: false,
                message: "User not found"
            };
        }

        return {
            success: true,
            balance: user.wallet || 0
        };
    } catch (error) {
        console.error("Get wallet balance error:", error);
        return {
            success: false,
            message: "Failed to get balance"
        };
    }
};

// --------------------------------------------
// 3. CREATE RAZORPAY ORDER FOR WALLET
// --------------------------------------------
const createWalletOrder = async (userId, amount) => {
    try {
        // Validate amount
        if (!amount || amount < 100 || amount > 50000) {
            return {
                success: false,
                message: "Amount must be between ₹100 and ₹50,000"
            };
        }

        // Check if Razorpay is configured
        const razorpayInstance = require("../../config/razorpay");
        if (!razorpayInstance) {
            return {
                success: false,
                message: "Payment gateway not configured"
            };
        }

        // Create Razorpay order
        const amountInPaise = Math.round(amount * 100);
        const options = {
            amount: amountInPaise,
            currency: "INR",
            receipt: `wallet_${userId}_${Date.now()}`
        };

        const razorpayOrder = await razorpayInstance.orders.create(options);

        return {
            success: true,
            key: process.env.RAZORPAY_KEY_ID,
            orderId: razorpayOrder.id,
            amount: razorpayOrder.amount,
            currency: razorpayOrder.currency
        };
    } catch (error) {
        console.error("Create wallet order error:", error);
        return {
            success: false,
            message: "Failed to create order"
        };
    }
};

// --------------------------------------------
// 4. VERIFY PAYMENT AND ADD MONEY TO WALLET
// --------------------------------------------
const verifyAndAddMoney = async (userId, paymentDetails) => {
    try {
        const { razorpay_order_id, razorpay_payment_id, razorpay_signature, amount } = paymentDetails;

        // Validate payment details
        if (!razorpay_order_id || !razorpay_payment_id || !razorpay_signature || !amount) {
            return {
                success: false,
                message: "Invalid payment details"
            };
        }

        // Verify signature
        const generatedSignature = crypto
            .createHmac("sha256", process.env.RAZORPAY_KEY_SECRET)
            .update(razorpay_order_id + "|" + razorpay_payment_id)
            .digest("hex");

        if (generatedSignature !== razorpay_signature) {
            return {
                success: false,
                message: "Payment verification failed"
            };
        }

        // Find user
        const user = await userModel.findById(userId);
        if (!user) {
            return {
                success: false,
                message: "User not found"
            };
        }

        // Convert paise to rupees
        const amountToAdd = parseFloat(amount) / 100;

        // Add money to wallet
        user.wallet = (user.wallet || 0) + amountToAdd;
        await user.save();

        // Create wallet transaction record
        await WalletTransaction.create({
            user_id: userId,
            amount: amountToAdd,
            type: "credit",
            description: `Money added to wallet via Razorpay`,
            transaction_id: razorpay_payment_id
        });

        return {
            success: true,
            message: "Money added successfully",
            newBalance: user.wallet
        };
    } catch (error) {
        console.error("Verify and add money error:", error);
        return {
            success: false,
            message: "Payment verification failed"
        };
    }
};

// Export all functions
module.exports = {
    getWalletPageData,
    getWalletBalance,
    createWalletOrder,
    verifyAndAddMoney
};
