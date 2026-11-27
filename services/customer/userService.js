const userModel = require("../../models/userModel");
const otpVerificationModel = require("../../models/otpVerificationModel");
const referralService = require("./referralService");
const Referral = require("../../models/referralModel");
require('dotenv').config();

const bcrypt = require("bcrypt");
const saltround = 10;
const nodemailer = require('nodemailer');

// ─── Email Transporter ────────────────────────────────────────────────────────
const transporter = nodemailer.createTransport({
    host: 'smtp.gmail.com',
    port: 587,
    secure: false,
    family: 4,
    auth: {
        user: process.env.EMAIL_USER,
        pass: process.env.EMAIL_PASS,
    },
    tls: { rejectUnauthorized: false },
});

// ─── Send OTP ─────────────────────────────────────────────────────────────────
async function sendOtpToVerifyEmail(email) {
    const otp = Math.floor(100000 + Math.random() * 900000).toString();
    const expiry = new Date(Date.now() + 10 * 60 * 1000);

    console.log(`[OTP] Saving OTP for ${email} | otp: ${otp}`);

    // 1. Save OTP to DB first
    let otpRecord = await otpVerificationModel.findOne({ email });
    if (otpRecord) {
        otpRecord.otp = otp;
        otpRecord.expiry = expiry;
        await otpRecord.save();
        console.log(`[OTP] Updated existing record`);
    } else {
        await otpVerificationModel.create({ email, otp, expiry });
        console.log(`[OTP] Created new record`);
    }

    // Verify save
    const saved = await otpVerificationModel.findOne({ email });
    console.log(`[OTP] DB check after save:`, saved ? `otp=${saved.otp}` : 'NOT FOUND');

    // 2. Send email
    await transporter.sendMail({
        from: `"NextStep" <${process.env.EMAIL_USER}>`,
        to: email,
        subject: 'Your OTP - NextStep',
        html: `
            <div style="font-family:Arial,sans-serif;max-width:400px;margin:auto;
                        padding:24px;border:1px solid #ddd;border-radius:8px;">
                <h2 style="margin-top:0;">NextStep — Verification Code</h2>
                <p>Your OTP is:</p>
                <h1 style="letter-spacing:10px;color:#212529;">${otp}</h1>
                <p>This code expires in <strong>10 minutes</strong>.</p>
                <p style="color:#999;font-size:12px;">
                    If you didn't request this, you can safely ignore this email.
                </p>
            </div>
        `
    });
}

