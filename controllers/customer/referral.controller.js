const referralService = require('../../services/customer/referralService');

/**
 * GET /referral - View referral page
 */
const getReferralPage = async (req, res) => {
    try {
        if (!req.session.user) {
            return res.redirect('/login');
        }

        const userId = req.session.user._id || req.session.user;
        
        // Get referral stats
        const statsResult = await referralService.getReferralStats(userId);
        
        // Get referred users
        const referralsResult = await referralService.getReferredUsers(userId);

        res.render('user/referral', {
            user: req.session.user,
            stats: statsResult.stats,
            referrals: referralsResult.referrals,
            baseUrl: `${req.protocol}://${req.get('host')}`
        });
    } catch (error) {
        console.error('Get referral page error:', error);
        res.status(500).render('user/500', {
            message: 'Failed to load referral page'
        });
    }
};

/**
 * GET /api/referral/stats - Get referral statistics (AJAX)
 */
const getReferralStats = async (req, res) => {
    try {
        if (!req.session.user) {
            return res.status(401).json({
                success: false,
                message: 'Unauthorized'
            });
        }

        const userId = req.session.user._id || req.session.user;
        const result = await referralService.getReferralStats(userId);

        res.json(result);
    } catch (error) {
        console.error('Get referral stats error:', error);
        res.status(500).json({
            success: false,
            message: 'Failed to get referral stats'
        });
    }
};

/**
 * POST /api/referral/validate - Validate referral code (AJAX)
 */
const validateReferralCode = async (req, res) => {
    try {
        const { referralCode } = req.body;

        const result = await referralService.validateReferralCode(referralCode);

        res.json(result);
    } catch (error) {
        console.error('Validate referral code error:', error);
        res.status(500).json({
            valid: false,
            message: 'Error validating referral code'
        });
    }
};

module.exports = {
    getReferralPage,
    getReferralStats,
    validateReferralCode
};
