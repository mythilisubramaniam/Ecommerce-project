/**
 * Generate unique order number
 * Format: ORD-YYYYMMDD-XXXXX
 */
const generateOrderNumber = async () => {
    const date = new Date();
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');
    
    // Generate random 5-digit number
    const random = Math.floor(10000 + Math.random() * 90000);
    
    return `ORD-${year}${month}${day}-${random}`;
};

module.exports = { generateOrderNumber };
