// ============================================
// DASHBOARD SERVICE
// Admin analytics and statistics
// ============================================

const Order = require("../../models/orderModel");
const User = require("../../models/userModel");
const Product = require("../../models/productModel");

/**
 * Get dashboard statistics
 * @param {String} period - 'daily', 'weekly', 'monthly', 'yearly'
 * @returns {Object} Dashboard data
 */
const getDashboardStats = async (period = 'monthly') => {
    try {
        const now = new Date();
        let startDate = new Date();

        // Calculate date range based on period
        switch (period) {
            case 'daily':
                startDate.setHours(0, 0, 0, 0);
                break;
            case 'weekly':
                startDate.setDate(now.getDate() - 7);
                break;
            case 'monthly':
                startDate.setMonth(now.getMonth() - 1);
                break;
            case 'yearly':
                startDate.setFullYear(now.getFullYear() - 1);
                break;
            default:
                startDate.setMonth(now.getMonth() - 1);
        }

        // 1. Total Revenue
        const revenueData = await Order.aggregate([
            {
                $match: {
                    ordered_at: { $gte: startDate, $lte: now },
                    status: { $nin: ['CANCELLED'] }
                }
            },
            {
                $group: {
                    _id: null,
                    totalRevenue: { $sum: "$total" },
                    orderCount: { $sum: 1 }
                }
            }
        ]);

        const totalRevenue = revenueData.length > 0 ? revenueData[0].totalRevenue : 0;
        const totalOrders = revenueData.length > 0 ? revenueData[0].orderCount : 0;

        // 2. Total Users
        const totalUsers = await User.countDocuments({ isBlocked: false });
        const newUsers = await User.countDocuments({
            createdAt: { $gte: startDate, $lte: now }
        });

        // 3. Order Status Breakdown
        const orderStatus = await Order.aggregate([
            {
                $match: {
                    ordered_at: { $gte: startDate, $lte: now }
                }
            },
            {
                $group: {
                    _id: "$status",
                    count: { $sum: 1 }
                }
            }
        ]);

        // 4. Products with low stock (< 10)
        const lowStockCount = await Product.aggregate([
            { $unwind: "$variants" },
            { $unwind: "$variants.sizes" },
            {
                $match: {
                    "variants.sizes.stock": { $lt: 10 },
                    isDeleted: false
                }
            },
            {
                $group: {
                    _id: "$_id"
                }
            },
            {
                $count: "total"
            }
        ]);

        const lowStock = lowStockCount.length > 0 ? lowStockCount[0].total : 0;

        return {
            success: true,
            data: {
                totalRevenue: Math.round(totalRevenue),
                totalOrders,
                totalUsers,
                newUsers,
                lowStock,
                orderStatus,
                period
            }
        };
    } catch (error) {
        console.error("Get dashboard stats error:", error);
        return {
            success: false,
            message: "Failed to load dashboard statistics"
        };
    }
};

/**
 * Get revenue chart data
 * @param {String} period - 'monthly' or 'yearly'
 * @returns {Object} Chart data
 */
const getRevenueChartData = async (period = 'monthly') => {
    try {
        const now = new Date();
        let startDate = new Date();
        let groupBy = {};

        if (period === 'yearly') {
            // Last 12 months
            startDate.setFullYear(now.getFullYear() - 1);
            groupBy = {
                year: { $year: "$ordered_at" },
                month: { $month: "$ordered_at" }
            };
        } else {
            // Last 30 days
            startDate.setDate(now.getDate() - 30);
            groupBy = {
                year: { $year: "$ordered_at" },
                month: { $month: "$ordered_at" },
                day: { $dayOfMonth: "$ordered_at" }
            };
        }

        const revenueData = await Order.aggregate([
            {
                $match: {
                    ordered_at: { $gte: startDate, $lte: now },
                    status: { $nin: ['CANCELLED'] }
                }
            },
            {
                $group: {
                    _id: groupBy,
                    revenue: { $sum: "$total" },
                    orders: { $sum: 1 }
                }
            },
            {
                $sort: {
                    "_id.year": 1,
                    "_id.month": 1,
                    "_id.day": 1
                }
            }
        ]);

        // Format labels and data
        const labels = [];
        const revenues = [];
        const orders = [];

        for (const item of revenueData) {
            if (period === 'yearly') {
                const monthNames = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 
                                   'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
                labels.push(monthNames[item._id.month - 1]);
            } else {
                labels.push(`${item._id.day}/${item._id.month}`);
            }
            revenues.push(Math.round(item.revenue));
            orders.push(item.orders);
        }

        return {
            success: true,
            data: {
                labels,
                revenues,
                orders
            }
        };
    } catch (error) {
        console.error("Get revenue chart data error:", error);
        return {
            success: false,
            message: "Failed to load chart data"
        };
    }
};

/**
 * Get top selling products
 * @param {Number} limit - Number of products to return
 * @returns {Object} Top products
 */
const getTopProducts = async (limit = 5) => {
    try {
        const topProducts = await Order.aggregate([
            {
                $match: {
                    status: { $nin: ['CANCELLED'] }
                }
            },
            {
                $unwind: "$products"
            },
            {
                $match: {
                    "products.status": "DELIVERED"
                }
            },
            {
                $group: {
                    _id: "$products.name",
                    totalQuantity: { $sum: "$products.quantity" },
                    totalRevenue: { $sum: { $multiply: ["$products.price", "$products.quantity"] } }
                }
            },
            {
                $sort: { totalQuantity: -1 }
            },
            {
                $limit: limit
            }
        ]);

        return {
            success: true,
            data: topProducts
        };
    } catch (error) {
        console.error("Get top products error:", error);
        return {
            success: false,
            data: []
        };
    }
};

module.exports = {
    getDashboardStats,
    getRevenueChartData,
    getTopProducts
};
