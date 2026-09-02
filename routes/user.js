const express = require("express");
const router = express.Router();
const passport = require("../config/passport");
const userController = require("../controllers/user/user.controller");
const { isLogin, isLogout } = require("../middlewares/auth");

router.get("/", userController.loadHome);

router.get("/signup", isLogout, userController.loadSignup);
router.post("/signup", userController.signup);

router.get("/login", isLogout, userController.loadLogin);
router.post("/login", userController.login);

router.get("/forgot-password", isLogout, userController.loadForgotPassword);

router.post("/sendOtp", userController.sendOtp);
router.get("/verifyOtp", userController.loadVerifyOtp);
router.post("/verifyOtp", userController.verifyOtp);
router.post("/resendOtp", userController.resendOtp);
router.post("/request-email-otp", userController.requestEmailOtp);
router.get("/reset-password", userController.loadResetPassword);
router.post("/reset-password", userController.resetPassword);
router.post("/changePassword", userController.resetPassword);

router.get("/logout", isLogin, userController.logout);
router.post("/logout", userController.logout);

// Google OAuth routes
router.get("/auth/google", passport.authenticate("google", { scope: ["profile", "email"] }));

router.get("/auth/google/callback", 
    passport.authenticate("google", { 
        failureRedirect: "/user/login",
        failureMessage: true
    }),
    (req, res) => {
        if (!req.user) return res.redirect('/user/login');
        req.session.userId = req.user._id;
        req.session.role   = req.user.role;
        req.session.user   = true;
        // Admin accounts should not login via Google OAuth on user portal
        if (req.user.role === 'admin') {
            req.session.destroy(() => {});
            return res.redirect('/admin/login');
        }
        res.redirect('/user');
    }
);

module.exports = router;
