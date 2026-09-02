const addressService = require("../../services/customer/addressService");

const navDefaults = { query: {}, cartCount: 0, wishlistCount: 0 };

const loadAddresses = async (req, res) => {
    try {
        const addresses = await addressService.getAddresses(req.session.userId);
        res.render("user/addresses", { ...navDefaults, name: req.session.user ? req.session.userId : "", addresses });
    } catch (error) {
        console.error("loadAddresses:", error.message);
        res.redirect("/profile");
    }
};

const addAddress = async (req, res) => {
    try {
        await addressService.addAddress(req.session.userId, req.body);
        return res.json({ success: true, message: "Address added successfully" });
    } catch (error) {
        return res.status(400).json({ success: false, message: error.message });
    }
};

const editAddress = async (req, res) => {
    try {
        await addressService.editAddress(req.session.userId, req.params.id, req.body);
        return res.json({ success: true, message: "Address updated successfully" });
    } catch (error) {
        return res.status(400).json({ success: false, message: error.message });
    }
};

const deleteAddress = async (req, res) => {
    try {
        await addressService.deleteAddress(req.session.userId, req.params.id);
        return res.json({ success: true, message: "Address deleted successfully" });
    } catch (error) {
        return res.status(400).json({ success: false, message: error.message });
    }
};

const setDefault = async (req, res) => {
    try {
        await addressService.setDefault(req.session.userId, req.params.id);
        return res.json({ success: true, message: "Default address updated successfully" });
    } catch (error) {
        return res.status(400).json({ success: false, message: error.message });
    }
};

module.exports = { loadAddresses, addAddress, editAddress, deleteAddress, setDefault };
