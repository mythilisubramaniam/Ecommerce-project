const adminService = require("../../services/admin/adminService");

// ─── Auth ─────────────────────────────────────────────────────────────────────

const loadLogin = (req, res) => {
    if (req.session.admin) return res.redirect('/admin/dashboard');
    res.render('admin/login', { message: null });
};

const login = (req, res) => adminService.login(req, res);

// ─── User Management ──────────────────────────────────────────────────────────

const getUsers = async (req, res) => {
    try {
        const data = await adminService.getUsers(req.query);
         res.render("admin/users", {
           users: data.users,
           currentPage: data.currentPage,
           totalPages: data.totalPages,
           totalResults: data.totalResults,
           search: data.search
    });

    } catch (error) {
        console.error("getUsers error:", error);
        res.redirect("/admin/dashboard");
    }
};

const toggleBlockUser = (req, res) => adminService.toggleBlockUser(req, res);

module.exports = {
    loadLogin,
    login,
    getUsers,
    toggleBlockUser,
};
