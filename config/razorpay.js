const Razorpay = require('razorpay');

let razorpayInstance = null;

try {
    if (process.env.RAZORPAY_KEY_ID && process.env.RAZORPAY_KEY_SECRET) {
        razorpayInstance = new Razorpay({
            key_id: process.env.RAZORPAY_KEY_ID,
            key_secret: process.env.RAZORPAY_KEY_SECRET
        });
        console.log('✅ Razorpay initialized');
    } else {
        console.log('⚠️  Razorpay not configured (missing keys in .env)');
    }
} catch (error) {
    console.error('❌ Razorpay initialization failed:', error.message);
}

module.exports = razorpayInstance;
