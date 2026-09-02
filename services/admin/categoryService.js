const Category = require("../../models/categoryModel");

// Get ALL categories (no pagination) - for dropdowns in add/edit product forms
const getAllCategories = async () => {
    const categories = await Category.find({ isDeleted: false }).sort({ name: 1 });
    return categories;
};

// List categories with search + pagination + sort 
const getCategories = async (query) => {
    const search      = query.search ? query.search.trim() : "";
    const sort        = query.sort   || "";
    const page        = Math.max(parseInt(query.page) || 1, 1);
    const limit       = 5;  
    const skip        = (page - 1) * limit;

    // filter: isDeleted:false → soft deleted categories 
    const filter = { isDeleted: false };

    // search match with name
    if (search) {
        filter.name = { $regex: search, $options: "i" }; 
    }

    // Sort option
    let sortOption = { name: -1 };
    if (sort === "nameAsc")     sortOption = { name: 1 };
    if (sort === "nameDesc")    sortOption = { name: -1 };
    if (sort === "createdDesc") sortOption = { createdAt: -1 };
    if (sort === "createdAsc")  sortOption = { createdAt: 1 };

    const totalResults = await Category.countDocuments(filter);
    const totalPages   = Math.ceil(totalResults / limit) || 1;

    const categories = await Category.find(filter)
        .sort(sortOption)
        .skip(skip)
        .limit(limit);

    
    const categoriesWithCount = categories.map(function(cat) {
        return {
            _id:          cat._id,
            name:         cat.name,
            description:  cat.description || "",
            isActive:     cat.isActive !== false,  // undefined or true → active
            createdAt:    cat.createdAt,
            productCount: 0
        };
    });

    return { categories: categoriesWithCount, search, sort, page, totalPages, totalResults };
};

//  Add new category 
const addCategory = async (name, description = "", isActive = true, categoryImage = "") => {
    console.log('➕ Category Service - addCategory:');
    console.log('  Name:', name);
    console.log('  Description:', description);
    console.log('  Description length:', description ? description.length : 0);
    console.log('  isActive:', isActive);
    console.log('  categoryImage:', categoryImage);
    
    if (!name || !name.trim()) throw new Error("Category name is required");

    
    const existing = await Category.findOne({
        name: { $regex: `^${name.trim()}$`, $options: "i" },
        isDeleted: false
    });
    if (existing) throw new Error("Category already exists");

    const newCategory = await Category.create({
        name: name.trim(),
        description: (description || "").trim(),
        categoryImage: categoryImage || "",
        isActive: isActive !== false,
    });
    
    console.log('  ✅ Created category:', JSON.stringify({
        _id: newCategory._id,
        name: newCategory.name,
        description: newCategory.description,
        categoryImage: newCategory.categoryImage,
        isActive: newCategory.isActive
    }, null, 2));
    
    return newCategory;
};

//  Edit category
const editCategory = async (id, name, description = "", isActive = true, categoryImage = "") => {
    console.log('🔧 Category Service - editCategory:');
    console.log('  ID:', id);
    console.log('  Name:', name);
    console.log('  Description:', description);
    console.log('  Description length:', description ? description.length : 0);
    console.log('  isActive:', isActive);
    console.log('  categoryImage:', categoryImage);
    
    if (!name || !name.trim()) throw new Error("Category name is required");

    
    const existing = await Category.findOne({
        name: { $regex: `^${name.trim()}$`, $options: "i" },
        isDeleted: false,
        _id: { $ne: id }  // skip id
    });
    if (existing) throw new Error("Category name already exists");

    const updateData = {
        name: name.trim(),
        description: (description || "").trim(),
        isActive: isActive !== false,
    };
    
    // Only update categoryImage if provided
    if (categoryImage !== undefined && categoryImage !== null) {
        updateData.categoryImage = categoryImage;
    }
    
    console.log('  Update data:', JSON.stringify(updateData, null, 2));

    const category = await Category.findByIdAndUpdate(
        id,
        updateData,
        { new: true }   // return updated document
    );
    
    if (!category) throw new Error("Category not found");
    
    console.log('  ✅ Updated category:', JSON.stringify({
        _id: category._id,
        name: category.name,
        description: category.description,
        categoryImage: category.categoryImage,
        isActive: category.isActive
    }, null, 2));
    
    return category;
};

// Soft delete category 
const deleteCategory = async (id) => {
    
    const category = await Category.findByIdAndUpdate(
        id,
        { isDeleted: true },
        { new: true }
    );
    if (!category) throw new Error("Category not found");
    return category;
};

// Toggle isActive (Activate / Deactivate)
const toggleCategory = async (id) => {
    const category = await Category.findById(id);
    if (!category) throw new Error("Category not found");
    category.isActive = !category.isActive;
    await category.save();
    return category;
};

module.exports = { getAllCategories, getCategories, addCategory, editCategory, deleteCategory, toggleCategory };