// ─── Signup ───────────────────────────────────────────────────────────────────
const signup = async (req, res) => {
    try {
        const { firstName, lastName, email, phoneNumber, password, confirmPassword, referralCode } = req.body;

        const errors = [];
        if (!firstName || firstName.trim().length < 2)   errors.push('First name must be at least 2 characters');
        if (!lastName  || !lastName.trim())              errors.push('Last name is required');
        if (!email     || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) errors.push('Valid email is required');
        if (!phoneNumber || !/^[6-9]\d{9}$/.test(phoneNumber.trim())) errors.push('Valid 10-digit Indian mobile number required');
        if (!password  || password.length < 8)           errors.push('Password must be at least 8 characters');
        if (!/[A-Z]/.test(password))  errors.push('Password must contain an uppercase letter');
        if (!/[a-z]/.test(password))  errors.push('Password must contain a lowercase letter');
        if (!/[0-9]/.test(password))  errors.push('Password must contain a number');
        if (!/[^A-Za-z0-9]/.test(password)) errors.push('Password must contain a special character');
        if (password !== confirmPassword) errors.push('Passwords do not match');

        if (errors.length > 0) {
            return res.status(400).json({ success: false, message: errors.join('. ') });
        }

        const normalizedEmail = email.trim().toLowerCase();

        const existingUser = await userModel.findOne({ email: normalizedEmail });
        if (existingUser && existingUser.isVerified) {
            return res.status(400).json({ success: false, message: "Email already registered. Please sign in." });
        }

        const existingPhone = await userModel.findOne({ phoneNumber: phoneNumber.trim() });
        if (existingPhone && existingPhone.isVerified) {
            return res.status(400).json({ success: false, message: "Phone number already registered." });
        }

        const hashedPassword = await bcrypt.hash(password, saltround);

        let user = existingUser;
        if (user) {
            user.firstName   = firstName.trim();
            user.lastName    = lastName.trim();
            user.phoneNumber = phoneNumber.trim();
            user.password    = hashedPassword;
            await user.save();
        } else {
            // Generate unique referral code for new user
            const newReferralCode = await referralService.generateReferralCode(
                new Date().getTime().toString(), 
                firstName.trim()
            );
            
            user = await userModel.create({
                firstName:    firstName.trim(),
                lastName:     lastName.trim(),
                email:        normalizedEmail,
                phoneNumber:  phoneNumber.trim(),
                password:     hashedPassword,
                isVerified:   false,
                signupMethod: "email",
                referralCode: newReferralCode
            });

            // Apply referral code if provided (from form or session)
            const finalReferralCode = referralCode?.trim() || req.session.referralCode?.trim();
            console.log('🎁 Referral Code Check:', {
                fromForm: referralCode?.trim(),
                fromSession: req.session.referralCode?.trim(),
                final: finalReferralCode
            });
            
            if (finalReferralCode) {
                console.log('🎁 Applying referral code:', finalReferralCode);
                const referralResult = await referralService.applyReferralCode(
                    finalReferralCode, 
                    user._id
                );
                console.log('🎁 Referral result:', referralResult);
            } else {
                console.log('⚠️ No referral code provided');
            }
            
            // Clear referral code from session after processing
            delete req.session.referralCode;
        }

        await sendOtpToVerifyEmail(normalizedEmail);

        return res.json({
            success: true,
            message: "Account created! Please verify your email.",
            email: normalizedEmail,
            flow:  "sign-up",
        });

    } catch (error) {
        console.error('Signup error:', error);
        return res.status(500).json({ success: false, message: "Signup failed. Please try again." });
    }
};

// ─── Login ────────────────────────────────────────────────────────────────────
const login = async (req, res) => {
    try {
        const { email, password } = req.body;
        const normalizedEmail = email.trim().toLowerCase();

        const user = await userModel.findOne({ email: normalizedEmail });
        if (!user) {
            return res.json({ success: false, message: "No account found with this email." });
        }
        if (user.isBlocked) {
            return res.json({ success: false, message: "Your account has been suspended. Contact support." });
        }

        const isMatch = bcrypt.compareSync(password, user.password);
        if (!isMatch) {
            return res.json({ success: false, message: "Incorrect password." });
        }

        if (!user.isVerified) {
            await sendOtpToVerifyEmail(normalizedEmail);
            return res.json({
                success: false,
                requiresVerification: true,
                message: "Please verify your account first.",
                redirectUrl: '/user/verifyOtp',
                email: normalizedEmail,
                flow:  'login',
            });
        }

        // Admins must use /admin/login
        if (user.role === 'admin') {
            return res.json({ success: false, message: "Please use the admin login page." });
        }

        req.session.userId = user._id;
        req.session.role   = user.role;
        req.session.user   = true;

        return res.json({
            success: true,
            message: `Welcome back, ${user.firstName}!`,
            redirectUrl: '/user'
        });

    } catch (error) {
        console.error('Login error:', error);
        return res.json({ success: false, message: "Something went wrong. Please try again." });
    }
};

// ─── Send OTP (forgot password) ───────────────────────────────────────────────
const sendOtp = async (req, res) => {
    try {
        const email = (req.body.email || '').trim().toLowerCase();
        if (!email) {
            return res.status(400).json({ success: false, message: "Email is required." });
        }

        const user = await userModel.findOne({ email });
        if (!user) {
            return res.status(404).json({ success: false, message: "No account found with that email." });
        }
        if (user.isBlocked) {
            return res.status(403).json({ success: false, message: "Your account has been suspended." });
        }

        await sendOtpToVerifyEmail(email);

        return res.json({ success: true, email, flow: 'forgot-password' });

    } catch (error) {
        console.error('SendOtp error:', error);
        return res.status(500).json({ success: false, message: "Failed to send OTP. Try again." });
    }
};

