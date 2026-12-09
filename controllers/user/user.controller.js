const userService = require("../../services/customer/userService");
const { getNavbarCounts } = require("../../utils/navbarHelper");

const navDefaults = { name: "", query: {} };

const loadHome = async (req, res) => {
    try {
        let name = "";
        if (req.session.userId) {
            const User = require("../../models/userModel");
            const user = await User.findById(req.session.userId).select("firstName");
            name = user ? user.firstName : "";
        }

        // Get categories for category section
        const Category = require("../../models/categoryModel");
        const categories = await Category.find({ isActive: true }).select("name categoryImage").limit(3);

        // Transform categories to expected format
        const categoryData = categories.map(cat => ({
            _id: cat.name.toUpperCase(),
            categoryImage: cat.categoryImage || null
        }));

        // Get featured products (latest 4 listed products)
        const Product = require("../../models/productModel");
        const products = await Product.find({ 
            isListed: true, 
            isDeleted: false 
        })
        .populate("category", "name")
        .sort({ createdAt: -1 })
        .limit(4);

        // Transform products for display
        const featuredProducts = products.map(product => {
            // Get first active variant for pricing
            const activeVariant = product.variants.find(v => v.isActive);
            const price = activeVariant ? activeVariant.salePrice : 0;
            const image = product.images && product.images.length > 0 ? product.images[0] : null;

            return {
                _id: product._id,
                name: product.name,
                product_category: product.category ? product.category.name : "Product",
                price: price,
                image: image
            };
        });

        // Get banner image (first product image or default)
        const bannerImage = featuredProducts.length > 0 && featuredProducts[0].image 
            ? featuredProducts[0].image 
            : "https://static.nike.com/a/images/t_PDP_1728_v1/f_auto,q_auto:eco/99486859-0ff3-46b4-949b-2d16af2ad421/custom-nike-dunk-high-by-you-shoes.png";

        res.render("user/home", {
            ...navDefaults,
            name,
            bannerImage,
            featuredProducts,
            categories: categoryData,
            user: req.session.userId || null
        });
    } catch (err) {
        console.error("loadHome error:", err.message);
        res.status(500).send("Server error: " + err.message);
    }
};

const loadSignup = (req, res) => {
    // Capture referral code from URL query parameter
    const referralCode = req.query.ref;
    
    if (referralCode) {
        req.session.referralCode = referralCode;
    }
    
    res.render("user/signup", { 
        ...navDefaults, 
        error: null, 
        oldInput: {},
        referralCode: req.session.referralCode || ''
    });
};

const signup = async (req, res) => await userService.signup(req, res);

const loadLogin = (req, res) => res.render("user/login", {
    ...navDefaults, error: null, oldInput: {}, message: req.query.message || null
});

const login = async (req, res) => await userService.login(req, res);

const loadForgotPassword = (req, res) => res.render("user/forgotPassword", { ...navDefaults, error: null });

const sendOtp = async (req, res) => await userService.sendOtp(req, res);

const loadVerifyOtp = async (req, res) => {
    const { email, flow } = req.query;
    // Pass a 60-second countdown from now — resend becomes available after 60s
    // The actual OTP is valid for 10 minutes in the DB
    const otpExpiry = Date.now() + 60 * 1000;
    res.render("user/verifyOtp", {
        ...navDefaults,
        email: email || "",
        flow: flow || "forgot-password",
        error: null,
        otpExpiry
    });
};

const verifyOtp = async (req, res) => await userService.verifyOtp(req, res);

const resendOtp = async (req, res) => await userService.resendOtp(req, res);

const requestEmailOtp = async (req, res) => {
    try {
        const { newEmail } = req.body;
        if (!newEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(newEmail.trim())) {
            return res.status(400).json({ success: false, message: "Valid email required" });
        }
        const User = require("../../models/userModel");
        const existing = await User.findOne({ email: newEmail.trim().toLowerCase(), _id: { $ne: req.session.userId } });
        if (existing) {
            return res.status(400).json({ success: false, message: "Email already in use" });
        }
        req.session.pendingEmailChange = newEmail.trim().toLowerCase();
        await userService.sendEmailOtp(newEmail.trim().toLowerCase());
        return res.json({ success: true, message: "OTP sent to new email" });
    } catch (error) {
        return res.status(500).json({ success: false, message: error.message });
    }
};

const loadResetPassword = (req, res) => {
    const { email } = req.query;
    res.render("user/changePassword", { ...navDefaults, email: email || "", error: null });
};

const resetPassword = async (req, res) => await userService.changePassword(req, res);

const logout = (req, res) => {
    // Clear session data
    req.session.user = null;
    req.session.userId = null;
    req.session.role = null;
    
    // Destroy session completely
    req.session.destroy((err) => {
        if (err) {
            console.error("User logout error:", err);
            return res.redirect("/user/login");
        }
        
        // Clear session cookie
        res.clearCookie("connect.sid");
        
        // Set cache control headers to prevent back button access
        res.set({
            'Cache-Control': 'no-store, no-cache, must-revalidate, private',
            'Pragma': 'no-cache',
            'Expires': '0'
        });
        
        // Redirect to login
        res.redirect("/user/login");
    });
};

module.exports = {
    loadHome, loadSignup, signup,
    loadLogin, login,
    loadForgotPassword, sendOtp,
    loadVerifyOtp, verifyOtp, resendOtp,
    requestEmailOtp,
    loadResetPassword, resetPassword,
    logout
};
