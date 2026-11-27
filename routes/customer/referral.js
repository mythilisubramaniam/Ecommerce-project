const express = require('express');
const router = express.Router();
const referralController = require('../../controllers/customer/referral.controller');
const { isLogin } = require('../../middlewares/auth');

// View referral page
router.get('/', isLogin, referralController.getReferralPage);

// Get referral stats (AJAX)
router.get('/stats', isLogin, referralController.getReferralStats);

// Validate referral code (AJAX)
router.post('/validate', referralController.validateReferralCode);

module.exports = router;
