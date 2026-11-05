// ============================================
// WALLET CONTROLLER - Handle wallet requests
// ============================================

const walletService = require("../../services/customer/walletService");

// --------------------------------------------
// 1. SHOW WALLET PAGE
// GET /wallet
// --------------------------------------------
const getWalletPage = async (req, res) => {
    try {
        const userId = req.session.userId;
        const page = parseInt(req.query.page) || 1;
        
        const result = await walletService.getWalletPageData(userId, page);
        
        if (!result.success) {
            return res.redirect('/user/login');
        }
        
        // Render wallet page with all data
        res.render("user/wallet", {
            ...result.data,
            success: req.query.success || null,
            error: req.query.error || null
        });
    } catch (error) {
        console.error("Get wallet page error:", error);
        res.status(500).send("Error loading wallet");
    }
};

// --------------------------------------------
// 2. GET WALLET BALANCE (API)
// GET /wallet/balance
// --------------------------------------------
const getWalletBalance = async (req, res) => {
    try {
        const userId = req.session.userId;
        
        const result = await walletService.getWalletBalance(userId);
        
        res.json(result);
    } catch (error) {
        console.error("Get wallet balance error:", error);
        res.json({
            success: false,
            message: "Failed to get balance"
        });
    }
};

// --------------------------------------------
// 3. CREATE WALLET ORDER (RAZORPAY)
// POST /wallet/create-order
// --------------------------------------------
const createWalletOrder = async (req, res) => {
    try {
        const { amount } = req.body;
        const userId = req.session.userId;
        
        const result = await walletService.createWalletOrder(userId, amount);
        
        res.json(result);
    } catch (error) {
        console.error("Create wallet order error:", error);
        res.json({
            success: false,
            message: "Failed to create order"
        });
    }
};

// --------------------------------------------
// 4. VERIFY WALLET PAYMENT
// POST /wallet/verify-payment
// --------------------------------------------
const verifyWalletPayment = async (req, res) => {
    try {
        const userId = req.session.userId;
        const paymentDetails = req.body;
        
        const result = await walletService.verifyAndAddMoney(userId, paymentDetails);
        
        res.json(result);
    } catch (error) {
        console.error("Verify wallet payment error:", error);
        res.json({
            success: false,
            message: "Payment verification failed"
        });
    }
};

// Export all functions
module.exports = {
    getWalletPage,
    getWalletBalance,
    createWalletOrder,
    verifyWalletPayment
};

