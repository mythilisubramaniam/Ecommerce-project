const mongoose = require("mongoose");

const otpSchema = new mongoose.Schema({
    email: { 
        type: String, 
        required: true 
    },
    otp: {
         type: String,
         required: true 
        },
    expiry: {
         type: Date, 
         required: true 
        },
    createdAt: {
         type: Date,
        default: Date.now, expires: 3600 
        } // TTL: 1 hour — well beyond the 10-min OTP window
});

module.exports = mongoose.model("OtpVerification", otpSchema);
