const profileService = require("../../services/customer/profileService");
const multer = require('multer');
const path = require('path');

// Configure multer for memory storage
const storage = multer.memoryStorage();
const upload = multer({
    storage: storage,
    limits: { fileSize: 5 * 1024 * 1024 }, // 5MB
    fileFilter: (req, file, cb) => {
        const allowedTypes = /jpeg|jpg|png|webp/;
        const extname = allowedTypes.test(path.extname(file.originalname).toLowerCase());
        const mimetype = allowedTypes.test(file.mimetype);
        
        if (extname && mimetype) {
            cb(null, true);
        } else {
            cb(new Error('Only images allowed (jpeg, jpg, png, webp)'));
        }
    }
}).single('profileImage');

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

const updateProfileImage = async (req, res) => {
    upload(req, res, async (err) => {
        if (err) {
            console.error('Multer error:', err);
            return res.status(400).json({ 
                success: false, 
                message: err.message || 'File upload error' 
            });
        }

        if (!req.file) {
            return res.status(400).json({ 
                success: false, 
                message: 'No image file provided' 
            });
        }

        try {
            const imageUrl = await profileService.updateProfileImage(
                req.session.userId, 
                req.file
            );
            
            return res.json({ 
                success: true, 
                message: 'Profile image updated successfully',
                imageUrl: imageUrl 
            });
        } catch (error) {
            console.error('Profile image update error:', error);
            return res.status(500).json({ 
                success: false, 
                message: error.message || 'Failed to update profile image' 
            });
        }
    });
};

module.exports = { 
    loadProfile, 
    loadEditProfile, 
    updateProfile, 
    changePassword,
    updateProfileImage 
};
