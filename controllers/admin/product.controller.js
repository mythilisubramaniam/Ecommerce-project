const Product         = require("../../models/productModel");
const productService  = require("../../services/admin/productService");
const categoryService = require("../../services/admin/categoryService");

// ── GET /admin/products ───────────────────────────────────────────────────────
const listProducts = async (req, res) => {
    try {
        const data = await productService.getProducts(req.query);
        res.render("admin/products", data);
    } catch (err) {
        console.error("listProducts:", err.message);
        res.redirect("/admin/dashboard");
    }
};

// ── GET /admin/products/add ───────────────────────────────────────────────────
const loadAddProduct = async (req, res) => {
    try {
        const categories = await categoryService.getAllCategories();
        res.render("admin/addProduct", { categories, product: null, error: null });
    } catch (err) {
        res.redirect("/admin/products");
    }
};

// ── GET /admin/products/edit/:id ──────────────────────────────────────────────
const loadEditProduct = async (req, res) => {
    try {
        const [product, categories] = await Promise.all([
            productService.getProductById(req.params.id),
            categoryService.getAllCategories()
        ]);
        res.render("admin/addProduct", { categories, product, error: null });
    } catch (err) {
        res.redirect("/admin/products");
    }
};

// ── POST /admin/products ──────────────────────────────────────────────────────
const addProduct = async (req, res) => {
    try {
        let images = [];
        if (req.files && req.files.length > 0) {
            // Upload each file to Cloudinary
            const { uploadToCloudinary } = require("../../config/cloudinary");
            for (const file of req.files) {
                const url = await uploadToCloudinary(file);
                images.push(url);
            }
        }
        await productService.addProduct({ ...req.body, images });
        res.json({ success: true, message: "Product added successfully" });
    } catch (err) {
        res.status(400).json({ success: false, message: err.message });
    }
};

// ── PUT /admin/products/:id ───────────────────────────────────────────────────
const editProduct = async (req, res) => {
    try {
        let images = null;
        if (req.files && req.files.length > 0) {
            // Upload each file to Cloudinary
            const { uploadToCloudinary } = require("../../config/cloudinary");
            images = [];
            for (const file of req.files) {
                const url = await uploadToCloudinary(file);
                images.push(url);
            }
        }
        await productService.editProduct(req.params.id, { ...req.body, images });
        res.json({ success: true, message: "Product updated successfully" });
    } catch (err) {
        res.status(400).json({ success: false, message: err.message });
    }
};

// ── DELETE /admin/products/:id — soft delete ──────────────────────────────────
const deleteProduct = async (req, res) => {
    try {
        await productService.deleteProduct(req.params.id);
        res.json({ success: true, message: "Product deleted successfully" });
    } catch (err) {
        res.status(400).json({ success: false, message: err.message });
    }
};

// ── PATCH /admin/products/:id/toggle-listed ───────────────────────────────────
const toggleListed = async (req, res) => {
    try {
        const product = await Product.findById(req.params.id);
        if (!product) return res.status(404).json({ success: false, message: "Product not found" });
        product.isListed = !product.isListed;
        await product.save();
        const action = product.isListed ? "activated" : "deactivated";
        res.json({ success: true, isListed: product.isListed, message: "Product " + action + " successfully" });
    } catch (err) {
        res.status(500).json({ success: false, message: err.message });
    }
};

// ── GET /admin/products/:id/variants ─────────────────────────────────────────
const listVariants = async (req, res) => {
    try {
        const data = await productService.getVariants(req.params.id, req.query);
        res.render("admin/variants", data);
    } catch (err) {
        console.error("listVariants error:", err.message, err.stack);
        res.redirect("/admin/products");
    }
};

// ── POST /admin/products/:id/variants ─────────────────────────────────────────
const addVariant = async (req, res) => {
    try {
        const { color, salePrice, regularPrice, sizes, isActive, images } = req.body;
        if (!color || !salePrice || !regularPrice) {
            return res.status(400).json({ success: false, message: "Color, salePrice and regularPrice are required" });
        }
        const product = await Product.findById(req.params.id);
        if (!product) return res.status(404).json({ success: false, message: "Product not found" });

        product.variants.push({ 
            color, 
            salePrice, 
            regularPrice, 
            sizes: sizes || [],
            isActive: isActive !== undefined ? isActive : true,
            images: images || []
        });
        await product.save();
        res.json({ success: true, message: "Variant added successfully" });
    } catch (err) {
        res.status(500).json({ success: false, message: err.message });
    }
};

// ── PUT /admin/products/:id/variants/:vid ────────────────────────────────────
const editVariant = async (req, res) => {
    try {
        const { color, salePrice, regularPrice, sizes, isActive, images } = req.body;
        const product = await Product.findById(req.params.id);
        if (!product) return res.status(404).json({ success: false, message: "Product not found" });

        const variant = product.variants.id(req.params.vid);
        if (!variant) return res.status(404).json({ success: false, message: "Variant not found" });

        variant.color        = color !== undefined && color !== "" ? color : variant.color;
        variant.salePrice    = salePrice !== undefined && salePrice !== "" ? salePrice : variant.salePrice;
        variant.regularPrice = regularPrice !== undefined && regularPrice !== "" ? regularPrice : variant.regularPrice;
        
        if (sizes) variant.sizes = sizes;
        if (isActive !== undefined) variant.isActive = isActive;
        if (images && images.length > 0) variant.images = images;

        await product.save();
        res.json({ success: true, message: "Variant updated successfully" });
    } catch (err) {
        res.status(500).json({ success: false, message: err.message });
    }
};

// ── PATCH /admin/products/:id/variants/:vid/toggle ───────────────────────────
const toggleVariant = async (req, res) => {
    try {
        const product = await Product.findById(req.params.id);
        if (!product) return res.status(404).json({ success: false, message: "Product not found" });

        const variant = product.variants.id(req.params.vid);
        if (!variant) return res.status(404).json({ success: false, message: "Variant not found" });

        variant.isActive = !variant.isActive;
        await product.save();
        const action = variant.isActive ? "activated" : "deactivated";
        res.json({ success: true, isActive: variant.isActive, message: "Variant " + action });
    } catch (err) {
        res.status(500).json({ success: false, message: err.message });
    }
};

module.exports = {
    listProducts,
    loadAddProduct,
    loadEditProduct,
    addProduct,
    editProduct,
    deleteProduct,
    toggleListed,
    listVariants,
    addVariant,
    editVariant,
    toggleVariant,
};
