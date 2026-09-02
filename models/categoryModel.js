const mongoose = require("mongoose");

const categorySchema = new mongoose.Schema(
    {
        name: {
            type: String,
            required: true,
            trim: true,
            unique: true,
        },
        description: {
            type: String,
            trim: true,
            default: "",
        },
        categoryImage: {
            type: String,
            default: "",  // Cloudinary URL
        },
        isActive: {
            type: Boolean,
            default: true,   // Activate / Deactivate
        },
        isDeleted: {
            type: Boolean,
            default: false,  // soft delete
        },
    },
    { timestamps: true }
);

module.exports = mongoose.model("Category", categorySchema);
