// Input validation and sanitization middleware
const sanitizeInput = (input) => {
    if (typeof input === 'string') {
        // Remove potential XSS attempts
        return input.replace(/[<>]/g, '');
    }
    return input;
    
};

// Validate cart input
const validateCartInput = (req, res, next) => {
    const { productId, variantId, size, quantity } = req.body;
    
    // Validate IDs format (MongoDB ObjectId)
    const objectIdRegex = /^[0-9a-fA-F]{24}$/;
    
    if (productId && !objectIdRegex.test(productId)) {
        return res.status(400).json({ success: false, message: 'Invalid product ID' });
    }
    
    if (variantId && !objectIdRegex.test(variantId)) {
        return res.status(400).json({ success: false, message: 'Invalid variant ID' });
    }
    
    // Validate quantity
    if (quantity !== undefined) {
        const qty = parseInt(quantity);
        if (isNaN(qty) || qty < 1 || qty > 100) {
            return res.status(400).json({ success: false, message: 'Invalid quantity' });
        }
    }
    
    // Sanitize size input
    if (size) {
        req.body.size = sanitizeInput(size);
    }
    
    next();
};

// Validate product input (admin)
const validateProductInput = (req, res, next) => {
    const { name, description, price, category } = req.body;
    
    // Sanitize text inputs
    if (name) req.body.name = sanitizeInput(name);
    if (description) req.body.description = sanitizeInput(description);
    
    // Validate price
    if (price !== undefined) {
        const priceNum = parseFloat(price);
        if (isNaN(priceNum) || priceNum < 0) {
            return res.status(400).json({ success: false, message: 'Invalid price' });
        }
    }
    
    // Validate category ID
    if (category) {
        const objectIdRegex = /^[0-9a-fA-F]{24}$/;
        if (!objectIdRegex.test(category)) {
            return res.status(400).json({ success: false, message: 'Invalid category ID' });
        }
    }
    
    next();
};

// Rate limiting helper (simple in-memory implementation)
const rateLimitMap = new Map();

const rateLimit = (maxRequests = 100, windowMs = 60000) => {
    return (req, res, next) => {
        const key = req.session.userId || req.ip;
        const now = Date.now();
        
        if (!rateLimitMap.has(key)) {
            rateLimitMap.set(key, { count: 1, resetTime: now + windowMs });
            return next();
        }
        
        const userData = rateLimitMap.get(key);
        
        if (now > userData.resetTime) {
            // Reset the counter
            rateLimitMap.set(key, { count: 1, resetTime: now + windowMs });
            return next();
        }
        
        if (userData.count >= maxRequests) {
            return res.status(429).json({ 
                success: false, 
                message: 'Too many requests, please try again later' 
            });
        }
        
        userData.count++;
        next();
    };
};

module.exports = {
    validateCartInput,
    validateProductInput,
    rateLimit,
    sanitizeInput
};
