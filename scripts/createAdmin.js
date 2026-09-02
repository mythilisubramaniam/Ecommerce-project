/**
 * Run once to create the admin account:
 *   node scripts/createAdmin.js
 *
 * Change ADMIN_EMAIL / ADMIN_PASSWORD below before running.
 */

require("dotenv").config({ path: require("path").resolve(__dirname, "../.env") });
const mongoose = require("mongoose");
const bcrypt = require("bcrypt");
const User = require("../models/userModel");

const ADMIN_EMAIL    = "admin@nextstep.com";   // ← change if you want
const ADMIN_PASSWORD = "Admin@1234";            // ← change to something strong
const ADMIN_FIRST    = "Super";
const ADMIN_LAST     = "Admin";

async function createAdmin() {
  await mongoose.connect(process.env.MONGODB_URI);
  console.log("✅ Connected to MongoDB");

  const existing = await User.findOne({ email: ADMIN_EMAIL });
  if (existing) {
    console.log(`⚠️  Admin already exists: ${ADMIN_EMAIL}`);
    await mongoose.disconnect();
    return;
  }

  const hashed = await bcrypt.hash(ADMIN_PASSWORD, 10);

  await User.create({
    email:        ADMIN_EMAIL,
    password:     hashed,
    firstName:    ADMIN_FIRST,
    lastName:     ADMIN_LAST,
    phoneNumber:  "0000000000",
    role:         "admin",
    signupMethod: "email",
    isVerified:   true,
    isBlocked:    false,
    isActive:     true,
  });

  console.log("🎉 Admin account created!");
  console.log(`   Email    : ${ADMIN_EMAIL}`);
  console.log(`   Password : ${ADMIN_PASSWORD}`);
  await mongoose.disconnect();
}

createAdmin().catch((err) => {
  console.error("❌ Error:", err.message);
  process.exit(1);
});
