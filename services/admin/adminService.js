const User = require("../../models/userModel");
const bcrypt = require("bcrypt");

// ─── Admin Login ──────────────────────────────────────────────────────────────

const login = async (req, res) => {
    try {
        const { email, password } = req.body;
        const admin = await User.findOne({ email, role: "admin" });

        if (!admin) {
            return res.render("admin/login", { message: "Invalid email" });
        }

        const match = bcrypt.compareSync(password, admin.password);
        if (!match) {
            return res.render("admin/login", { message: "Invalid password" });
        }

        req.session.admin = admin._id;
        res.redirect("/admin/dashboard");

    } catch (err) {
        console.error("Admin login error:", err);
        res.render("admin/login", { message: "Something went wrong" });
    }
};

// ─── Get Users (with search + pagination) ────────────────────────────────────

const getUsers = async (query) => {
    const search      = query.search ? String(query.search).trim() : "";
    const currentPage = Math.max(parseInt(query.page, 10) || 1, 1);
    const limit       = 5;
    const skip        = (currentPage - 1) * limit;

    // Always filter role:'user' — admins must not appear in this list
    const filter = { role: "user" };
    if (search) {
        filter.$or = [
            { firstName:   { $regex: search, $options: "i" } },
            { lastName:    { $regex: search, $options: "i" } },
            { email:       { $regex: search, $options: "i" } },
            { phoneNumber: { $regex: search, $options: "i" } },
        ];
    }

    const totalResults = await User.countDocuments(filter);
    const totalPages   = Math.ceil(totalResults / limit) || 1;

    console.log(`[getUsers] totalResults=${totalResults} limit=${limit} totalPages=${totalPages} currentPage=${currentPage}`);

    const users = await User.find(filter)
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit);

    return { users, search, currentPage, totalPages, totalResults };
};

// ─── Toggle Block / Unblock ───────────────────────────────────────────────────

const toggleBlockUser = async (req, res) => {
    try {
        const user = await User.findById(req.params.id);
        if (!user) {
            return res.status(404).json({ success: false, message: "User not found." });
        }
        user.isBlocked = !user.isBlocked;
        await user.save();
        const action = user.isBlocked ? "blocked" : "unblocked";
        return res.json({ success: true, isBlocked: user.isBlocked, message: `User ${action} successfully.` });
    } catch (err) {
        return res.status(500).json({ success: false, message: err.message });
    }
};

module.exports = { login, getUsers, toggleBlockUser };
