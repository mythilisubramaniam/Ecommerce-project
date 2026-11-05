const Product = require("../../models/productModel");
const Category = require("../../models/categoryModel");
const User = require("../../models/userModel");
const Wishlist = require("../../models/wishlistModel");
const Cart = require("../../models/cartModel");
const offerService = require("./offerService");

// ============================================================
// 1. GET ALL PRODUCTS
// ============================================================
const getProducts = async (query, userId = null) => {
    // --------------------------------------------------------
    // STEP 1: Get values from query
    // --------------------------------------------------------
    const search = query.search || "";
    const categoryName = query.category || "";
    const type = query.type || "";
    const size = query.size || "";
    const color = query.color || "";
    const price = query.price || "";
    const sort = query.sort || "asc";
    const page = parseInt(query.page) || 1;
    const limit = 20;
    const skip = (page - 1) * limit;

    // --------------------------------------------------------
    // STEP 2: Create filter
    // --------------------------------------------------------
    const filter = {
        isDeleted: false,
        isListed: true
    };


    // --------------------------------------------------------
    // STEP 3: Search
    // --------------------------------------------------------
    if (search) {
        filter.$or = [
            { name: { $regex: search, $options: "i" } },
            { brand: { $regex: search, $options: "i" } }
        ];
    }

    // --------------------------------------------------------
    // STEP 4: Category filter
    // --------------------------------------------------------
    if (categoryName) {
        const category = await Category.findOne({
            name: categoryName,
            isDeleted: false
        });
        if (category) {
            filter.category = category._id;
        }
    }

    // --------------------------------------------------------
    // STEP 5: Type / Gender filter
    // --------------------------------------------------------
    if (type) {
        filter.gender = type;
    }

    // --------------------------------------------------------
    // STEP 6: Color filter
    // --------------------------------------------------------
    if (color) {
        filter["variants.color"] = color;
    }

    // --------------------------------------------------------
    // STEP 7: Size filter
    // --------------------------------------------------------
    if (size) {
        filter["variants.sizes.size"] = size;
    }

    // --------------------------------------------------------
    // STEP 8: Get products from database
    // --------------------------------------------------------
    let products = await Product.find(filter)
        .populate("category", "name")
        .lean();

    // --------------------------------------------------------
    // STEP 9: Format products
    // --------------------------------------------------------
    let formattedProducts = [];

    for (let i = 0; i < products.length; i++) {
        const product = products[i];

        if (!product.variants || product.variants.length === 0) {
            continue;
        }

        // Get active variants
        let activeVariants = [];
        for (let j = 0; j < product.variants.length; j++) {
            if (product.variants[j].isActive) {
                activeVariants.push(product.variants[j]);
            }
        }

        // If active variants are not available, use all variants
        let variants = activeVariants;
        if (variants.length === 0) {
            variants = product.variants;
        }

        // ----------------------------------------------------
        // Find minimum sale price
        // ----------------------------------------------------
        let minPrice = variants[0].salePrice;
        for (let j = 0; j < variants.length; j++) {
            if (variants[j].salePrice < minPrice) {
                minPrice = variants[j].salePrice;
            }
        }

        // ----------------------------------------------------
        // Find maximum regular price
        // ----------------------------------------------------
        let maxPrice = variants[0].regularPrice;
        for (let j = 0; j < variants.length; j++) {
            if (variants[j].regularPrice > maxPrice) {
                maxPrice = variants[j].regularPrice;
            }
        }

        // ----------------------------------------------------
        // Apply offers to get best price
        // ----------------------------------------------------
        const categoryId = product.category?._id || product.category;
        const offerResult = await offerService.calculateBestPrice(minPrice, categoryId);
        
        const finalPrice = offerResult.finalPrice;
        const offerDiscount = offerResult.discountPercentage;
        
        // ----------------------------------------------------
        // Calculate total discount (variant discount + offer discount)
        // ----------------------------------------------------
        let baseDiscount = 0;
        if (maxPrice > minPrice) {
            baseDiscount = Math.round(((maxPrice - minPrice) / maxPrice) * 100);
        }
        
        let totalDiscount = baseDiscount;
        if (offerDiscount > 0) {
            // If offer applied, show total savings
            totalDiscount = Math.round(((maxPrice - finalPrice) / maxPrice) * 100);
        }

        // ----------------------------------------------------
        // Product image
        // ----------------------------------------------------
        let image = null;
        if (product.images && product.images.length > 0) {
            image = product.images[0];
        }

        // ----------------------------------------------------
        // Calculate stock
        // ----------------------------------------------------
        let totalStock = 0;
        for (let j = 0; j < variants.length; j++) {
            const variant = variants[j];
            if (variant.sizes) {
                for (let k = 0; k < variant.sizes.length; k++) {
                    totalStock += variant.sizes[k].stock || 0;
                }
            }
        }

        // ----------------------------------------------------
        // Create final product object
        // ----------------------------------------------------
        const finalProduct = {
            ...product,
            price: finalPrice,
            originalPrice: maxPrice,
            discount: totalDiscount,
            offerDiscount: offerDiscount,
            hasOffer: offerDiscount > 0,
            appliedOffer: offerResult.appliedOffer,
            image: image,
            product_type: product.gender
                ? product.gender.charAt(0).toUpperCase() + product.gender.slice(1)
                : "Product",
            totalStock: totalStock,
            inStock: totalStock > 0
        };

        formattedProducts.push(finalProduct);
    }

    // --------------------------------------------------------
    // STEP 10: Price filter
    // --------------------------------------------------------
    if (price) {
        let priceParts = price.split("-");
        const minPrice = Number(priceParts[0]);
        const maxPrice = Number(priceParts[1]);

        let filteredProducts = [];
        for (let i = 0; i < formattedProducts.length; i++) {
            const product = formattedProducts[i];
            if (product.price >= minPrice && product.price <= maxPrice) {
                filteredProducts.push(product);
            }
        }
        formattedProducts = filteredProducts;
    }

    // --------------------------------------------------------
    // STEP 11: Sort products
    // --------------------------------------------------------
    if (sort === "desc") {
        formattedProducts.sort((a, b) => {
            return b.price - a.price;
        });
    } else if (sort === "nameAsc") {
        formattedProducts.sort((a, b) => {
            return a.name.localeCompare(b.name);
        });
    } else if (sort === "nameDesc") {
        formattedProducts.sort((a, b) => {
            return b.name.localeCompare(a.name);
        });
    } else {
        // Default: low price to high price
        formattedProducts.sort((a, b) => {
            return a.price - b.price;
        });
    }

    // --------------------------------------------------------
    // STEP 12: Pagination
    // --------------------------------------------------------
    const totalResults = formattedProducts.length;
    const totalPages = Math.ceil(totalResults / limit) || 1;
    const paginatedProducts = formattedProducts.slice(skip, skip + limit);

    // --------------------------------------------------------
    // STEP 13: Get categories
    // --------------------------------------------------------
    const categories = await Category.find({ isDeleted: false }).sort({ name: 1 });

    // --------------------------------------------------------
    // STEP 14: Create category list
    // --------------------------------------------------------
    const categoryList = [];
    for (let i = 0; i < categories.length; i++) {
        categoryList.push({
            category: categories[i].name
        });
    }

    // --------------------------------------------------------
    // STEP 15: Get types
    // --------------------------------------------------------
    const typeList = [];
    for (let i = 0; i < products.length; i++) {
        const product = products[i];
        if (product.gender) {
            let alreadyExists = false;
            for (let j = 0; j < typeList.length; j++) {
                if (typeList[j].type === product.gender) {
                    alreadyExists = true;
                }
            }
            if (!alreadyExists) {
                typeList.push({ type: product.gender });
            }
        }
    }

    // --------------------------------------------------------
    // STEP 16: Get sizes
    // --------------------------------------------------------
    const sizeList = [];
    for (let i = 0; i < products.length; i++) {
        const product = products[i];
        if (!product.variants) {
            continue;
        }
        for (let j = 0; j < product.variants.length; j++) {
            const variant = product.variants[j];
            if (!variant.sizes) {
                continue;
            }
            for (let k = 0; k < variant.sizes.length; k++) {
                const productSize = variant.sizes[k].size;
                if (!productSize) {
                    continue;
                }
                if (!sizeList.includes(productSize)) {
                    sizeList.push(productSize);
                }
            }
        }
    }

    // --------------------------------------------------------
    // STEP 17: Get colors
    // --------------------------------------------------------
    const colorList = [];
    for (let i = 0; i < products.length; i++) {
        const product = products[i];
        if (!product.variants) {
            continue;
        }
        for (let j = 0; j < product.variants.length; j++) {
            const productColor = product.variants[j].color;
            if (productColor && !colorList.includes(productColor)) {
                colorList.push(productColor);
            }
        }
    }

    // --------------------------------------------------------
    // STEP 18: Price ranges
    // --------------------------------------------------------
    const priceRanges = [
        { min: 0, max: 1000, label: "Under ₹1,000" },
        { min: 1000, max: 2000, label: "₹1,000 - ₹2,000" },
        { min: 2000, max: 3000, label: "₹2,000 - ₹3,000" },
        { min: 3000, max: 5000, label: "₹3,000 - ₹5,000" },
        { min: 5000, max: 999999, label: "Above ₹5,000" }
    ];

    // --------------------------------------------------------
    // STEP 19: User name
    // --------------------------------------------------------
    let name = "";
    if (userId) {
        const user = await User.findById(userId).select("firstName");
        if (user) {
            name = user.firstName;
        }
    }

    // --------------------------------------------------------
    // STEP 20: Wishlist
    // --------------------------------------------------------
    let wishlistMap = {};
    if (userId) {
        const wishlist = await Wishlist.findOne({ userId: userId }).select("products");
        if (wishlist && wishlist.products) {
            for (let i = 0; i < wishlist.products.length; i++) {
                const productId = wishlist.products[i].toString();
                wishlistMap[productId] = true;
            }
        }
    }

    // --------------------------------------------------------
    // STEP 21: Return response
    // --------------------------------------------------------
    return {
        products: paginatedProducts,
        categories: categoryList,
        types: typeList,
        sizes: sizeList.map(size => ({ size: size })),
        colors: colorList.map(color => ({ color: color })),
        priceRanges: priceRanges,
        search: search,
        selectedCategory: categoryName,
        selectedType: type,
        selectedSize: size,
        selectedColor: color,
        selectedPrice: price,
        sort: sort,
        currentPage: page,
        totalPages: totalPages,
        totalResults: totalResults,
        query: query,
        name: name,
        wishlistMap: wishlistMap,
        cartCount: 0,
        wishlistCount: 0
    };
};

