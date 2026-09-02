const mongoose = require("mongoose");

// Size + Stock for each variant
const sizeStockSchema = new mongoose.Schema(
    {
        size: {
            type: String,
            required: true
        },

        stock: {
            type: Number,
            default: 0,
            min: 0
        }
    },
    {
        _id: false
    }
);


// Variant = one color with its own price and sizes
const variantSchema = new mongoose.Schema(
    {
        color: {
            type: String,
            required: true,
            trim: true
        },

        salePrice: {
            type: Number,
            required: true,
            min: 0
        },

        regularPrice: {
            type: Number,
            required: true,
            min: 0
        },

        sizes: {
            type: [sizeStockSchema],
            default: []
        },

        // true = variant available for customers
        isActive: {
            type: Boolean,
            default: true
        },

        // Variant-specific images
        images: {
            type: [String],
            default: []
        }
    },
    {
        timestamps: true
    }
);


// Main Product schema
const productSchema = new mongoose.Schema(
    {
        name: {
            type: String,
            required: true,
            trim: true,
            index: true // Index for search
        },

        description: {
            type: String,
            trim: true,
            default: ""
        },

        brand: {
            type: String,
            trim: true,
            default: "",
            index: true // Index for filtering
        },

        category: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "Category",
            required: true,
            index: true
        },

        gender: {
            type: String,
            enum: ["men", "women", "kids", "unisex"],
            required: true,
            default: "unisex",
            index: true // Index for filtering
        },

        images: {
            type: [String],

            validate: {
                validator: function (arr) {
                    return arr.length >= 3;
                },
                message: "Minimum 3 images required"
            },

            default: []
        },

        variants: {
            type: [variantSchema],
            default: []
        },

        isListed: {
            type: Boolean,
            default: true,
            index: true // Index for filtering
        },

        isDeleted: {
            type: Boolean,
            default: false,
            index: true // Index for filtering
        }
    },
    {
        timestamps: true
    }
);

// Compound index for common queries
productSchema.index({ isListed: 1, isDeleted: 1, category: 1 });
productSchema.index({ isListed: 1, isDeleted: 1, gender: 1 });


// Virtual: overall stock status
productSchema.virtual("stockStatus").get(function () {

    const hasStock = this.variants.some(function (variant) {

        return (
            variant.isActive &&
            variant.sizes.some(function (size) {
                return size.stock > 0;
            })
        );

    });

    return hasStock ? "inStock" : "outOfStock";
});


module.exports = mongoose.model("Product", productSchema);