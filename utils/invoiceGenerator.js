const PDFDocument = require('pdfkit');
const { formatDate } = require('./dateFormatter');

/**
 * Generate professional PDF invoice
 * @param {Object} order - Order document with all details
 * @returns {Promise<Buffer>} PDF buffer
 */
const generateInvoicePDF = (order) => {
    return new Promise((resolve, reject) => {
        try {
            const doc = new PDFDocument({ 
                size: 'A4',
                margins: { top: 50, bottom: 50, left: 50, right: 50 }
            });

            const chunks = [];
            doc.on('data', chunk => chunks.push(chunk));
            doc.on('end', () => resolve(Buffer.concat(chunks)));
            doc.on('error', reject);

            // Colors
            const primaryColor = '#2c3e50';
            const accentColor = '#3498db';
            const textColor = '#34495e';
            const lightGray = '#ecf0f1';
            const successGreen = '#27ae60';
            const dangerRed = '#e74c3c';

            let yPos = 50;

            // =====================================
            // HEADER - Company Logo & Title
            // =====================================
            doc.fontSize(28)
               .fillColor(primaryColor)
               .font('Helvetica-Bold')
               .text('NextStep', 50, yPos);
            
            doc.fontSize(10)
               .fillColor(textColor)
               .font('Helvetica')
               .text('Premium Footwear Store', 50, yPos + 32);

            // Invoice Title (Right side)
            doc.fontSize(24)
               .fillColor(accentColor)
               .font('Helvetica-Bold')
               .text('INVOICE', 400, yPos, { align: 'right' });

            yPos += 60;

            // Horizontal line
            doc.moveTo(50, yPos)
               .lineTo(545, yPos)
               .strokeColor(lightGray)
               .lineWidth(2)
               .stroke();

            yPos += 20;

            // =====================================
            // ORDER & CUSTOMER INFO (Two Columns)
            // =====================================
            const leftCol = 50;
            const rightCol = 320;

            // Left Column - Order Details
            doc.fontSize(10)
               .fillColor(textColor)
               .font('Helvetica-Bold')
               .text('Order Details', leftCol, yPos);

            yPos += 15;

            doc.fontSize(9)
               .font('Helvetica')
               .fillColor(textColor)
               .text(`Order Number:`, leftCol, yPos)
               .font('Helvetica-Bold')
               .text(order.order_number, leftCol + 80, yPos);

            yPos += 15;

            doc.font('Helvetica')
               .text(`Order Date:`, leftCol, yPos)
               .font('Helvetica-Bold')
               .text(formatDate(order.createdAt), leftCol + 80, yPos);

            yPos += 15;

            doc.font('Helvetica')
               .fillColor(textColor)
               .text(`Order Status:`, leftCol, yPos);
            
            // Color-coded order status
            const orderStatusColor = 
                order.status === 'DELIVERED' ? successGreen :
                order.status === 'CANCELLED' ? dangerRed :
                order.status === 'SHIPPED' || order.status === 'OUT_FOR_DELIVERY' ? accentColor :
                order.status === 'RETURNED' ? dangerRed :
                textColor;
            
            doc.font('Helvetica-Bold')
               .fillColor(orderStatusColor)
               .text(order.status, leftCol + 80, yPos);
            
            // Reset color
            doc.fillColor(textColor);

            // Right Column - Customer Details
            const customerYPos = yPos - 45; // Align with order details start

            if (order.user_id) {
                doc.fontSize(10)
                   .fillColor(textColor)
                   .font('Helvetica-Bold')
                   .text('Customer Details', rightCol, customerYPos);

                doc.fontSize(9)
                   .font('Helvetica')
                   .text(`${order.user_id.firstName} ${order.user_id.lastName}`, rightCol, customerYPos + 15)
                   .text(order.user_id.email, rightCol, customerYPos + 30);
            }

            yPos += 30;

            // =====================================
            // SHIPPING ADDRESS
            // =====================================
            if (order.shipping_address) {
                doc.fontSize(10)
                   .fillColor(textColor)
                   .font('Helvetica-Bold')
                   .text('Shipping Address', leftCol, yPos);

                yPos += 15;

                doc.fontSize(9)
                   .font('Helvetica')
                   .fillColor(textColor);

                const addr = order.shipping_address;
                doc.text(addr.name, leftCol, yPos);
                yPos += 12;
                
                const addressLine1 = `${addr.house_number || ''} ${addr.street || ''}`.trim();
                if (addressLine1) {
                    doc.text(addressLine1, leftCol, yPos);
                    yPos += 12;
                }

                if (addr.locality) {
                    doc.text(addr.locality, leftCol, yPos);
                    yPos += 12;
                }

                doc.text(`${addr.city}, ${addr.state} - ${addr.pincode}`, leftCol, yPos);
                yPos += 12;
                doc.text(`Phone: ${addr.phone_number}`, leftCol, yPos);
                yPos += 20;
            }

            // =====================================
            // PRODUCTS TABLE
            // =====================================
            yPos += 10;

            // Table Header Background
            doc.rect(50, yPos, 495, 25)
               .fillColor(lightGray)
               .fill();

            // Table Headers
            doc.fontSize(9)
               .fillColor(primaryColor)
               .font('Helvetica-Bold');

            const tableTop = yPos + 8;
            doc.text('Product', 60, tableTop, { width: 160 })
               .text('Status', 230, tableTop, { width: 60 })
               .text('Qty', 300, tableTop, { width: 30 })
               .text('Original', 340, tableTop, { width: 60, align: 'right' })
               .text('Discount', 410, tableTop, { width: 60, align: 'right' })
               .text('Price', 480, tableTop, { width: 55, align: 'right' });

            yPos += 25;

            // Table Content
            doc.font('Helvetica')
               .fontSize(9)
               .fillColor(textColor);

            let productsSubtotal = 0;
            let totalOfferDiscount = 0;
            let totalCouponAllocated = 0;

            for (const product of order.products) {
                // Skip cancelled/returned products from amount calculation
                const isActiveProduct = product.status !== 'CANCELLED' && product.status !== 'RETURNED';
                
                // Check if we need a new page
                if (yPos > 700) {
                    doc.addPage();
                    yPos = 50;
                }

                const itemOriginalTotal = (product.original_price || product.price) * product.quantity;
                const itemFinalTotal = product.price * product.quantity;
                const itemDiscount = itemOriginalTotal - itemFinalTotal;

                if (isActiveProduct) {
                    productsSubtotal += itemFinalTotal;
                    totalOfferDiscount += itemDiscount;
                    totalCouponAllocated += (product.coupon_discount_allocated || 0);
                }

                // Product Name with Size
                const productNameY = yPos;
                doc.text(product.name, 60, productNameY, { width: 160, ellipsis: true });

                // Show size and color below name
                if (product.size || product.color) {
                    doc.fontSize(7)
                       .fillColor('#7f8c8d');
                    
                    let sizeColorText = '';
                    if (product.size) sizeColorText += product.size;
                    if (product.color) {
                        if (sizeColorText) sizeColorText += ' | ';
                        sizeColorText += product.color;
                    }
                    
                    doc.text(sizeColorText, 60, productNameY + 10, { width: 160 });
                    doc.fontSize(9).fillColor(textColor);
                }

                // Product Status (dedicated column)
                const statusColor = 
                    product.status === 'DELIVERED' ? successGreen :
                    product.status === 'CANCELLED' || product.status === 'RETURNED' ? dangerRed :
                    product.status === 'SHIPPED' || product.status === 'OUT_FOR_DELIVERY' ? accentColor :
                    '#27ae60';
                
                doc.fontSize(8)
                   .fillColor(statusColor)
                   .font('Helvetica-Bold')
                   .text(product.status, 230, productNameY, { width: 60 })
                   .font('Helvetica')
                   .fontSize(9)
                   .fillColor(textColor);

                // Quantity
                doc.text(product.quantity.toString(), 300, yPos, { width: 30 });

                // Original Price (use original_price if available, otherwise calculate from discount)
                let displayOriginalPrice = product.original_price;
                if (!displayOriginalPrice && product.discount_percentage > 0) {
                    // Reverse calculate: if price is after discount, original = price / (1 - discount%)
                    displayOriginalPrice = Math.round(product.price / (1 - product.discount_percentage / 100));
                } else if (!displayOriginalPrice) {
                    displayOriginalPrice = product.price;
                }
                
                doc.text(`₹${Math.round(displayOriginalPrice)}`, 340, yPos, { width: 60, align: 'right' });

                // Discount %
                if (product.discount_percentage > 0) {
                    doc.fillColor(dangerRed)
                       .text(`-${product.discount_percentage}%`, 410, yPos, { width: 60, align: 'right' })
                       .fillColor(textColor);
                } else {
                    doc.text('-', 410, yPos, { width: 60, align: 'right' });
                }

                // Final Price (strikethrough if cancelled/returned)
                if (isActiveProduct) {
                    doc.font('Helvetica-Bold')
                       .text(`₹${itemFinalTotal.toFixed(0)}`, 480, yPos, { width: 55, align: 'right' })
                       .font('Helvetica');
                } else {
                    // Show strikethrough for cancelled/returned
                    doc.font('Helvetica')
                       .fillColor('#95a5a6')
                       .text(`₹${itemFinalTotal.toFixed(0)}`, 480, yPos, { width: 55, align: 'right', strike: true })
                       .fillColor(textColor)
                       .font('Helvetica');
                }

                yPos += 30;

                // Coupon discount allocated (if any and active)
                if (isActiveProduct && product.coupon_discount_allocated > 0) {
                    doc.fontSize(7)
                       .fillColor(successGreen)
                       .text(`Coupon discount: -₹${product.coupon_discount_allocated}`, 60, yPos - 18, { width: 180 })
                       .fontSize(9)
                       .fillColor(textColor);
                }

                // Cancellation/Return details
                if (product.status === 'CANCELLED' && product.cancellation_reason) {
                    doc.fontSize(7)
                       .fillColor(dangerRed)
                       .text(`Reason: ${product.cancellation_reason}`, 60, yPos - 15, { width: 200 })
                       .fontSize(9)
                       .fillColor(textColor);
                } else if (product.status === 'RETURNED' && product.return_details?.reason) {
                    doc.fontSize(7)
                       .fillColor(dangerRed)
                       .text(`Return Reason: ${product.return_details.reason}`, 60, yPos - 15, { width: 200 })
                       .fontSize(9)
                       .fillColor(textColor);
                }

                // Separator line
                doc.moveTo(50, yPos)
                   .lineTo(545, yPos)
                   .strokeColor('#dfe6e9')
                   .lineWidth(0.5)
                   .stroke();

                yPos += 5;
            }

            yPos += 15;

            // =====================================
            // PRICE BREAKDOWN
            // =====================================
            const summaryX = 350;
            const valueX = 480;
            const lineHeight = 18;

            doc.fontSize(10)
               .font('Helvetica')
               .fillColor(textColor);

            // Calculate amounts for display
            const displaySubtotal = productsSubtotal; // Sum of active product prices (after offers)
            const displayShipping = order.shipping_charge || 0;
            
            // Recalculate coupon for active products only
            let displayCoupon = totalCouponAllocated; // Sum of coupon allocated to active products only
            
            const displayTotal = displaySubtotal + displayShipping - displayCoupon;

            // Show original amounts if there are cancelled items
            const hasCancelledItems = order.products.some(p => 
                p.status === 'CANCELLED' || p.status === 'RETURNED'
            );

            if (hasCancelledItems) {
                // Calculate original totals (including cancelled)
                let originalSubtotal = 0;
                let originalCoupon = 0;
                
                for (const product of order.products) {
                    originalSubtotal += product.price * product.quantity;
                    originalCoupon += (product.coupon_discount_allocated || 0);
                }

                doc.fontSize(9)
                   .fillColor('#95a5a6')
                   .text('Original Subtotal:', summaryX, yPos)
                   .text(`₹${Math.round(originalSubtotal)}`, valueX, yPos, { width: 55, align: 'right' });
                yPos += lineHeight;

                if (originalCoupon > 0) {
                    doc.text('Original Coupon:', summaryX, yPos)
                       .text(`-₹${Math.round(originalCoupon)}`, valueX, yPos, { width: 55, align: 'right' });
                    yPos += lineHeight;
                }

                // Show cancelled amount
                const cancelledAmount = originalSubtotal - displaySubtotal;
                if (cancelledAmount > 0) {
                    doc.fillColor(dangerRed)
                       .text('Cancelled Amount:', summaryX, yPos)
                       .text(`-₹${Math.round(cancelledAmount)}`, valueX, yPos, { width: 55, align: 'right' });
                    yPos += lineHeight;
                }

                // Separator
                yPos += 5;
                doc.moveTo(summaryX, yPos)
                   .lineTo(545, yPos)
                   .strokeColor('#dfe6e9')
                   .lineWidth(0.5)
                   .stroke();
                yPos += 10;

                doc.fontSize(10)
                   .fillColor(textColor)
                   .font('Helvetica-Bold')
                   .text('Current Amounts:', summaryX, yPos);
                yPos += lineHeight;
                doc.font('Helvetica');
            }

            // Current Subtotal (after cancellations)
            doc.fontSize(10)
               .fillColor(textColor)
               .text('Subtotal:', summaryX, yPos)
               .text(`₹${Math.round(displaySubtotal)}`, valueX, yPos, { width: 55, align: 'right' });
            yPos += lineHeight;

            // Show offer discount if any (for information only)
            if (totalOfferDiscount > 0) {
                doc.fillColor('#95a5a6')
                   .fontSize(8)
                   .text(`(Offer savings: ₹${Math.round(totalOfferDiscount)})`, summaryX, yPos)
                   .fontSize(10)
                   .fillColor(textColor);
                yPos += 15;
            }

            // Shipping Charge
            doc.text('Shipping:', summaryX, yPos);
            if (displayShipping === 0) {
                doc.fillColor(successGreen)
                   .text('FREE', valueX, yPos, { width: 55, align: 'right' })
                   .fillColor(textColor);
            } else {
                doc.text(`₹${Math.round(displayShipping)}`, valueX, yPos, { width: 55, align: 'right' });
            }
            yPos += lineHeight;

            // Coupon Discount (for active products only)
            if (displayCoupon > 0) {
                doc.fillColor(successGreen)
                   .text('Coupon Discount:', summaryX, yPos);
                
                if (order.applied_coupon_code) {
                    doc.fontSize(7)
                       .text(`(${order.applied_coupon_code})`, summaryX + 90, yPos + 2);
                    doc.fontSize(10);
                }
                
                doc.text(`-₹${Math.round(displayCoupon)}`, valueX, yPos, { width: 55, align: 'right' })
                   .fillColor(textColor);
                yPos += lineHeight;
            }

            // Line above total
            yPos += 5;
            doc.moveTo(summaryX, yPos)
               .lineTo(545, yPos)
               .strokeColor(primaryColor)
               .lineWidth(1)
               .stroke();
            yPos += 10;

            // TOTAL AMOUNT (calculated from active products)
            doc.fontSize(12)
               .font('Helvetica-Bold')
               .fillColor(primaryColor)
               .text('Final Total:', summaryX, yPos)
               .fontSize(14)
               .fillColor(accentColor)
               .text(`₹${Math.round(displayTotal)}`, valueX - 10, yPos, { width: 65, align: 'right' });

            yPos += 35;

            // =====================================
            // CANCELLATION/REFUND INFO
            // =====================================
            const cancelledProducts = order.products.filter(p => 
                p.status === 'CANCELLED' || p.status === 'RETURNED'
            );

            if (cancelledProducts.length > 0) {
                // Check if we need space
                if (yPos > 680) {
                    doc.addPage();
                    yPos = 50;
                }

                doc.fontSize(10)
                   .fillColor(textColor)
                   .font('Helvetica-Bold')
                   .text('Cancellation Details', 50, yPos);

                yPos += 15;

                let totalRefund = 0;

                for (const product of cancelledProducts) {
                    const refundAmount = (product.price * product.quantity) - (product.coupon_discount_allocated || 0);
                    totalRefund += refundAmount;

                    doc.fontSize(9)
                       .font('Helvetica')
                       .fillColor(textColor)
                       .text(`${product.name}`, 50, yPos, { width: 250 });
                    
                    doc.fillColor(dangerRed)
                       .text(`Refunded: ₹${Math.round(refundAmount)}`, 310, yPos);
                    
                    yPos += 12;

                    doc.fontSize(8)
                       .fillColor('#7f8c8d')
                       .text(`(Product price ₹${product.price * product.quantity} - Coupon ₹${product.coupon_discount_allocated || 0})`, 50, yPos);
                    
                    yPos += 18;
                    doc.fillColor(textColor).fontSize(9);
                }

                // Total refund
                if (totalRefund > 0) {
                    yPos += 5;
                    doc.moveTo(50, yPos)
                       .lineTo(545, yPos)
                       .strokeColor('#dfe6e9')
                       .lineWidth(0.5)
                       .stroke();
                    yPos += 10;

                    doc.fontSize(10)
                       .font('Helvetica-Bold')
                       .fillColor(primaryColor)
                       .text('Total Refunded to Wallet:', 50, yPos)
                       .fillColor(dangerRed)
                       .text(`₹${Math.round(totalRefund)}`, 310, yPos);
                    
                    yPos += 20;
                }

                doc.fontSize(8)
                   .fillColor('#95a5a6')
                   .font('Helvetica-Oblique')
                   .text('* Cancelled items are refunded to your wallet within 24-48 hours.', 50, yPos, { width: 495 });

                yPos += 25;
            }

            // =====================================
            // PAYMENT DETAILS
            // =====================================
            doc.fontSize(10)
               .fillColor(textColor)
               .font('Helvetica-Bold')
               .text('Payment Details', 50, yPos);

            yPos += 15;

            doc.fontSize(9)
               .font('Helvetica')
               .text(`Payment Method: `, 50, yPos)
               .font('Helvetica-Bold')
               .text(order.payment_method, 150, yPos);

            yPos += 15;

            doc.font('Helvetica')
               .text(`Payment Status: `, 50, yPos)
               .font('Helvetica-Bold')
               .fillColor(order.payment_status === 'COMPLETED' ? successGreen : 
                         order.payment_status === 'PENDING' ? accentColor : dangerRed)
               .text(order.payment_status, 150, yPos);

            yPos += 15;

            if (order.razorpay && order.razorpay.payment_id) {
                doc.font('Helvetica')
                   .fillColor(textColor)
                   .text(`Transaction ID: `, 50, yPos)
                   .font('Helvetica-Bold')
                   .text(order.razorpay.payment_id, 150, yPos);
                yPos += 15;
            }

            if (order.estimated_delivery_date) {
                doc.font('Helvetica')
                   .fillColor(textColor)
                   .text(`Estimated Delivery: `, 50, yPos)
                   .font('Helvetica-Bold')
                   .fillColor(successGreen)
                   .text(formatDate(order.estimated_delivery_date), 150, yPos);
            }

            // =====================================
            // FOOTER
            // =====================================
            const footerY = 750;
            
            doc.moveTo(50, footerY)
               .lineTo(545, footerY)
               .strokeColor(lightGray)
               .lineWidth(1)
               .stroke();

            doc.fontSize(8)
               .fillColor('#95a5a6')
               .font('Helvetica')
               .text('Thank you for shopping with NextStep!', 50, footerY + 10, { align: 'center', width: 495 })
               .text('For any queries, contact us at support@nextstep.com', 50, footerY + 22, { align: 'center', width: 495 });

            // Finalize PDF
            doc.end();

        } catch (error) {
            reject(error);
        }
    });
};

module.exports = { generateInvoicePDF };
