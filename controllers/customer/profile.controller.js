const profileService = require("../../services/customer/profileService");

const navDefaults = { query: {}, cartCount: 0, wishlistCount: 0 };

const loadProfile = async (req, res) => {
    try {
        const { user, defaultAddress } = await profileService.getProfile(req.session.userId);
        const success = req.session.success || null;
        delete req.session.success;

        res.render("user/profile", {
            ...navDefaults,
            name: user.firstName,
            user,
            defaultAddress,
            success,
            isGoogleLogin: user.signupMethod === 'google'
        });
    } catch (error) {
        console.error("loadProfile:", error.message);
        res.redirect("/user/login");
    }
};

const loadEditProfile = async (req, res) => {
    try {
        const { user } = await profileService.getProfile(req.session.userId);
        res.render("user/editProfile", {
            ...navDefaults,
            name: user.firstName,
            user,
            error: null,
            isGoogleLogin: user.signupMethod === 'google'
        });
    } catch (error) {
        res.redirect("/profile");
    }
};

const updateProfile = async (req, res) => {
    try {
        await profileService.updateProfile(req.session.userId, req.body);
        return res.json({ success: true, message: "Profile updated successfully" });
    } catch (error) {
        return res.status(400).json({ success: false, message: error.message });
    }
};

const changePassword = async (req, res) => {
    try {
        await profileService.changePassword(req.session.userId, req.body);
        return res.json({ success: true, message: "Password changed successfully" });
    } catch (error) {
        return res.status(400).json({ success: false, message: error.message });
    }
};

module.exports = { loadProfile, loadEditProfile, updateProfile, changePassword };
