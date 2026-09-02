const Product  = require("../../models/productModel");
const Category = require("../../models/categoryModel");

// ── List products with search + pagination ────────────────────────────────────
const getProducts = async (query) => {
    const search = query.search ? query.search.trim() : "";
    const sort   = query.sort   || "";
    const page   = Math.max(parseInt(query.page) || 1, 1);
    const limit  = 5;
    const skip   = (page - 1) * limit;

    const filter = { isDeleted: false };
    if (search) {
        filter.name = { $regex: search, $options: "i" };
    }

    // Sort option
    let sortOption = { createdAt: -1 };
    if (sort === "nameAsc")     sortOption = { name: 1 };
    if (sort === "nameDesc")    sortOption = { name: -1 };
    if (sort === "latest")      sortOption = { createdAt: -1 };
    if (sort === "createdDesc") sortOption = { createdAt: -1 };
    if (sort === "createdAsc")  sortOption = { createdAt: 1 };

    const totalResults = await Product.countDocuments(filter);
    const totalPages   = Math.ceil(totalResults / limit) || 1;

    const products = await Product.find(filter)
        .populate("category", "name")
        .sort(sortOption)
        .skip(skip)
        .limit(limit);

    return { products, search, sort, page, totalPages, totalResults };
};

// ── Add product ───────────────────────────────────────────────────────────────
const addProduct = async ({ name, description, brand, gender, category, images }) => {
    if (!name || !name.trim())   throw new Error("Product name is required");
    if (!category)               throw new Error("Category is required");
    if (!images || images.length < 3) throw new Error("Minimum 3 images required");

    const cat = await Category.findById(category);
    if (!cat) throw new Error("Category not found");

    return await Product.create({
        name:        name.trim(),
        description: (description || "").trim(),
        brand:       (brand || "").trim(),
        gender:      gender || "unisex",
        category,
        images,
    });
};

// ── Edit product ──────────────────────────────────────────────────────────────
const editProduct = async (id, { name, description, brand, gender, category, images }) => {
    if (!name || !name.trim()) throw new Error("Product name is required");
    if (!category)             throw new Error("Category is required");

    const updateData = {
        name:        name.trim(),
        description: (description || "").trim(),
        brand:       (brand || "").trim(),
        gender:      gender || "unisex",
        category,
    };

    if (images && images.length >= 3) updateData.images = images;

    const product = await Product.findByIdAndUpdate(id, updateData, { new: true });
    if (!product) throw new Error("Product not found");
    return product;
};

// ── Soft delete ───────────────────────────────────────────────────────────────
const deleteProduct = async (id) => {
    const product = await Product.findByIdAndUpdate(
        id,
        { isDeleted: true },
        { new: true }
    );
    if (!product) throw new Error("Product not found");
    return product;
};

// ── Get single product (for edit form) ───────────────────────────────────────
const getProductById = async (id) => {
    const product = await Product.findById(id).populate("category", "name");
    if (!product || product.isDeleted) throw new Error("Product not found");
    return product;
};

// ── List variants for a product with search + sort + pagination ──────────────
const getVariants = async (productId, query) => {
    const search = query.search ? query.search.trim() : "";
    const sort   = query.sort   || "";
    const page   = Math.max(parseInt(query.page) || 1, 1);
    const limit  = 5;

    const product = await Product.findById(productId).populate("category", "name");
    if (!product) throw new Error("Product not found");

    let variants = product.variants ? product.variants.slice() : [];

    // Search by color
    if (search) {
        const regex = new RegExp(search, "i");
        variants = variants.filter(function(v) { return regex.test(v.color); });
    }

    // Sort
    if (sort === "priceAsc")  variants.sort(function(a, b) { return a.salePrice - b.salePrice; });
    if (sort === "priceDesc") variants.sort(function(a, b) { return b.salePrice - a.salePrice; });
    if (sort === "colorAsc")  variants.sort(function(a, b) { return a.color.localeCompare(b.color); });
    if (sort === "colorDesc") variants.sort(function(a, b) { return b.color.localeCompare(a.color); });

    const totalResults = variants.length;
    const totalPages   = Math.ceil(totalResults / limit) || 1;
    const skip         = (page - 1) * limit;
    const paginated    = variants.slice(skip, skip + limit);

    return { product, variants: paginated, search, sort, page, totalPages, totalResults };
};

const addVariant = async (productId, { color, salePrice, regularPrice, sizes }) => {
    if (!color || !salePrice || !regularPrice) {
        throw new Error("Color, salePrice and regularPrice are required");
    }

    const product = await Product.findById(productId);
    if (!product || product.isDeleted) {
        throw new Error("Product not found");
    }

    product.variants.push({
        color: color.trim(),
        salePrice: Number(salePrice),
        regularPrice: Number(regularPrice),
        sizes: Array.isArray(sizes) ? sizes : sizes ? [sizes] : [],
    });

    await product.save();
    return product;
};

const editVariant = async (productId, variantId, { color, salePrice, regularPrice, sizes }) => {
    const product = await Product.findById(productId);
    if (!product || product.isDeleted) {
        throw new Error("Product not found");
    }

    const variant = product.variants.id(variantId);
    if (!variant) {
        throw new Error("Variant not found");
    }

    if (color !== undefined && color !== "") variant.color = color.trim();
    if (salePrice !== undefined && salePrice !== "") variant.salePrice = Number(salePrice);
    if (regularPrice !== undefined && regularPrice !== "") variant.regularPrice = Number(regularPrice);
    if (sizes !== undefined) variant.sizes = Array.isArray(sizes) ? sizes : sizes ? [sizes] : variant.sizes;

    await product.save();
    return variant;
};

const toggleVariant = async (productId, variantId) => {
    const product = await Product.findById(productId);
    if (!product || product.isDeleted) {
        throw new Error("Product not found");
    }

    const variant = product.variants.id(variantId);
    if (!variant) {
        throw new Error("Variant not found");
    }

    variant.isActive = !variant.isActive;
    await product.save();
    return variant.isActive;
};

module.exports = {
    getProducts,
    addProduct,
    editProduct,
    deleteProduct,
    getProductById,
    getVariants,
    addVariant,
    editVariant,
    toggleVariant,
};
