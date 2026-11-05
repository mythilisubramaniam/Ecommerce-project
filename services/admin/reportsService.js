const Order = require("../../models/orderModel");
const Product = require("../../models/productModel");

/**
 * Get best selling products - Simple JavaScript version
 */
const getBestSellingProducts = async (limit = 10) => {
    try {
        const orders = await Order.find({ status: { $nin: ['CANCELLED'] } });
        const productStats = {};

        for (const order of orders) {
            for (const item of order.products) {
                if (item.status === 'DELIVERED') {
                    if (!productStats[item.name]) {
                        productStats[item.name] = { totalQuantity: 0, totalRevenue: 0, orderCount: 0 };
                    }
                    productStats[item.name].totalQuantity += item.quantity;
                    productStats[item.name].totalRevenue += item.price * item.quantity;
                    productStats[item.name].orderCount += 1;
                }
            }
        }

        let result = Object.entries(productStats).map(([name, stats]) => ({
            productName: name,
            totalQuantity: stats.totalQuantity,
            totalRevenue: Math.round(stats.totalRevenue),
            orderCount: stats.orderCount
        }));

        result.sort((a, b) => b.totalQuantity - a.totalQuantity);
        result = result.slice(0, limit);

        return { success: true, data: result };
    } catch (error) {
        console.error("Get best selling products error:", error);
        return { success: false, message: "Failed to fetch best selling products", data: [] };
    }
};

/**
 * Get best selling categories - Simple JavaScript version
 */
const getBestSellingCategories = async (limit = 10) => {
    try {
        const orders = await Order.find({ status: { $nin: ['CANCELLED'] } });
        const products = await Product.find({}).populate('category', 'name');

        const productCategoryMap = {};
        for (const product of products) {
            if (product.category && product.category.name) {
                productCategoryMap[product.name] = product.category.name;
            }
        }

        const categoryStats = {};
        for (const order of orders) {
            for (const item of order.products) {
                if (item.status === 'DELIVERED') {
                    const categoryName = productCategoryMap[item.name];
                    if (categoryName) {
                        if (!categoryStats[categoryName]) {
                            categoryStats[categoryName] = { totalQuantity: 0, totalRevenue: 0, productCount: 0 };
                        }
                        categoryStats[categoryName].totalQuantity += item.quantity;
                        categoryStats[categoryName].totalRevenue += item.price * item.quantity;
                        categoryStats[categoryName].productCount += 1;
                    }
                }
            }
        }

        let result = Object.entries(categoryStats).map(([name, stats]) => ({
            categoryName: name,
            totalQuantity: stats.totalQuantity,
            totalRevenue: Math.round(stats.totalRevenue),
            productCount: stats.productCount
        }));

        result.sort((a, b) => b.totalQuantity - a.totalQuantity);
        result = result.slice(0, limit);

        return { success: true, data: result };
    } catch (error) {
        console.error("Get best selling categories error:", error);
        return { success: false, message: "Failed to fetch best selling categories", data: [] };
    }
};

/**
 * Get best selling brands - Simple JavaScript version
 */
const getBestSellingBrands = async (limit = 10) => {
    try {
        const orders = await Order.find({ status: { $nin: ['CANCELLED'] } });
        const products = await Product.find({}).select('name brand');

        const productBrandMap = {};
        for (const product of products) {
            if (product.brand) productBrandMap[product.name] = product.brand;
        }

        const brandStats = {};
        for (const order of orders) {
            for (const item of order.products) {
                if (item.status === 'DELIVERED') {
                    const brandName = productBrandMap[item.name];
                    if (brandName) {
                        if (!brandStats[brandName]) {
                            brandStats[brandName] = { totalQuantity: 0, totalRevenue: 0, productCount: 0 };
                        }
                        brandStats[brandName].totalQuantity += item.quantity;
                        brandStats[brandName].totalRevenue += item.price * item.quantity;
                        brandStats[brandName].productCount += 1;
                    }
                }
            }
        }

        let result = Object.entries(brandStats).map(([name, stats]) => ({
            brandName: name,
            totalQuantity: stats.totalQuantity,
            totalRevenue: Math.round(stats.totalRevenue),
            productCount: stats.productCount
        }));

        result.sort((a, b) => b.totalQuantity - a.totalQuantity);
        result = result.slice(0, limit);

        return { success: true, data: result };
    } catch (error) {
        console.error("Get best selling brands error:", error);
        return { success: false, message: "Failed to fetch best selling brands", data: [] };
    }
};

const getAllBestSellingReports = async () => {
    try {
        const [products, categories, brands] = await Promise.all([
            getBestSellingProducts(10),
            getBestSellingCategories(10),
            getBestSellingBrands(10)
        ]);

        return {
            success: true,
            data: { products: products.data, categories: categories.data, brands: brands.data }
        };
    } catch (error) {
        console.error("Get all best selling reports error:", error);
        return {
            success: false,
            message: "Failed to fetch reports",
            data: { products: [], categories: [], brands: [] }
        };
    }
};

module.exports = { getBestSellingProducts, getBestSellingCategories, getBestSellingBrands, getAllBestSellingReports };
