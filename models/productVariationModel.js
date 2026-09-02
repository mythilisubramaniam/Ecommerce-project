const mongoose = require('mongoose');

// This is a placeholder model for backward compatibility
// The actual product variants are stored in the Product model
const productVariationSchema = new mongoose.Schema({
    product_id: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Product',
        required: true
    },
    color: String,
    size: String,
    stock_quantity: {
        type: Number,
        default: 0
    },
    images: [String],
    sku: String,
    isActive: {
        type: Boolean,
        default: true
    }
}, {
    timestamps: true
});

module.exports = mongoose.model('ProductVariation', productVariationSchema);
