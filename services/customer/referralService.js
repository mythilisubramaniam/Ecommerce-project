const User = require('../../models/userModel');
const WalletTransaction = require('../../models/walletModel');
const crypto = require('crypto');

// Referral reward configuration
const REFERRAL_CONFIG = {
    REFERRER_REWARD: 100,  // Amount referrer gets when referee makes first purchase
    REFEREE_REWARD: 50,     // Amount referee gets on signup
    MIN_ORDER_VALUE: 500    // Minimum order value to qualify for referral reward
};

/**
 * Generate a unique referral code for a user
 */
const generateReferralCode = async (userId, firstName) => {
    try {
        // Create base code from first name
        const baseCode = firstName.toUpperCase().substring(0, 4);
        
        // Add random characters
        const randomPart = crypto.randomBytes(3).toString('hex').toUpperCase().substring(0, 4);
        
        let referralCode = `${baseCode}${randomPart}`;
        
        // Check if code exists, regenerate if needed
        let codeExists = await User.findOne({ referralCode });
        let attempts = 0;
        
        while (codeExists && attempts < 10) {
            const newRandom = crypto.randomBytes(3).toString('hex').toUpperCase().substring(0, 4);
            referralCode = `${baseCode}${newRandom}`;
            codeExists = await User.findOne({ referralCode });
            attempts++;
        }
        
        if (codeExists) {
            // Fallback: use userId-based code
            referralCode = `USER${userId.toString().substring(0, 8).toUpperCase()}`;
        }
        
        return referralCode;
    } catch (error) {
        console.error('Generate referral code error:', error);
        throw error;
    }
};

/**
 * Create referral code for existing users who don't have one
 */
const ensureReferralCode = async (userId) => {
    try {
        const user = await User.findById(userId);
        
        if (!user) {
            throw new Error('User not found');
        }
        
        if (!user.referralCode) {
            const referralCode = await generateReferralCode(userId, user.firstName);
            user.referralCode = referralCode;
            await user.save();
            return referralCode;
        }
        
        return user.referralCode;
    } catch (error) {
        console.error('Ensure referral code error:', error);
        throw error;
    }
};

/**
 * Validate and apply referral code during signup
 */
const applyReferralCode = async (referralCode, newUserId) => {
    try {
        if (!referralCode) {
            return { success: false, message: 'No referral code provided' };
        }
        
        // Find referrer
        const referrer = await User.findOne({ referralCode: referralCode.toUpperCase() });
        
        if (!referrer) {
            return { success: false, message: 'Invalid referral code' };
        }
        
        // Check if user is trying to refer themselves
        if (referrer._id.toString() === newUserId.toString()) {
            return { success: false, message: 'Cannot use your own referral code' };
        }
        
        // Update new user
        const newUser = await User.findById(newUserId);
        
        if (!newUser) {
            return { success: false, message: 'User not found' };
        }
        
        if (newUser.referredBy) {
            return { success: false, message: 'Referral code already applied' };
        }
        
        newUser.referredBy = referralCode.toUpperCase();
        
        // Add signup bonus to new user's wallet
        newUser.wallet = (newUser.wallet || 0) + REFERRAL_CONFIG.REFEREE_REWARD;
        
        await newUser.save();
        
        // Create wallet transaction for referee
        await WalletTransaction.create({
            user_id: newUserId,
            amount: REFERRAL_CONFIG.REFEREE_REWARD,
            type: 'credit',
            description: `Welcome bonus for joining via referral code ${referralCode}`,
            balance_after: newUser.wallet
        });
        
        return {
            success: true,
            message: `₹${REFERRAL_CONFIG.REFEREE_REWARD} added to your wallet`,
            referrerName: referrer.firstName,
            bonusAmount: REFERRAL_CONFIG.REFEREE_REWARD
        };
    } catch (error) {
        console.error('Apply referral code error:', error);
        return { success: false, message: error.message };
    }
};

/**
 * Process referral reward when referee makes first purchase
 */
