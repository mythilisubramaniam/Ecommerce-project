
const Order = require('../../models/orderModel');
const PDFDocument = require("pdfkit");
const ExcelJS = require("exceljs");


// =====================================================
// 1. GET SALES REPORT DATA
// =====================================================

const getSalesReportData = async (query) => {
    try {
        const { filterType, startDate, endDate, page = 1, forDownload = false } = query;

        // Get date range based on filter type
        const { from, to } = getDateRange(filterType, startDate, endDate);

        // Match orders with delivered products
        const matchQuery = {
            products: { $elemMatch: { status: "DELIVERED" } },
            ordered_at: { $gte: from, $lte: to }
        };

        // Count total delivered orders
        const deliveredOrderCount = await Order.countDocuments(matchQuery);

        // Get orders (paginated or all)
        let orders;
        let pagination = {};

        if (forDownload) {
            // Get all orders for download
            orders = await Order.find(matchQuery)
                .populate("user_id", "firstName email")
                .sort({ ordered_at: -1 })
                .lean();
        } else {
            // Get paginated orders for display
            const limit = 10;
            const skip = (parseInt(page) - 1) * limit;
            const totalPages = Math.ceil(deliveredOrderCount / limit);

            orders = await Order.find(matchQuery)
                .populate("user_id", "firstName email")
                .sort({ ordered_at: -1 })
                .skip(skip)
                .limit(limit)
                .lean();

            pagination = {
                currentPage: parseInt(page),
                totalPages,
                deliveredOrderCount,
                hasNextPage: parseInt(page) < totalPages,
                hasPrevPage: parseInt(page) > 1,
                nextPage: parseInt(page) + 1,
                prevPage: parseInt(page) - 1
            };
        }

        // Calculate summary
        const summary = calculateSummary(orders, matchQuery);

        // Process orders for display
        const processedOrders = processOrders(orders);

        return {
            success: true,
            orders: processedOrders,
            summary: await summary,
            pagination
        };

    } catch (error) {
        console.error('Get sales report data error:', error);
        throw error;
    }
};


// =====================================================
// 2. HELPER: GET DATE RANGE
// =====================================================

const getDateRange = (filterType, startDate, endDate) => {
    const now = new Date();
    let from, to;

    switch (filterType) {
        case "daily":
            from = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 0, 0, 0, 0);
            to = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 23, 59, 59, 999);
            break;

        case "weekly":
            from = new Date(now);
            from.setDate(now.getDate() - 7);
            from.setHours(0, 0, 0, 0);
            to = new Date(now);
            to.setHours(23, 59, 59, 999);
            break;

        case "monthly":
            from = new Date(now.getFullYear(), now.getMonth(), 1, 0, 0, 0, 0);
            to = new Date(now.getFullYear(), now.getMonth() + 1, 0, 23, 59, 59, 999);
            break;

        case "yearly":
            from = new Date(now.getFullYear(), 0, 1, 0, 0, 0, 0);
            to = new Date(now.getFullYear(), 11, 31, 23, 59, 59, 999);
            break;

        case "custom":
            from = new Date(startDate);
            from.setHours(0, 0, 0, 0);
            to = new Date(endDate);
            to.setHours(23, 59, 59, 999);
            break;

        default:
            from = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 0, 0, 0, 0);
            to = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 23, 59, 59, 999);
    }

    return { from, to };
};


// =====================================================
// 3. HELPER: CALCULATE SUMMARY
// =====================================================

const calculateSummary = async (orders) => {
    let totalSalesCount = 0; // Count of delivered products
    let totalAmount = 0;
    let totalDiscount = 0;
    let totalCouponDeduction = 0;

    orders.forEach(order => {
        // Only count delivered products
        const deliveredProducts = order.products.filter(p => p.status === 'DELIVERED');
        totalSalesCount += deliveredProducts.length;

        let orderSubtotal = 0;
        let orderDiscount = 0;
        let orderCouponDiscount = 0;

        deliveredProducts.forEach(product => {
            orderSubtotal += product.price * product.quantity;

            // Product-level offer discount
            if (product.original_price && product.price) {
                orderDiscount += (product.original_price - product.price) * product.quantity;
            }

            // Use allocated coupon discount
            orderCouponDiscount += product.coupon_discount_allocated || 0;
        });

        // Calculate proportional shipping
        const totalProducts = order.products.length;
        const deliveredProductsCount = deliveredProducts.length;
        const deliveredRatio = deliveredProductsCount / totalProducts;
        const proportionalShipping = (order.shipping_charge || 0) * deliveredRatio;

        totalAmount += orderSubtotal + proportionalShipping - orderCouponDiscount;
        totalDiscount += orderDiscount;
        totalCouponDeduction += orderCouponDiscount;
    });

    return {
        totalSalesCount,
        totalAmount: Math.round(totalAmount),
        totalDiscount: Math.round(totalDiscount),
        totalCouponDeduction: Math.round(totalCouponDeduction)
    };
};


