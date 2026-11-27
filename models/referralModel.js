const mongoose = require("mongoose");

const referralSchema = new mongoose.Schema({
  referrer: {
    type: mongoose.Schema.Types.ObjectId,
    ref: "user",
    required: true,
    index: true
  },

  referredUser: {
    type: mongoose.Schema.Types.ObjectId,
    ref: "user",
    required: true,
    unique: true
  },

  referralCode: {
    type: String,
    required: true,
    index: true
  },

  status: {
    type: String,
    enum: ["PENDING", "COMPLETED", "REWARDED"],
    default: "PENDING",
    index: true
  },

  rewardAmount: {
    type: Number,
    default: 0
  },

  orderValue: {
    type: Number,
    default: 0
  },

  completedAt: {
    type: Date,
    default: null
  },

  rewardedAt: {
    type: Date,
    default: null
  }
}, { 
  timestamps: true 
});

// Indexes for faster queries
referralSchema.index({ referrer: 1, status: 1 });

module.exports = mongoose.model("Referral", referralSchema);
