// ============================================
// WALLET ROUTES - Customer wallet management
// ============================================

const express = require('express');
const router = express.Router();
const walletController = require('../../controllers/customer/wallet.controller');
const { isLogin } = require('../../middlewares/auth');


router.use(isLogin);


router.get('/', walletController.getWalletPage);


router.get('/balance', walletController.getWalletBalance);

//  Create Razorpay order to add money
router.post('/create-order', walletController.createWalletOrder);

// Verify payment and add money to wallet
router.post('/verify-payment', walletController.verifyWalletPayment);

module.exports = router;