// =====================================================
// 4. HELPER: PROCESS ORDERS
// =====================================================

const processOrders = (orders) => {
    return orders.map(order => {
        const deliveredProducts = order.products.filter(p => p.status === 'DELIVERED');

        let orderSubtotal = 0;
        let orderOriginalTotal = 0;
        let orderDiscount = 0;
        let orderCouponDiscount = 0;

        deliveredProducts.forEach(product => {
            const originalPrice = product.original_price || product.price;
            const currentPrice = product.price;

            orderOriginalTotal += originalPrice * product.quantity;
            orderSubtotal += currentPrice * product.quantity;

            // Product-level offer discount
            if (originalPrice > currentPrice) {
                orderDiscount += (originalPrice - currentPrice) * product.quantity;
            }

            // Use allocated coupon discount
            orderCouponDiscount += product.coupon_discount_allocated || 0;
        });

        // Calculate proportional shipping
        const totalProducts = order.products.length;
        const deliveredProductsCount = deliveredProducts.length;
        const deliveredRatio = deliveredProductsCount / totalProducts;
        const proportionalShipping = (order.shipping_charge || 0) * deliveredRatio;
        const proportionalTotal = orderSubtotal + proportionalShipping - orderCouponDiscount;

        // Calculate discount percentages
        const offerDiscountPercentage = orderOriginalTotal > 0 ? Math.round((orderDiscount / orderOriginalTotal) * 100) : 0;
        const couponDiscountPercentage = orderSubtotal > 0 ? Math.round((orderCouponDiscount / orderSubtotal) * 100) : 0;
        const totalSavings = orderDiscount + orderCouponDiscount;
        const totalSavingsPercentage = orderOriginalTotal > 0 ? Math.round((totalSavings / orderOriginalTotal) * 100) : 0;

        return {
            ...order,
            deliveredProductsCount,
            original_total: Math.round(orderOriginalTotal),
            subtotal: Math.round(orderSubtotal),
            total: Math.round(proportionalTotal),
            coupon_discount: Math.round(orderCouponDiscount),
            shipping_charge: Math.round(proportionalShipping),
            product_discount: Math.round(orderDiscount),
            offer_discount_percentage: offerDiscountPercentage,
            coupon_discount_percentage: couponDiscountPercentage,
            total_savings: Math.round(totalSavings),
            total_savings_percentage: totalSavingsPercentage
        };
    });
};


// =====================================================
// 5. GENERATE PDF REPORT
// =====================================================