// ─── Verify OTP ───────────────────────────────────────────────────────────────
const verifyOtp = async (req, res) => {
    try {
        const { email, otp, flow } = req.body;

        const otpRecord = await otpVerificationModel.findOne({ email });

        if (!otpRecord) {
            return res.json({ success: false, message: "OTP expired or not found. Request a new one." });
        }
        if (otpRecord.expiry < new Date()) {
            await otpRecord.deleteOne();
            return res.json({ success: false, message: "OTP expired. Click Resend OTP to get a new one." });
        }
        if (otpRecord.otp !== otp) {
            return res.json({ success: false, message: "Incorrect OTP. Try again." });
        }

        await otpRecord.deleteOne();

        if (flow === 'sign-up' || flow === 'login') {
            const user = await userModel.findOne({ email });
            if (!user) return res.json({ success: false, message: "Account not found." });

            user.isVerified = true;
            await user.save();

            // Referral reward on sign-up
            if (flow === 'sign-up' && user.referredBy && !user.isReferralRewarded) {
                const referrer = await userModel.findById(user.referredBy);
                if (referrer) {
                    referrer.wallet += 100;
                    await referrer.save();
                    user.isReferralRewarded = true;
                    await user.save();
                }
            }

            if (flow === 'login') {
                req.session.userId = user._id;
                req.session.role   = user.role;
                req.session.user   = true;
                return res.json({ success: true, redirectUrl: '/user' });
            }

            return res.json({ success: true, redirectUrl: '/user/login?message=Account verified! Please sign in.' });
        }

        if (flow === 'forgot-password') {
            return res.json({ success: true, redirectUrl: `/user/reset-password?email=${encodeURIComponent(email)}` });
        }

        return res.json({ success: false, message: "Unknown flow." });

    } catch (error) {
        console.error('VerifyOtp error:', error);
        return res.json({ success: false, message: "Something went wrong. Please try again." });
    }
};

// ─── Resend OTP ───────────────────────────────────────────────────────────────
const resendOtp = async (req, res) => {
    try {
        const { email } = req.body;
        if (!email) return res.status(400).json({ success: false, message: 'Email is required' });

        const user = await userModel.findOne({ email });
        if (!user) return res.status(404).json({ success: false, message: 'User not found' });

        await sendOtpToVerifyEmail(email);
        return res.json({ success: true, message: 'OTP sent successfully' });

    } catch (error) {
        console.error('ResendOtp error:', error);
        return res.status(500).json({ success: false, message: 'Failed to send OTP.' });
    }
};

// ─── Change / Reset Password ──────────────────────────────────────────────────
const changePassword = async (req, res) => {
    try {
        const { email, password, confirmPassword } = req.body;
        const navDefaults = { name: "", query: {}, cartCount: 0, wishlistCount: 0 };

        if (password !== confirmPassword) {
            return res.render('user/changePassword', { email, error: "Passwords don't match.", ...navDefaults });
        }

        const user = await userModel.findOne({ email });
        if (!user) {
            return res.render('user/changePassword', { email, error: "Account not found.", ...navDefaults });
        }

        const isSame = bcrypt.compareSync(password, user.password);
        if (isSame) {
            return res.render('user/changePassword', { email, error: "New password must differ from current password.", ...navDefaults });
        }

        user.password = await bcrypt.hash(password, saltround);
        await user.save();

        return res.redirect('/user/login');

    } catch (error) {
        console.error('ChangePassword error:', error);
        return res.render('user/changePassword', {
            email: req.body.email, error: "Something went wrong.",
            name: "", query: {}, cartCount: 0, wishlistCount: 0
        });
    }
};

// ─── Logout ───────────────────────────────────────────────────────────────────
const logout = (req, res) => {
    req.session.destroy((err) => {
        if (err) console.error('Logout error:', err);
        res.clearCookie('connect.sid');
        res.redirect('/user/login');
    });
};

module.exports = {
    signup,
    login,
    sendOtp,
    verifyOtp,
    resendOtp,
    changePassword,
    logout,
    sendEmailOtp: sendOtpToVerifyEmail
};
