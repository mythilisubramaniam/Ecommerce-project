const mongoose = require("mongoose");

const offerSchema = new mongoose.Schema({
    name: {
        type: String,
        required: true
    },
    description: String,
    offerType: {
        type: String,
        enum: ["category", "product"],
        default: "category",
        required: true
    },
    discountType: {
        type: String,
        enum: ["percentage", "fixed"],
        default: "percentage"
    },
    discountValue: {
        type: Number,
        required: true
    },
    // For category-level offers: array of category IDs
    categories: [{
        type: mongoose.Schema.Types.ObjectId,
        ref: "Category"
    }],
    // For product-level offers: array of product IDs
    products: [{
        type: mongoose.Schema.Types.ObjectId,
        ref: "Product"
    }],
    validFrom: {
        type: Date,
        required: true
    },
    validTo: {
        type: Date,
        required: true
    },
    isActive: {
        type: Boolean,
        default: true
    }
}, {
    timestamps: true
});

// Validation: Either categories OR products must be selected
offerSchema.pre('save', async function() {
    if (this.offerType === 'category' && (!this.categories || this.categories.length === 0)) {
        throw new Error('At least one category is required for category-level offers');
    }
    
    if (this.offerType === 'product' && (!this.products || this.products.length === 0)) {
        throw new Error('At least one product is required for product-level offers');
    }
    
    // Ensure category offers don't have products and vice versa
    if (this.offerType === 'category') {
        this.products = [];
    }
    
    if (this.offerType === 'product') {
        this.categories = [];
    }
});

module.exports = mongoose.model("Offer", offerSchema);