const processReferralReward = async (userId, orderTotal) => {
    try {
        const user = await User.findById(userId);
        
        if (!user) {
            console.log('User not found for referral reward');
            return { success: false, message: 'User not found' };
        }
        
        // Check if user was referred and hasn't been rewarded yet
        if (!user.referredBy || user.isReferralRewarded) {
            return { success: false, message: 'No pending referral reward' };
        }
        
        // Check if order meets minimum value
        if (orderTotal < REFERRAL_CONFIG.MIN_ORDER_VALUE) {
            return { 
                success: false, 
                message: `Order must be at least ₹${REFERRAL_CONFIG.MIN_ORDER_VALUE} to earn referral reward` 
            };
        }
        
        // Find referrer
        const referrer = await User.findOne({ referralCode: user.referredBy });
        
        if (!referrer) {
            console.error('Referrer not found:', user.referredBy);
            return { success: false, message: 'Referrer not found' };
        }
        
        // Mark user as rewarded
        user.isReferralRewarded = true;
        await user.save();
        
        // Add reward to referrer's wallet
        referrer.wallet = (referrer.wallet || 0) + REFERRAL_CONFIG.REFERRER_REWARD;
        referrer.referralEarnings = (referrer.referralEarnings || 0) + REFERRAL_CONFIG.REFERRER_REWARD;
        await referrer.save();
        
        // Create wallet transaction for referrer
        await WalletTransaction.create({
            user_id: referrer._id,
            amount: REFERRAL_CONFIG.REFERRER_REWARD,
            type: 'credit',
            description: `Referral bonus for ${user.firstName}'s first order`,
            balance_after: referrer.wallet
        });
        
        console.log(`Referral reward processed: ${user.firstName} -> ${referrer.firstName} (₹${REFERRAL_CONFIG.REFERRER_REWARD})`);
        
        return {
            success: true,
            message: 'Referral reward processed',
            referrerName: referrer.firstName,
            rewardAmount: REFERRAL_CONFIG.REFERRER_REWARD
        };
    } catch (error) {
        console.error('Process referral reward error:', error);
        return { success: false, message: error.message };
    }
};

/**
 * Get user's referral statistics
 */
const getReferralStats = async (userId) => {
    try {
        const user = await User.findById(userId);
        
        if (!user) {
            throw new Error('User not found');
        }
        
        // Ensure user has a referral code
        await ensureReferralCode(userId);
        
        // Get referred users count
        const referredUsers = await User.countDocuments({ 
            referredBy: user.referralCode 
        });
        
        // Get successful referrals (those who made purchases)
        const successfulReferrals = await User.countDocuments({ 
            referredBy: user.referralCode,
            isReferralRewarded: true
        });
        
        return {
            success: true,
            stats: {
                referralCode: user.referralCode,
                totalReferrals: referredUsers,
                successfulReferrals: successfulReferrals,
                totalEarnings: user.referralEarnings || 0,
                pendingReferrals: referredUsers - successfulReferrals,
                referrerReward: REFERRAL_CONFIG.REFERRER_REWARD,
                refereeReward: REFERRAL_CONFIG.REFEREE_REWARD,
                minOrderValue: REFERRAL_CONFIG.MIN_ORDER_VALUE
            }
        };
    } catch (error) {
        console.error('Get referral stats error:', error);
        throw error;
    }
};

/**
 * Get list of referred users
 */
const getReferredUsers = async (userId) => {
    try {
        const user = await User.findById(userId);
        
        if (!user || !user.referralCode) {
            return { success: true, referrals: [] };
        }
        
        const referrals = await User.find({ 
            referredBy: user.referralCode 
        }).select('firstName email createdAt isReferralRewarded').lean();
        
        return {
            success: true,
            referrals: referrals.map(ref => ({
                name: ref.firstName,
                email: ref.email,
                joinedAt: ref.createdAt,
                hasOrdered: ref.isReferralRewarded,
                status: ref.isReferralRewarded ? 'Rewarded' : 'Pending'
            }))
        };
    } catch (error) {
        console.error('Get referred users error:', error);
        throw error;
    }
};

/**
 * Validate referral code (for checking during signup)
 */
const validateReferralCode = async (referralCode) => {
    try {
        if (!referralCode) {
            return { valid: false, message: 'Referral code is required' };
        }
        
        const referrer = await User.findOne({ 
            referralCode: referralCode.toUpperCase() 
        }).select('firstName referralCode');
        
        if (!referrer) {
            return { valid: false, message: 'Invalid referral code' };
        }
        
        return {
            valid: true,
            message: 'Valid referral code',
            referrerName: referrer.firstName,
            bonus: REFERRAL_CONFIG.REFEREE_REWARD
        };
    } catch (error) {
        console.error('Validate referral code error:', error);
        return { valid: false, message: 'Error validating referral code' };
    }
};

module.exports = {
    generateReferralCode,
    ensureReferralCode,
    applyReferralCode,
    processReferralReward,
    getReferralStats,
    getReferredUsers,
    validateReferralCode,
    REFERRAL_CONFIG
};
