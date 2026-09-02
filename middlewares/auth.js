const userModel = require('../models/userModel');

// User login check — no session  login page
const isLogin = (req, res, next) => {
    if (req.session && req.session.userId) return next();
    res.redirect('/user/login');
};

// Already login means no login/signup page
const isLogout = (req, res, next) => {
    if (req.session && req.session.userId) return res.redirect('/user');
    next();
};

// Admin session - admin login page
const isAdmin = (req, res, next) => {
    if (req.session && req.session.admin) return next();
    res.redirect('/admin/login');
};

// Blocked user check — every request- admin blocked -force logout
const checkBlocked = async (req, res, next) => {
    if (!req.session || !req.session.userId) return next(); // not logged in, skip

    try {
        const user = await userModel.findById(req.session.userId).select('isBlocked');
        if (!user || user.isBlocked) {
            req.session.destroy(() => {
                res.clearCookie('connect.sid');
                res.redirect('/user/login');
            });
            return;
        }
        next();
    } catch (err) {
        next(); // DB error — don't block the user
    }
};

module.exports = { isLogin, isLogout, isAdmin, checkBlocked };
