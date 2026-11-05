
// REPORTS CONTROLLER
// Best selling reports


const reportsService = require("../../services/admin/reportsService");
const PDFDocument = require("pdfkit");
const ExcelJS = require("exceljs");


 // GET /admin/reports/best-selling
 // Display best selling reports page
 
const getBestSellingReportsPage = async (req, res) => {
    try {
        const result = await reportsService.getAllBestSellingReports();
        
        if (!result.success) {
            return res.status(500).render("admin/500", {
                message: result.message || "Failed to load reports"
            });
        }
        
        res.render("admin/bestSellingReports", {
            name: req.session.admin,
            products: result.data.products,
            categories: result.data.categories,
            brands: result.data.brands
        });
        
    } catch (error) {
        console.error("Get best selling reports page error:", error);
        res.status(500).render("admin/500", {
            message: "Failed to load reports"
        });
    }
};

/**
 * GET /admin/reports/best-selling/download/excel
 * Download Excel report
 */
const downloadBestSellingExcel = async (req, res) => {
    try {
        const result = await reportsService.getAllBestSellingReports();
        
        if (!result.success) {
            return res.status(500).send("Failed to generate report");
        }
        
        const workbook = new ExcelJS.Workbook();
        
        // Products Sheet
        const productsSheet = workbook.addWorksheet("Top 10 Products");
        productsSheet.columns = [
            { header: "Rank", key: "rank", width: 10 },
            { header: "Product Name", key: "productName", width: 30 },
            { header: "Quantity Sold", key: "totalQuantity", width: 15 },
            { header: "Revenue", key: "totalRevenue", width: 15 },
            { header: "Orders", key: "orderCount", width: 12 }
        ];
        
        result.data.products.forEach((product, index) => {
            productsSheet.addRow({
                rank: index + 1,
                productName: product.productName,
                totalQuantity: product.totalQuantity,
                totalRevenue: `₹${product.totalRevenue.toLocaleString()}`,
                orderCount: product.orderCount
            });
        });
        
        // Style header
        productsSheet.getRow(1).font = { bold: true };
        productsSheet.getRow(1).fill = {
            type: "pattern",
            pattern: "solid",
            fgColor: { argb: "FF4472C4" }
        };
        
        // Categories Sheet
        const categoriesSheet = workbook.addWorksheet("Top 10 Categories");
        categoriesSheet.columns = [
            { header: "Rank", key: "rank", width: 10 },
            { header: "Category Name", key: "categoryName", width: 30 },
            { header: "Quantity Sold", key: "totalQuantity", width: 15 },
            { header: "Revenue", key: "totalRevenue", width: 15 },
            { header: "Products", key: "productCount", width: 12 }
        ];
        
        result.data.categories.forEach((category, index) => {
            categoriesSheet.addRow({
                rank: index + 1,
                categoryName: category.categoryName,
                totalQuantity: category.totalQuantity,
                totalRevenue: `₹${category.totalRevenue.toLocaleString()}`,
                productCount: category.productCount
            });
        });
        
        categoriesSheet.getRow(1).font = { bold: true };
        categoriesSheet.getRow(1).fill = {
            type: "pattern",
            pattern: "solid",
            fgColor: { argb: "FF4472C4" }
        };
        
        // Brands Sheet
        const brandsSheet = workbook.addWorksheet("Top 10 Brands");
        brandsSheet.columns = [
            { header: "Rank", key: "rank", width: 10 },
            { header: "Brand Name", key: "brandName", width: 30 },
            { header: "Quantity Sold", key: "totalQuantity", width: 15 },
            { header: "Revenue", key: "totalRevenue", width: 15 },
            { header: "Products", key: "productCount", width: 12 }
        ];
        
        result.data.brands.forEach((brand, index) => {
            brandsSheet.addRow({
                rank: index + 1,
                brandName: brand.brandName,
                totalQuantity: brand.totalQuantity,
                totalRevenue: `₹${brand.totalRevenue.toLocaleString()}`,
                productCount: brand.productCount
            });
        });
        
        brandsSheet.getRow(1).font = { bold: true };
        brandsSheet.getRow(1).fill = {
            type: "pattern",
            pattern: "solid",
            fgColor: { argb: "FF4472C4" }
        };
        
        // Send file
        res.setHeader(
            "Content-Type",
            "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
        );
        res.setHeader(
            "Content-Disposition",
            `attachment; filename=best-selling-report-${Date.now()}.xlsx`
        );
        
        await workbook.xlsx.write(res);
        res.end();
        
    } catch (error) {
        console.error("Download best selling Excel error:", error);
        res.status(500).send("Failed to generate Excel report");
    }
};

/**
 * GET /admin/reports/best-selling/download/pdf
 * Download PDF report
 */
const downloadBestSellingPDF = async (req, res) => {
    try {
        const result = await reportsService.getAllBestSellingReports();
        
        if (!result.success) {
            return res.status(500).send("Failed to generate report");
        }
        
        const doc = new PDFDocument({ margin: 50 });
        
        res.setHeader("Content-Type", "application/pdf");
        res.setHeader(
            "Content-Disposition",
            `attachment; filename=best-selling-report-${Date.now()}.pdf`
        );
        
        doc.pipe(res);
        
        // Title
        doc.fontSize(20).text("Best Selling Report", { align: "center" });
        doc.moveDown();
        doc.fontSize(10).text(`Generated on: ${new Date().toLocaleDateString("en-GB")}`, {
            align: "center"
        });
        doc.moveDown(2);
        
        // Top 10 Products
        doc.fontSize(14).text("Top 10 Best Selling Products", { underline: true });
        doc.moveDown();
        
        if (result.data.products.length > 0) {
            result.data.products.forEach((product, index) => {
                doc.fontSize(10).text(
                    `${index + 1}. ${product.productName} - Sold: ${product.totalQuantity} | Revenue: ₹${product.totalRevenue.toLocaleString()}`
                );
            });
        } else {
            doc.fontSize(10).text("No data available");
        }
        
        doc.moveDown(2);
        
        // Top 10 Categories
        doc.fontSize(14).text("Top 10 Best Selling Categories", { underline: true });
        doc.moveDown();
        
        if (result.data.categories.length > 0) {
            result.data.categories.forEach((category, index) => {
                doc.fontSize(10).text(
                    `${index + 1}. ${category.categoryName} - Sold: ${category.totalQuantity} | Revenue: ₹${category.totalRevenue.toLocaleString()}`
                );
            });
        } else {
            doc.fontSize(10).text("No data available");
        }
        
        doc.moveDown(2);
        
        // Top 10 Brands
        doc.fontSize(14).text("Top 10 Best Selling Brands", { underline: true });
        doc.moveDown();
        
        if (result.data.brands.length > 0) {
            result.data.brands.forEach((brand, index) => {
                doc.fontSize(10).text(
                    `${index + 1}. ${brand.brandName} - Sold: ${brand.totalQuantity} | Revenue: ₹${brand.totalRevenue.toLocaleString()}`
                );
            });
        } else {
            doc.fontSize(10).text("No data available");
        }
        
        doc.end();
        
    } catch (error) {
        console.error("Download best selling PDF error:", error);
        res.status(500).send("Failed to generate PDF report");
    }
};

module.exports = {
    getBestSellingReportsPage,
    downloadBestSellingExcel,
    downloadBestSellingPDF
};
