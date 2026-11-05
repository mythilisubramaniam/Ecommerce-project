// ============================================
// DASHBOARD CONTROLLER
// Admin dashboard with analytics
// ============================================

const dashboardService = require("../../services/admin/dashboardService");

/**
 * GET /admin/dashboard
 * Display admin dashboard
 */
const getDashboard = async (req, res) => {
    try {
        const period = req.query.period || 'monthly';
        
        // Get dashboard statistics
        const statsResult = await dashboardService.getDashboardStats(period);
        
        // Get chart data
        const chartResult = await dashboardService.getRevenueChartData(period);
        
        // Get top products
        const topProductsResult = await dashboardService.getTopProducts(5);
        
        if (!statsResult.success) {
            return res.status(500).render("admin/500", {
                message: statsResult.message || "Failed to load dashboard"
            });
        }
        
        res.render("admin/dashboard", {
            name: req.session.admin,
            stats: statsResult.data,
            chartData: chartResult.data || { labels: [], revenues: [], orders: [] },
            topProducts: topProductsResult.data || [],
            selectedPeriod: period
        });
        
    } catch (error) {
        console.error("Dashboard error:", error);
        res.status(500).render("admin/500", {
            message: "Failed to load dashboard"
        });
    }
};

/**
 * GET /admin/dashboard/chart-data
 * Get chart data via API
 */
const getChartData = async (req, res) => {
    try {
        const period = req.query.period || 'monthly';
        
        const result = await dashboardService.getRevenueChartData(period);
        
        if (!result.success) {
            return res.status(500).json({
                success: false,
                message: result.message
            });
        }
        
        res.json({
            success: true,
            data: result.data
        });
        
    } catch (error) {
        console.error("Get chart data error:", error);
        res.status(500).json({
            success: false,
            message: "Failed to load chart data"
        });
    }
};

module.exports = {
    getDashboard,
    getChartData
};
