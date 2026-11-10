
const salesReportService = require('../../services/admin/salesReportService');

// 1. RENDER SALES REPORT PAGE
// GET /admin/sales-report


const getSalesReportPage = async (req, res) => {
    try {
        res.render('admin/salesReport', {
            name: req.session.admin || 'Admin'
        });
    } catch (error) {
        console.error('Get sales report page error:', error);
        res.status(500).render('admin/500', {
            message: 'Failed to load sales report page'
        });
    }
};



// 2. GET SALES REPORT DATA (AJAX)
// GET /admin/sales-report/data


const getSalesReportData = async (req, res) => {
    try {
        const { filterType, startDate, endDate, page } = req.query;

        if (!filterType) {
            return res.json({
                success: false,
                message: 'Filter type is required'
            });
        }

        // Validate custom date range
        if (filterType === 'custom') {
            if (!startDate || !endDate) {
                return res.json({
                    success: false,
                    message: 'Both start date and end date are required for custom range'
                });
            }

            const start = new Date(startDate);
            const end = new Date(endDate);

            // Check if dates are valid
            if (isNaN(start.getTime()) || isNaN(end.getTime())) {
                return res.json({
                    success: false,
                    message: 'Invalid date format'
                });
            }

            // Check if end date is before start date
            if (end < start) {
                return res.json({
                    success: false,
                    message: 'End date cannot be earlier than start date'
                });
            }

            // Check if dates are in the future
            const now = new Date();
            now.setHours(23, 59, 59, 999);
            if (start > now || end > now) {
                return res.json({
                    success: false,
                    message: 'Cannot select future dates'
                });
            }
        }

        const result = await salesReportService.getSalesReportData({
            filterType,
            startDate,
            endDate,
            page: parseInt(page) || 1
        });

        return res.json(result);

    } catch (error) {
        console.error('Get sales report data error:', error);
        return res.status(500).json({
            success: false,
            message: 'Failed to generate report'
        });
    }
};



// 3. DOWNLOAD EXCEL REPORT
// GET /admin/sales-report/download/excel


const downloadExcel = async (req, res) => {
    try {
        const { filterType, startDate, endDate } = req.query;

        if (!filterType) {
            return res.status(400).send('Filter type is required');
        }

        // Validate custom date range
        if (filterType === 'custom') {
            if (!startDate || !endDate) {
                return res.status(400).send('Both start date and end date are required for custom range');
            }

            const start = new Date(startDate);
            const end = new Date(endDate);

            if (isNaN(start.getTime()) || isNaN(end.getTime())) {
                return res.status(400).send('Invalid date format');
            }

            if (end < start) {
                return res.status(400).send('End date cannot be earlier than start date');
            }

            const now = new Date();
            now.setHours(23, 59, 59, 999);
            if (start > now || end > now) {
                return res.status(400).send('Cannot select future dates');
            }
        }

        const workbook = await salesReportService.generateExcelReport({
            filterType,
            startDate,
            endDate
        });

        // Set headers for Excel download
        res.setHeader(
            'Content-Type',
            'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
        );
        res.setHeader(
            'Content-Disposition',
            `attachment; filename=sales-report-${filterType}-${Date.now()}.xlsx`
        );

        // Write workbook to response
        await workbook.xlsx.write(res);
        res.end();

    } catch (error) {
        console.error('Download Excel error:', error);
        res.status(500).send('Failed to generate Excel report');
    }
};


// =====================================================
// 4. DOWNLOAD PDF REPORT
// GET /admin/sales-report/download/pdf
// =====================================================

const downloadPDF = async (req, res) => {
    try {
        const { filterType, startDate, endDate } = req.query;

        if (!filterType) {
            return res.status(400).send('Filter type is required');
        }

        // Validate custom date range
        if (filterType === 'custom') {
            if (!startDate || !endDate) {
                return res.status(400).send('Both start date and end date are required for custom range');
            }

            const start = new Date(startDate);
            const end = new Date(endDate);

            if (isNaN(start.getTime()) || isNaN(end.getTime())) {
                return res.status(400).send('Invalid date format');
            }

            if (end < start) {
                return res.status(400).send('End date cannot be earlier than start date');
            }

            const now = new Date();
            now.setHours(23, 59, 59, 999);
            if (start > now || end > now) {
                return res.status(400).send('Cannot select future dates');
            }
        }

        const pdfBuffer = await salesReportService.generatePDFReport({
            filterType,
            startDate,
            endDate
        });

        // Set headers for PDF download
        res.setHeader('Content-Type', 'application/pdf');
        res.setHeader(
            'Content-Disposition',
            `attachment; filename=sales-report-${filterType}-${Date.now()}.pdf`
        );
        res.setHeader('Content-Length', pdfBuffer.length);

        // Send PDF buffer
        res.send(pdfBuffer);

    } catch (error) {
        console.error('Download PDF error:', error);
        res.status(500).send('Failed to generate PDF report');
    }
};



// =====================================================
// 5. GET SALES BREAKDOWN (AJAX)
// GET /admin/sales-report/breakdown
// =====================================================

const getSalesBreakdown = async (req, res) => {
    try {
        const { filterType, startDate, endDate } = req.query;

        if (!filterType) {
            return res.json({
                success: false,
                message: 'Filter type is required'
            });
        }

        // Validate custom date range
        if (filterType === 'custom') {
            if (!startDate || !endDate) {
                return res.json({
                    success: false,
                    message: 'Both start date and end date are required for custom range'
                });
            }

            const start = new Date(startDate);
            const end = new Date(endDate);

            if (isNaN(start.getTime()) || isNaN(end.getTime())) {
                return res.json({
                    success: false,
                    message: 'Invalid date format'
                });
            }

            if (end < start) {
                return res.json({
                    success: false,
                    message: 'End date cannot be earlier than start date'
                });
            }

            const now = new Date();
            now.setHours(23, 59, 59, 999);
            if (start > now || end > now) {
                return res.json({
                    success: false,
                    message: 'Cannot select future dates'
                });
            }
        }

        const result = await salesReportService.getSalesBreakdown({
            filterType,
            startDate,
            endDate
        });

        return res.json(result);

    } catch (error) {
        console.error('Get sales breakdown error:', error);
        return res.status(500).json({
            success: false,
            message: 'Failed to generate breakdown'
        });
    }
};


// Export all functions
module.exports = {
    getSalesReportPage,
    getSalesReportData,
    downloadExcel,
    downloadPDF,
    getSalesBreakdown
};