const generatePDFReport = async (query) => {
    try {
        // Get report data
        const data = await getSalesReportData({ ...query, forDownload: true });
        const { orders, summary } = data;

        return new Promise((resolve, reject) => {
            const doc = new PDFDocument({
                margin: 30,
                size: 'A4',
                layout: 'landscape',
                bufferPages: true
            });

            const buffers = [];
            doc.on('data', buffers.push.bind(buffers));
            doc.on('end', () => resolve(Buffer.concat(buffers)));
            doc.on('error', reject);

            // Title
            doc.fontSize(16).font('Helvetica-Bold').text("Sales Report", { align: "center" });
            doc.fontSize(10).font('Helvetica').text(`Filter: ${query.filterType}`, { align: "center" });
            doc.moveDown(0.5);

            // Summary
            const totalDiscount = summary.totalDiscount + summary.totalCouponDeduction;
            doc.fontSize(9).font('Helvetica-Bold')
                .text(`Delivered Products: ${summary.totalSalesCount} | Total Revenue: ₹${summary.totalAmount} | Total Discount: ₹${totalDiscount}`,
                    { align: 'center' });
            doc.moveDown(1);

            // Table
            const margin = 30;
            const pageWidth = doc.page.width - (2 * margin);
            const startX = margin;
            let currentY = doc.y;

            const columnWidths = [90, 70, 60, 40, 70, 70, 70, 70, 50, 70, 62];
            const headers = ["Order No", "Customer", "Date", "Items", "Original", "Offer", "Subtotal", "Coupon", "Ship", "Total", "Savings"];
            const rowHeight = 20;

            // Draw table header
            drawTableRow(doc, startX, currentY, headers, columnWidths, rowHeight, true);
            currentY += rowHeight;

            // Draw data rows
            orders.forEach(order => {
                if (currentY > doc.page.height - 100) {
                    doc.addPage({ layout: 'landscape' });
                    currentY = 50;
                    drawTableRow(doc, startX, currentY, headers, columnWidths, rowHeight, true);
                    currentY += rowHeight;
                }

                const customerName = order.user_id ? order.user_id.firstName : 'Guest';
                const orderDate = new Date(order.ordered_at).toLocaleDateString('en-IN', {
                    day: '2-digit',
                    month: '2-digit',
                    year: '2-digit'
                });

                const rowData = [
                    order.order_number,
                    customerName.substring(0, 9),
                    orderDate,
                    order.deliveredProductsCount.toString(),
                    `₹${order.original_total}`,
                    order.product_discount > 0 ? `-₹${order.product_discount}` : '-',
                    `₹${order.subtotal}`,
                    order.coupon_discount > 0 ? `-₹${order.coupon_discount}` : '-',
                    order.shipping_charge > 0 ? `₹${order.shipping_charge}` : 'FREE',
                    `₹${order.total}`,
                    order.total_savings > 0 ? `₹${order.total_savings}` : '-'
                ];

                drawTableRow(doc, startX, currentY, rowData, columnWidths, rowHeight, false);
                currentY += rowHeight;
            });

            // Footer
            doc.fontSize(7).font('Helvetica').fillColor('#666666');
            doc.text(`Generated on ${new Date().toLocaleString()}`, startX, doc.page.height - 40, {
                width: pageWidth,
                align: 'center'
            });

            doc.end();
        });

    } catch (error) {
        console.error('Generate PDF error:', error);
        throw error;
    }
};


// Helper: Draw table row
const drawTableRow = (doc, startX, y, data, columnWidths, rowHeight, isHeader) => {
    let x = startX;

    if (isHeader) {
        doc.rect(startX, y, columnWidths.reduce((a, b) => a + b, 0), rowHeight).fill('#f0f0f0');
    }

    data.forEach((cellData, i) => {
        doc.rect(x, y, columnWidths[i], rowHeight).stroke();

        if (isHeader) {
            doc.fontSize(8).font('Helvetica-Bold').fillColor('#000000');
        } else {
            doc.fontSize(7).font(i === 9 ? 'Helvetica-Bold' : 'Helvetica').fillColor('#000000');
        }

        let align = 'left';
        if (i === 2 || i === 3) align = 'center';
        if (i >= 4) align = 'right';

        const padding = 3;
        doc.text(cellData, x + padding, y + 6, {
            width: columnWidths[i] - (2 * padding),
            align: align,
            lineBreak: false
        });

        x += columnWidths[i];
    });
};


// =====================================================
// 6. GENERATE EXCEL REPORT
// =====================================================

