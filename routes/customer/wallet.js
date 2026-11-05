// ============================================
// WALLET ROUTES - Customer wallet management
// ============================================

const express = require('express');
const router = express.Router();
const walletController = require('../../controllers/customer/wallet.controller');
const { isLogin } = require('../../middlewares/auth');

// All routes require login
router.use(isLogin);

// GET /wallet - Show wallet page
router.get('/', walletController.getWalletPage);

// GET /wallet/balance - Get wallet balance (API)
router.get('/balance', walletController.getWalletBalance);

// POST /wallet/create-order - Create Razorpay order to add money
router.post('/create-order', walletController.createWalletOrder);

// POST /wallet/verify-payment - Verify payment and add money to wallet
router.post('/verify-payment', walletController.verifyWalletPayment);

module.exports = router;
