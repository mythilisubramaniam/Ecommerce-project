
const mongoose = require("mongoose");

const connectDB = async () => {
    try {
        await mongoose.connect(process.env.MONGODB_URI, {
            serverSelectionTimeoutMS: 15000
        });

        console.log("MongoDB Connected Successfully");

    } catch (err) {
        console.error("MongoDB Connection Failed:", err.message);
        throw err; // Throw error so startServer() catches it
    }
};

module.exports = connectDB;