const generateExcelReport = async (query) => {
    try {
        // Get report data
        const data = await getSalesReportData({ ...query, forDownload: true });
        const { orders, summary } = data;

        const workbook = new ExcelJS.Workbook();
        const sheet = workbook.addWorksheet("Sales Report");

        // Title
        sheet.mergeCells('A1:K1');
        const titleRow = sheet.getRow(1);
        titleRow.getCell(1).value = 'Sales Report';
        titleRow.getCell(1).font = { size: 18, bold: true };
        titleRow.getCell(1).alignment = { horizontal: 'center', vertical: 'middle' };
        titleRow.height = 30;

        // Filter
        sheet.mergeCells('A2:K2');
        const filterRow = sheet.getRow(2);
        filterRow.getCell(1).value = `Filter: ${query.filterType}`;
        filterRow.getCell(1).font = { size: 12 };
        filterRow.getCell(1).alignment = { horizontal: 'center' };
        filterRow.height = 20;

        // Summary
        const totalDiscount = summary.totalDiscount + summary.totalCouponDeduction;
        sheet.mergeCells('A4:K4');
        const summaryRow = sheet.getRow(4);
        summaryRow.getCell(1).value = `Delivered Products: ${summary.totalSalesCount}  |  Total Revenue: ₹${summary.totalAmount}  |  Total Discount: ₹${totalDiscount}`;
        summaryRow.getCell(1).font = { size: 11, bold: true };
        summaryRow.getCell(1).alignment = { horizontal: 'left', vertical: 'middle' };
        summaryRow.height = 25;

        // Headers
        const headerRow = sheet.getRow(6);
        headerRow.values = ['Order No', 'Customer', 'Date', 'Items', 'Original', 'Offer Disc.', 'Subtotal', 'Coupon Disc.', 'Shipping', 'Total', 'Savings'];
        headerRow.font = { bold: true, size: 10 };
        headerRow.alignment = { horizontal: 'center', vertical: 'middle' };
        headerRow.height = 20;
        headerRow.fill = {
            type: 'pattern',
            pattern: 'solid',
            fgColor: { argb: 'FFE8E8E8' }
        };

        // Column widths
        sheet.columns = [
            { width: 18 }, { width: 15 }, { width: 12 }, { width: 8 },
            { width: 12 }, { width: 12 }, { width: 12 }, { width: 12 },
            { width: 10 }, { width: 12 }, { width: 12 }
        ];

        // Data rows
        let rowNum = 7;
        orders.forEach(order => {
            const customerName = order.user_id ? order.user_id.firstName : 'Guest';
            const orderDate = new Date(order.ordered_at).toLocaleDateString('en-IN');

            const row = sheet.getRow(rowNum);
            row.values = [
                order.order_number,
                customerName,
                orderDate,
                order.deliveredProductsCount,
                `₹${order.original_total}`,
                order.product_discount > 0 ? `-₹${order.product_discount}` : '-',
                `₹${order.subtotal}`,
                order.coupon_discount > 0 ? `-₹${order.coupon_discount}` : '-',
                order.shipping_charge > 0 ? `₹${order.shipping_charge}` : 'FREE',
                `₹${order.total}`,
                order.total_savings > 0 ? `₹${order.total_savings}` : '-'
            ];

            row.alignment = { vertical: 'middle' };
            row.height = 18;

            // Borders
            row.eachCell((cell) => {
                cell.border = {
                    top: { style: 'thin' },
                    left: { style: 'thin' },
                    bottom: { style: 'thin' },
                    right: { style: 'thin' }
                };
            });

            rowNum++;
        });

        // Header borders
        headerRow.eachCell((cell) => {
            cell.border = {
                top: { style: 'thin' },
                left: { style: 'thin' },
                bottom: { style: 'thin' },
                right: { style: 'thin' }
            };
        });

        return workbook;

    } catch (error) {
        console.error('Generate Excel error:', error);
        throw error;
    }
};



// =====================================================
// ENHANCED: GET SALES BREAKDOWN
// =====================================================

/**
 * Get detailed sales breakdown with payment, category, and product analysis
 * @param {Object} query - Query parameters
 * @returns {Promise<Object>} Detailed breakdown data
 */
