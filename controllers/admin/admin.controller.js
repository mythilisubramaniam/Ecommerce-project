const adminService = require("../../services/admin/adminService");

// ─── Auth ─────────────────────────────────────────────────────────────────────

const loadLogin = (req, res) => {
    if (req.session.admin) return res.redirect('/admin/dashboard');
    res.render('admin/login', { message: null });
};

const login = async (req, res) => {
    try {
        // Check if body exists
        if (!req.body || typeof req.body !== 'object') {
            console.error("Login error: req.body is undefined or invalid");
            return res.render("admin/login", { 
                message: "Invalid request. Please try again." 
            });
        }

        const { email, password } = req.body;
        
        // Validate required fields
        if (!email || !password) {
            return res.render("admin/login", { 
                message: "Email and password are required" 
            });
        }
        
        // Call service layer with just the data needed
        const result = await adminService.login(email, password);
        
        if (!result.success) {
            return res.render("admin/login", { message: result.message });
        }
        
        // Set session and redirect on success
        req.session.admin = result.admin._id;
        res.redirect("/admin/dashboard");
        
    } catch (err) {
        console.error("Login controller error:", err);
        res.render("admin/login", { message: "Something went wrong" });
    }
};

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

const toggleBlockUser = async (req, res) => {
    try {
        const userId = req.params.id;
        
        // Call service layer with just the data needed
        const result = await adminService.toggleBlockUser(userId);
        
        if (!result.success) {
            return res.status(404).json(result);
        }
        
        res.json(result);
        
    } catch (err) {
        console.error("Toggle block user controller error:", err);
        res.status(500).json({ 
            success: false, 
            message: "Something went wrong" 
        });
    }
};

module.exports = {
    loadLogin,
    login,
    getUsers,
    toggleBlockUser,
};



