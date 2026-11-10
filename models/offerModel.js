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
    category: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "Category"
    },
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

// Validation: Either category OR products must be selected
offerSchema.pre('save', function(next) {
    if (this.offerType === 'category' && !this.category) {
        next(new Error('Category is required for category-level offers'));
    } else if (this.offerType === 'product' && (!this.products || this.products.length === 0)) {
        next(new Error('At least one product is required for product-level offers'));
    } else {
        next();
    }
});

module.exports = mongoose.model("Offer", offerSchema);
