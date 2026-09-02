const mongoose = require("mongoose");

const addressSchema = new mongoose.Schema({
    user_id: { type: mongoose.Schema.Types.ObjectId, ref: "user", required: true },
    name: { type: String, required: true },
    label: { type: String, default: "" },
    type: { type: String, enum: ["HOME", "WORK", "OTHER"], default: "HOME" },
    house_number: { type: String, required: true },
    locality: { type: String, required: true },
    city: { type: String, required: true },
    state: { type: String, required: true },
    pincode: { type: String, required: true },
    phone_number: { type: String, required: true },
    is_default: { type: Boolean, default: false }
}, { timestamps: true });

module.exports = mongoose.model("Address", addressSchema);