// ============================================================
// 2. GET SINGLE PRODUCT DETAIL
// ============================================================
const getProductDetail = async (id) => {
    // --------------------------------------------------------
    // STEP 1: Find product
    // --------------------------------------------------------
    const product = await Product.findOne({
        _id: id,
        isDeleted: false,
        isListed: true
    })
        .populate("category", "name")
        .lean();

    // Product not found
    if (!product) {
        throw new Error("PRODUCT_UNAVAILABLE");
    }

    // --------------------------------------------------------
    // STEP 2: Check variants
    // --------------------------------------------------------
    if (!product.variants || product.variants.length === 0) {
        throw new Error("PRODUCT_UNAVAILABLE");
    }

    // --------------------------------------------------------
    // STEP 3: Get active variants
    // --------------------------------------------------------
    let activeVariants = [];
    for (let i = 0; i < product.variants.length; i++) {
        if (product.variants[i].isActive) {
            activeVariants.push(product.variants[i]);
        }
    }

    // If active variants are not available, use all variants
    let variantsToUse = activeVariants;
    if (variantsToUse.length === 0) {
        variantsToUse = product.variants;
    }

    // --------------------------------------------------------
    // STEP 4: Calculate prices
    // --------------------------------------------------------
    let minPrice = variantsToUse[0].salePrice;
    let maxPrice = variantsToUse[0].salePrice;
    let minRegularPrice = variantsToUse[0].regularPrice;
    let maxRegularPrice = variantsToUse[0].regularPrice;

    for (let i = 0; i < variantsToUse.length; i++) {
        const variant = variantsToUse[i];

        if (variant.salePrice < minPrice) {
            minPrice = variant.salePrice;
        }
        if (variant.salePrice > maxPrice) {
            maxPrice = variant.salePrice;
        }
        if (variant.regularPrice < minRegularPrice) {
            minRegularPrice = variant.regularPrice;
        }
        if (variant.regularPrice > maxRegularPrice) {
            maxRegularPrice = variant.regularPrice;
        }
    }

    // --------------------------------------------------------
    // STEP 5: Calculate discount
    // --------------------------------------------------------
    let maxDiscount = 0;
    for (let i = 0; i < variantsToUse.length; i++) {
        const variant = variantsToUse[i];
        if (variant.regularPrice > variant.salePrice) {
            const discount = Math.round(
                ((variant.regularPrice - variant.salePrice) / variant.regularPrice) * 100
            );
            if (discount > maxDiscount) {
                maxDiscount = discount;
            }
        }
    }

    // --------------------------------------------------------
    // STEP 6: Calculate total stock
    // --------------------------------------------------------
    let totalStock = 0;
    for (let i = 0; i < variantsToUse.length; i++) {
        const variant = variantsToUse[i];
        if (variant.sizes) {
            for (let j = 0; j < variant.sizes.length; j++) {
                totalStock += variant.sizes[j].stock || 0;
            }
        }
    }

    // --------------------------------------------------------
    // STEP 7: Prepare variants with offer integration
    // --------------------------------------------------------
    const categoryId = product.category?._id || product.category;
    const variantsData = [];
    
    for (let i = 0; i < variantsToUse.length; i++) {
        const variant = variantsToUse[i];

        let variantStock = 0;
        if (variant.sizes) {
            for (let j = 0; j < variant.sizes.length; j++) {
                variantStock += variant.sizes[j].stock || 0;
            }
        }

        const sizes = [];
        if (variant.sizes) {
            for (let j = 0; j < variant.sizes.length; j++) {
                const size = variant.sizes[j];
                sizes.push({
                    size: size.size,
                    stock: size.stock,
                    available: size.stock > 0
                });
            }
        }

        let discount = 0;
        if (variant.regularPrice > variant.salePrice) {
            discount = Math.round(
                ((variant.regularPrice - variant.salePrice) / variant.regularPrice) * 100
            );
        }

        // Apply offer to this variant
        const offerResult = await offerService.calculateBestPrice(variant.salePrice, categoryId);
        const finalPrice = offerResult.finalPrice;
        const offerDiscount = offerResult.discountPercentage;
        
        // Calculate total discount including offer
        let totalDiscount = discount;
        if (offerDiscount > 0) {
            totalDiscount = Math.round(
                ((variant.regularPrice - finalPrice) / variant.regularPrice) * 100
            );
        }

        variantsData.push({
            _id: variant._id,
            color: variant.color,
            salePrice: variant.salePrice,
            regularPrice: variant.regularPrice,
            finalPrice: finalPrice,
            discount: totalDiscount,
            baseDiscount: discount,
            offerDiscount: offerDiscount,
            hasOffer: offerDiscount > 0,
            appliedOffer: offerResult.appliedOffer,
            images: variant.images && variant.images.length > 0 ? variant.images : product.images,
            sizes: sizes,
            inStock: variantStock > 0,
            totalStock: variantStock
        });
    }
    
    // Recalculate min/max prices with offers
    const finalPrices = variantsData.map(v => v.finalPrice);
    const minFinalPrice = Math.min(...finalPrices);
    const maxFinalPrice = Math.max(...finalPrices);
    const hasAnyOffer = variantsData.some(v => v.hasOffer);

    // --------------------------------------------------------
    // STEP 8: Price range with offers
    // --------------------------------------------------------
    let priceRange = "";
    if (minFinalPrice === maxFinalPrice) {
        priceRange = `₹${minFinalPrice.toLocaleString()}`;
    } else {
        priceRange = `₹${minFinalPrice.toLocaleString()} - ₹${maxFinalPrice.toLocaleString()}`;
    }

    // --------------------------------------------------------
    // STEP 9: Create enhanced product
    // --------------------------------------------------------
    const enhancedProduct = {
        ...product,
        priceRange: priceRange,
        minPrice: minFinalPrice,
        maxPrice: maxFinalPrice,
        minRegularPrice: minRegularPrice,
        maxRegularPrice: maxRegularPrice,
        maxDiscount: maxDiscount,
        hasOffer: hasAnyOffer,
        inStock: totalStock > 0,
        totalStock: totalStock,
        variantsData: variantsData,
        breadcrumbs: [
            { name: "Home", url: "/user" },
            { name: "Products", url: "/products" },
            {
                name: product.category?.name || "Category",
                url: `/products?category=${product.category?.name}`
            },
            { name: product.name, url: "" }
        ]
    };

    // --------------------------------------------------------
    // STEP 10: Related products
    // --------------------------------------------------------
    let related = [];
    if (product.category) {
        related = await Product.find({
            category: product.category._id,
            isDeleted: false,
            isListed: true,
            _id: { $ne: id }
        })
            .limit(8)
            .lean();
    }

    // --------------------------------------------------------
    // STEP 11: Format related products
    // --------------------------------------------------------
    const relatedProducts = [];
    for (let i = 0; i < related.length; i++) {
        const relatedProduct = related[i];

        if (!relatedProduct.variants || relatedProduct.variants.length === 0) {
            continue;
        }

        let activeVariants = [];
        for (let j = 0; j < relatedProduct.variants.length; j++) {
            if (relatedProduct.variants[j].isActive) {
                activeVariants.push(relatedProduct.variants[j]);
            }
        }

        let variants = activeVariants;
        if (variants.length === 0) {
            variants = relatedProduct.variants;
        }

        let minPrice = variants[0].salePrice;
        for (let j = 0; j < variants.length; j++) {
            if (variants[j].salePrice < minPrice) {
                minPrice = variants[j].salePrice;
            }
        }

        relatedProducts.push({
            _id: relatedProduct._id,
            name: relatedProduct.name,
            image:
                relatedProduct.images && relatedProduct.images.length > 0
                    ? relatedProduct.images[0]
                    : null,
            price: minPrice,
            brand: relatedProduct.brand,
            product_type: relatedProduct.gender
                ? relatedProduct.gender.charAt(0).toUpperCase() + relatedProduct.gender.slice(1)
                : "Product"
        });
    }

    // --------------------------------------------------------
    // STEP 12: Return
    // --------------------------------------------------------
    return {
        product: enhancedProduct,
        related: relatedProducts
    };
};