const getSalesBreakdown = async (query) => {
    try {
        const { filterType, startDate, endDate } = query;

        // Get date range
        const { from, to } = getDateRange(filterType, startDate, endDate);

        // Get all delivered orders
        const orders = await Order.find({
            products: { $elemMatch: { status: "DELIVERED" } },
            ordered_at: { $gte: from, $lte: to }
        })
        .populate("user_id", "firstName email")
        .populate({
            path: "products.product_id",
            populate: { path: "category" }
        })
        .lean();

        const breakdown = {
            summary: {
                totalOrders: orders.length,
                totalProducts: 0,
                grossRevenue: 0,
                offerDiscounts: 0,
                couponDiscounts: 0,
                shippingRevenue: 0,
                netRevenue: 0
            },
            paymentMethod: {
                COD: { count: 0, amount: 0, percentage: 0 },
                RAZORPAY: { count: 0, amount: 0, percentage: 0 },
                WALLET: { count: 0, amount: 0, percentage: 0 }
            },
            categories: {},
            topProducts: [],
            hourlyDistribution: Array(24).fill(0),
            dailyTrend: []
        };

        // Process each order
        orders.forEach(order => {
            const deliveredProducts = order.products.filter(p => p.status === 'DELIVERED');
            breakdown.summary.totalProducts += deliveredProducts.length;

            let orderGross = 0;
            let orderOfferDiscount = 0;
            let orderCouponDiscount = 0;

            deliveredProducts.forEach(product => {
                const originalPrice = product.original_price || product.price;
                const quantity = product.quantity;
                
                orderGross += originalPrice * quantity;
                orderOfferDiscount += (originalPrice - product.price) * quantity;
                orderCouponDiscount += product.coupon_discount_allocated || 0;

                // Category breakdown
                const category = product.product_id?.category?.category || 'Uncategorized';
                if (!breakdown.categories[category]) {
                    breakdown.categories[category] = {
                        count: 0,
                        revenue: 0,
                        products: []
                    };
                }
                breakdown.categories[category].count += quantity;
                breakdown.categories[category].revenue += product.price * quantity;

                // Product tracking
                const productName = product.product_id?.product_name || 'Unknown';
                const existing = breakdown.categories[category].products.find(p => p.name === productName);
                if (existing) {
                    existing.count += quantity;
                    existing.revenue += product.price * quantity;
                } else {
                    breakdown.categories[category].products.push({
                        name: productName,
                        count: quantity,
                        revenue: product.price * quantity
                    });
                }
            });

            // Proportional shipping
            const deliveredRatio = deliveredProducts.length / order.products.length;
            const shipping = (order.shipping_charge || 0) * deliveredRatio;
            const orderNet = (orderGross - orderOfferDiscount - orderCouponDiscount) + shipping;

            breakdown.summary.grossRevenue += orderGross;
            breakdown.summary.offerDiscounts += orderOfferDiscount;
            breakdown.summary.couponDiscounts += orderCouponDiscount;
            breakdown.summary.shippingRevenue += shipping;
            breakdown.summary.netRevenue += orderNet;

            // Payment method breakdown
            const paymentMethod = order.payment_method || 'COD';
            if (breakdown.paymentMethod[paymentMethod]) {
                breakdown.paymentMethod[paymentMethod].count += 1;
                breakdown.paymentMethod[paymentMethod].amount += orderNet;
            }

            // Hourly distribution
            const hour = new Date(order.ordered_at).getHours();
            breakdown.hourlyDistribution[hour] += orderNet;
        });

        // Calculate percentages for payment methods
        Object.keys(breakdown.paymentMethod).forEach(method => {
            const percentage = breakdown.summary.netRevenue > 0
                ? Math.round((breakdown.paymentMethod[method].amount / breakdown.summary.netRevenue) * 100)
                : 0;
            breakdown.paymentMethod[method].percentage = percentage;
            breakdown.paymentMethod[method].amount = Math.round(breakdown.paymentMethod[method].amount);
        });

        // Sort top products from all categories
        const allProducts = [];
        Object.values(breakdown.categories).forEach(cat => {
            allProducts.push(...cat.products);
        });
        breakdown.topProducts = allProducts
            .sort((a, b) => b.revenue - a.revenue)
            .slice(0, 10)
            .map(p => ({
                ...p,
                revenue: Math.round(p.revenue)
            }));

        // Round summary values
        breakdown.summary.grossRevenue = Math.round(breakdown.summary.grossRevenue);
        breakdown.summary.offerDiscounts = Math.round(breakdown.summary.offerDiscounts);
        breakdown.summary.couponDiscounts = Math.round(breakdown.summary.couponDiscounts);
        breakdown.summary.shippingRevenue = Math.round(breakdown.summary.shippingRevenue);
        breakdown.summary.netRevenue = Math.round(breakdown.summary.netRevenue);

        // Round category revenues
        Object.keys(breakdown.categories).forEach(cat => {
            breakdown.categories[cat].revenue = Math.round(breakdown.categories[cat].revenue);
        });

        return {
            success: true,
            breakdown,
            dateRange: { from, to },
            filterType
        };

    } catch (error) {
        console.error('[Sales Breakdown] Error:', error);
        throw new Error(`Failed to generate sales breakdown: ${error.message}`);
    }
};


// Export all functions
module.exports = {
    getSalesReportData,
    generatePDFReport,
    generateExcelReport,
    getSalesBreakdown
};
