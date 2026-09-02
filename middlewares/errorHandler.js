// Global error handling middleware

// 404 handler - should be placed before error handler
const notFound = (req, res, next) => {
    const error = new Error(`Not Found - ${req.originalUrl}`);
    res.status(404);
    next(error);
};

// Global error handler
const errorHandler = (err, req, res, next) => {
    // Log error for debugging
    console.error('Error:', {
        message: err.message,
        stack: process.env.NODE_ENV === 'development' ? err.stack : undefined,
        url: req.originalUrl,
        method: req.method,
        userId: req.session?.userId
    });

    // Default to 500 server error
    const statusCode = res.statusCode === 200 ? 500 : res.statusCode;
    
    // Handle specific error types
    if (err.name === 'ValidationError') {
        return res.status(400).json({
            success: false,
            message: 'Validation Error',
            errors: Object.values(err.errors).map(e => e.message)
        });
    }
    
    if (err.name === 'CastError') {
        return res.status(400).json({
            success: false,
            message: 'Invalid ID format'
        });
    }
    
    if (err.code === 11000) {
        return res.status(400).json({
            success: false,
            message: 'Duplicate entry found'
        });
    }

    // Check if request expects JSON
    if (req.xhr || req.headers.accept?.indexOf('json') > -1) {
        return res.status(statusCode).json({
            success: false,
            message: err.message || 'Something went wrong',
            ...(process.env.NODE_ENV === 'development' && { stack: err.stack })
        });
    }

    // For browser requests, render error page
    if (statusCode === 404) {
        return res.status(404).render('user/404', {
            name: req.session?.userId ? 'User' : '',
            cartCount: 0,
            wishlistCount: 0
        });
    }

    // 500 error page
    return res.status(statusCode).render('user/500', {
        name: req.session?.userId ? 'User' : '',
        cartCount: 0,
        wishlistCount: 0,
        message: process.env.NODE_ENV === 'development' ? err.message : 'Something went wrong'
    });
};

module.exports = { notFound, errorHandler };
