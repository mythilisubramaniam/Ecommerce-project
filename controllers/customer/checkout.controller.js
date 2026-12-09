const checkoutService = require("../../services/customer/checkoutService");


// ===============================
// CHECKOUT PAGE
// ===============================

const checkout = async (req, res) => {
    try {

        const userId = req.session.userId;

        const data = await checkoutService.checkout(
            userId,
            req.session
        );

        console.log("📦 Checkout service result:", {
            success: data.success,
            message: data.message,
            hasData: !!data.data
        });

        if (!data.success) {
            console.log("⚠️ Checkout failed, redirecting to cart. Reason:", data.message);
            // Store error message in session to display on cart page
            req.session.checkoutError = data.message;
            return res.redirect("/cart");
        }

        res.render("user/checkout", data.data);

    } catch (error) {

        console.error("Checkout error:", error);

        res.redirect("/cart");
    }
};


// ===============================
// ADD ADDRESS
// ===============================

const addAddress = async (req, res) => {
    try {

        const userId = req.session.userId;

        const result =
            await checkoutService.addAddress(
                userId,
                req.body
            );

        return res.status(result.statusCode).json(result);

    } catch (error) {

        console.error("Add address error:", error);

        return res.status(500).json({
            success: false,
            message: "Unable to save address"
        });
    }
};


// ===============================
// EDIT ADDRESS
// ===============================

const editAddress = async (req, res) => {
    try {

        const userId = req.session.userId;

        const result =
            await checkoutService.editAddress(
                userId,
                req.body
            );

        return res.status(result.statusCode).json(result);

    } catch (error) {

        console.error("Edit address error:", error);

        return res.status(500).json({
            success: false,
            message: "Unable to update address"
        });
    }
};


// ===============================
// GET COUPONS
// ===============================

const getAvailableCoupons = async (req, res) => {
    try {

        const userId = req.session.userId;

        const coupons =
            await checkoutService.getAvailableCoupons(
                userId
            );

        return res.json({
            success: true,
            coupons
        });

    } catch (error) {

        console.error("Coupon error:", error);

        return res.status(500).json({
            success: false,
            message: "Unable to load coupons"
        });
    }
};


module.exports = {
    checkout,
    addAddress,
    editAddress,
    getAvailableCoupons
};