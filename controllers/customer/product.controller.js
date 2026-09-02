const productService = require("../../services/customer/productService");

// GET /products — listing page
exports.listProducts = async (req, res) => {
    try {
        const data = await productService.getProducts(req.query, req.session.userId);
        res.render("user/productsList", data);
    } catch (err) {
        console.error("listProducts error:", err.message);
        res.redirect("/user");
    }
};

// GET /products/:id — detail page
exports.productDetail = async (req, res) => {
    try {
        const data = await productService.getProductDetailWithExtras(
            req.params.id, 
            req.session.userId
        );
        res.render("user/productDetail", data);
    } catch (err) {
        if (err.message === "PRODUCT_UNAVAILABLE") {
            return res.redirect("/products");
        }
        console.error("productDetail error:", err.message);
        res.status(500).send("Error loading product details");
    }
};