// ============================================================
// 3. GET PRODUCT DETAIL WITH USER EXTRAS
// ============================================================
const getProductDetailWithExtras = async (productId, userId = null) => {
    // --------------------------------------------------------
    // STEP 1: Get basic product detail
    // --------------------------------------------------------
    const result = await getProductDetail(productId);
    const product = result.product;
    const related = result.related;

    // --------------------------------------------------------
    // STEP 2: Get user name
    // --------------------------------------------------------
    let name = "";
    if (userId) {
        const user = await User.findById(userId).select("firstName");
        if (user) {
            name = user.firstName;
        }
    }

    // --------------------------------------------------------
    // STEP 3: Get all images
    // --------------------------------------------------------
    const images = [];

    // Product images
    if (product.images) {
        for (let i = 0; i < product.images.length; i++) {
            const image = product.images[i];
            if (!images.includes(image)) {
                images.push(image);
            }
        }
    }

    // Variant images
    if (product.variantsData) {
        for (let i = 0; i < product.variantsData.length; i++) {
            const variant = product.variantsData[i];
            if (variant.images) {
                for (let j = 0; j < variant.images.length; j++) {
                    const image = variant.images[j];
                    if (!images.includes(image)) {
                        images.push(image);
                    }
                }
            }
        }
    }

    // --------------------------------------------------------
    // STEP 4: Get sizes and colors
    // --------------------------------------------------------
    const sizes = [];
    const colors = [];

    if (product.variantsData) {
        for (let i = 0; i < product.variantsData.length; i++) {
            const variant = product.variantsData[i];

            // Color
            if (variant.color && !colors.includes(variant.color)) {
                colors.push(variant.color);
            }

            // Sizes
            if (variant.sizes) {
                for (let j = 0; j < variant.sizes.length; j++) {
                    const size = variant.sizes[j].size;
                    if (size && !sizes.includes(size)) {
                        sizes.push(size);
                    }
                }
            }
        }
    }

    // --------------------------------------------------------
    // STEP 5: Sort sizes
    // --------------------------------------------------------
    sizes.sort((a, b) => {
        const numberA = parseFloat(a);
        const numberB = parseFloat(b);

        if (!isNaN(numberA) && !isNaN(numberB)) {
            return numberA - numberB;
        }

        return a.localeCompare(b);
    });

    // --------------------------------------------------------
    // STEP 6: Convert colors to objects
    // --------------------------------------------------------
    const colorObjects = [];
    for (let i = 0; i < colors.length; i++) {
        colorObjects.push({
            name: colors[i],
            hex: getColorHex(colors[i])
        });
    }

    // --------------------------------------------------------
    // STEP 7: Create size-color map
    // --------------------------------------------------------
    const sizeColorMap = {};

    if (product.variantsData) {
        for (let i = 0; i < product.variantsData.length; i++) {
            const variant = product.variantsData[i];

            if (!variant.sizes) {
                continue;
            }

            for (let j = 0; j < variant.sizes.length; j++) {
                const sizeObject = variant.sizes[j];
                const size = sizeObject.size;

                if (!sizeColorMap[size]) {
                    sizeColorMap[size] = [];
                }

                sizeColorMap[size].push({
                    color: variant.color,
                    images: variant.images || product.images || [],
                    stock: sizeObject.stock
                });
            }
        }
    }

    // --------------------------------------------------------
    // STEP 8: Create variations
    // --------------------------------------------------------
    const variations = [];

    if (product.variantsData) {
        for (let i = 0; i < product.variantsData.length; i++) {
            const variant = product.variantsData[i];

            if (!variant.sizes) {
                continue;
            }

            for (let j = 0; j < variant.sizes.length; j++) {
                const sizeObject = variant.sizes[j];

                variations.push({
                    _id: variant._id,
                    product_size: sizeObject.size,
                    product_color: variant.color,
                    stock_quantity: sizeObject.stock,
                    price: variant.salePrice,
                    images: variant.images || product.images || []
                });
            }
        }
    }

    // --------------------------------------------------------
    // STEP 9: Enhanced product
    // --------------------------------------------------------
    // Calculate if any variant has an active offer
    const hasActiveOffer = product.variantsData ? product.variantsData.some(v => v.hasOffer) : false;
    const maxOfferDiscount = hasActiveOffer 
        ? Math.max(...product.variantsData.filter(v => v.hasOffer).map(v => v.offerDiscount))
        : 0;
    
    // Get original price (before offer) - use regularPrice, not salePrice
    const originalMinPrice = product.variantsData && product.variantsData.length > 0
        ? Math.min(...product.variantsData.map(v => v.regularPrice))
        : product.minPrice;
    
    const finalProduct = {
        ...product,
        offerDiscount: hasActiveOffer ? maxOfferDiscount : 0, // Only show if there's an actual active offer
        price: product.minPrice || 0, // Final price after offer
        originalPrice: originalMinPrice || 0, // Original price before offer (regularPrice)
        product_category: product.category?.name || "",
        product_type: product.gender
            ? product.gender.charAt(0).toUpperCase() + product.gender.slice(1)
            : "Product"
    };

    // --------------------------------------------------------
    // STEP 10: Check wishlist
    // --------------------------------------------------------
    let isInWishlist = false;
    if (userId) {
        const wishlist = await Wishlist.findOne({
            userId: userId,
            products: product._id
        });
        if (wishlist) {
            isInWishlist = true;
        }
    }

    // --------------------------------------------------------
    // STEP 11: Get cart quantity
    // --------------------------------------------------------
    let currentCartQuantity = 0;
    if (userId) {
        const cart = await Cart.findOne({ userId: userId });
        if (cart && cart.items) {
            for (let i = 0; i < cart.items.length; i++) {
                const item = cart.items[i];
                if (item.productId && item.productId.toString() === product._id.toString()) {
                    currentCartQuantity += item.quantity;
                }
            }
        }
    }

    // --------------------------------------------------------
    // STEP 12: Return final response
    // --------------------------------------------------------
    return {
        product: finalProduct,
        relatedProducts: related,
        images: images,
        sizes: sizes,
        colors: colorObjects,
        sizeColorMap: sizeColorMap,
        variations: variations,
        isInWishlist: isInWishlist,
        currentCartQuantity: currentCartQuantity,
        cartCount: 0,
        wishlistCount: 0,
        name: name,
        query: {}
    };
};

// ============================================================
// HELPER FUNCTION
// ============================================================
function getColorHex(colorName) {
    const colorMap = {
        black: "#000000",
        white: "#FFFFFF",
        red: "#FF0000",
        blue: "#0000FF",
        green: "#008000",
        yellow: "#FFFF00",
        orange: "#FFA500",
        purple: "#800080",
        pink: "#FFC0CB",
        brown: "#A52A2A",
        gray: "#808080",
        grey: "#808080",
        navy: "#000080",
        beige: "#F5F5DC",
        tan: "#D2B48C",
        olive: "#808000",
        maroon: "#800000",
        teal: "#008080",
        cyan: "#00FFFF",
        magenta: "#FF00FF",
        silver: "#C0C0C0",
        gold: "#FFD700"
    };

    return colorMap[colorName.toLowerCase()] || "#CCCCCC";
}

// ============================================================
// EXPORT
// ============================================================
module.exports = {
    getProducts,
    getProductDetail,
    getProductDetailWithExtras
};
