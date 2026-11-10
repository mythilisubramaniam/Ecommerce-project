const express = require('express');
const router = express.Router();
const referralController = require('../../controllers/customer/referral.controller');
const { isAuthenticated } = require('../../middlewares/auth');

// View referral page
router.get('/', isAuthenticated, referralController.getReferralPage);

// Get referral stats (AJAX)
router.get('/stats', isAuthenticated, referralController.getReferralStats);

// Validate referral code (AJAX)
router.post('/validate', referralController.validateReferralCode);

module.exports = router;
