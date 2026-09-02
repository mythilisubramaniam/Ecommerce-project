const categoryService = require("../../services/admin/categoryService");
const { uploadToCloudinary } = require("../../config/cloudinary");

//  GET /admin/categories — list page 
const listCategories = async (req, res) => {
    try {
        const data = await categoryService.getCategories(req.query);
        res.render("admin/categories", data);
    } catch (err) {
        console.error("listCategories error:", err.message);
        res.redirect("/admin/dashboard");
    }
};



const updateCategory = async (req, res) => {
  try {
    const { id } = req.params;
    const { name, description, isActive } = req.body;

    await categoryService.editCategory(id, name, description, isActive);

    res.status(200).json({ message: "Category updated successfully!" });
  } catch (error) {
    // ...existing error handling...
  }
};


// POST /admin/categories — add new 
const addCategory = async (req, res) => {
    try {
        console.log('➕ Add Category Request:');
        console.log('  Request Body:', JSON.stringify(req.body, null, 2));
        console.log('  Name:', req.body.name);
        console.log('  Description:', req.body.description);
        console.log('  isActive:', req.body.isActive);
        console.log('  Has file:', !!req.file);
        
        let categoryImage = "";
        
        // Upload image to Cloudinary if provided
        if (req.file) {
            console.log('  Uploading image to Cloudinary...');
            categoryImage = await uploadToCloudinary(req.file);
            console.log('  Image uploaded:', categoryImage);
        }
        
        await categoryService.addCategory(
            req.body.name, 
            req.body.description, 
            req.body.isActive,
            categoryImage
        );
        
        console.log('✅ Category added successfully');
        res.json({ success: true, message: "Category added successfully" });
    } catch (err) {
        console.error('❌ Add Category Error:', err.message);
        res.status(400).json({ success: false, message: err.message });
    }
};

// ── PUT /admin/categories/:id — edit ─────────────────────────────────────────
const editCategory = async (req, res) => {
    try {
        console.log('📝 Edit Category Request:');
        console.log('  Category ID:', req.params.id);
        console.log('  Request Body:', JSON.stringify(req.body, null, 2));
        console.log('  Name:', req.body.name);
        console.log('  Description:', req.body.description);
        console.log('  isActive:', req.body.isActive);
        console.log('  Has file:', !!req.file);
        
        let categoryImage = req.body.existingImage || "";
        
        // Upload new image to Cloudinary if provided
        if (req.file) {
            console.log('  Uploading new image to Cloudinary...');
            categoryImage = await uploadToCloudinary(req.file);
            console.log('  Image uploaded:', categoryImage);
        }
        
        await categoryService.editCategory(
            req.params.id, 
            req.body.name, 
            req.body.description, 
            req.body.isActive,
            categoryImage
        );
        
        console.log('✅ Category updated successfully');
        res.json({ success: true, message: "Category updated successfully" });
    } catch (err) {
        console.error('❌ Edit Category Error:', err.message);
        res.status(400).json({ success: false, message: err.message });
    }
};

// ── DELETE /admin/categories/:id — soft delete ────────────────────────────────
const deleteCategory = async (req, res) => {
    try {
        await categoryService.deleteCategory(req.params.id);
        res.json({ success: true, message: "Category deleted successfully" });
    } catch (err) {
        res.status(400).json({ success: false, message: err.message });
    }
};

const toggleCategory = async (req, res) => {
    try {
        const category = await categoryService.toggleCategory(req.params.id);
        const action = category.isActive ? "activated" : "deactivated";
        res.json({ success: true, isActive: category.isActive, message: `Category ${action} successfully` });
    } catch (err) {
        res.status(400).json({ success: false, message: err.message });
    }
};

module.exports = { listCategories, addCategory, editCategory, deleteCategory, toggleCategory };
