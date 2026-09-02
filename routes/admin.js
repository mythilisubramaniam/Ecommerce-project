const express             = require("express");
const router              = express.Router();
const { isAdmin }         = require("../middlewares/auth");
const { upload }          = require("../config/cloudinary");

// Controllers
const adminController     = require("../controllers/admin/adminController");
const categoryController  = require("../controllers/admin/category.controller");
const productController   = require("../controllers/admin/product.controller");
const orderController = require("../controllers/admin/order.controller");
const { validateObjectId } = require("../middlewares/validateObjectId");

// ── Auth ──────────────────────────────────────────────────────────────────────
router.get("/login",  adminController.loadLogin);
router.post("/login", adminController.login);

router.get("/logout", (req, res) => {
    req.session.admin = null;
    req.session.adminId = null;

    req.session.save((err) => {
        if (err) console.error("Admin logout save error:", err);
        res.clearCookie("connect.sid");
        res.redirect("/admin/login");
    });
});

// All routes below require admin session
router.use(isAdmin);

// ── Dashboard ─────────────────────────────────────────────────────────────────
router.get("/dashboard", (req, res) => res.render("admin/dashboard"));

// ── User Management ───────────────────────────────────────────────────────────
router.get("/users",              adminController.getUsers);
router.patch("/users/toggle/:id", adminController.toggleBlockUser);

// ── Category Management ───────────────────────────────────────────────────────
router.get("/categories",          categoryController.listCategories);
router.post("/categories",         upload.single("categoryImage"), categoryController.addCategory);
router.put("/categories/:id",      upload.single("categoryImage"), categoryController.editCategory);
router.delete("/categories/:id",   categoryController.deleteCategory);
router.patch("/categories/:id/toggle", categoryController.toggleCategory);

// ── Product Management ────────────────────────────────────────────────────────
router.get("/products",                              productController.listProducts);
router.get("/products/add",                          productController.loadAddProduct);
router.post("/products",                             upload.array("images", 5), productController.addProduct);
router.get("/products/edit/:id",                     productController.loadEditProduct);
router.put("/products/:id",                          upload.array("images", 5), productController.editProduct);
router.delete("/products/:id",                       productController.deleteProduct);
router.patch("/products/:id/toggle-listed",          productController.toggleListed);

// Image upload endpoint for variants
router.post("/upload-image", (req, res, next) => {
    upload.single("image")(req, res, (err) => {
        if (err) {
            console.error('❌ Multer error:', err.message);
            return res.status(400).json({ 
                success: false, 
                message: err.message 
            });
        }
        next();
    });
}, async (req, res) => {
    try {
        console.log('📤 Upload request received');
        console.log('  Has file:', !!req.file);
        
        if (!req.file) {
            console.log('❌ No file in request');
            return res.status(400).json({ success: false, message: "No image provided" });
        }
        
        console.log('✅ File received:', {
            originalname: req.file.originalname,
            mimetype: req.file.mimetype,
            size: req.file.size
        });
        
        const { uploadToCloudinary } = require("../config/cloudinary");
        const url = await uploadToCloudinary(req.file);
        
        console.log('✅ Uploaded to Cloudinary:', url);
        res.json({ success: true, url });
    } catch (err) {
        console.error('❌ Upload error:', err.message);
        res.status(500).json({ success: false, message: err.message });
    }
});

// Variant routes
router.get("/products/:id/variants",                 productController.listVariants);
router.post("/products/:id/variants",                productController.addVariant);
router.put("/products/:id/variants/:vid",            productController.editVariant);
router.patch("/products/:id/variants/:vid/toggle",   productController.toggleVariant);

// ── Order Management ──────────────────────────────────────────────────────────
router.get("/orders", orderController.getOrderList);
router.get("/orders/:id", validateObjectId, orderController.getOrderDetail);
router.patch("/orders/:id/status", validateObjectId, orderController.updateOrderStatus);
router.patch("/orders/:id/product-status", validateObjectId, orderController.updateProductStatus);
router.patch("/orders/:id/cancel", validateObjectId, orderController.cancelOrder);
router.patch("/orders/:id/return/verify", validateObjectId, orderController.verifyReturn);

// ── 404 for unmatched admin routes ────────────────────────────────────────────
router.use((req, res) => {
    res.status(404).render("admin/500", { message: "Page not found" });
});

module.exports = router;
