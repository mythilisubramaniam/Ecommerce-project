const User    = require("../../models/userModel");
const Address = require("../../models/addressModel");
const bcrypt = require("bcrypt");

const getProfile = async (userId) => {
    const user = await User.findById(userId);
    if (!user) throw new Error("User not found");

    let defaultAddress = null;
    try {
        defaultAddress = await Address.findOne({ user_id: userId, is_default: true });
    } catch (e) { /* address collection may not exist yet */ }

    return { user, defaultAddress };
};

const updateProfile = async (userId, { firstName, lastName, phoneNumber }) => {
    const errors = [];
    if (!firstName || firstName.trim().length < 2) errors.push("First name must be at least 2 characters");
    if (!lastName || !lastName.trim()) errors.push("Last name is required");
    if (!phoneNumber || !/^[6-9]\d{9}$/.test(phoneNumber.trim())) errors.push("Valid 10-digit phone number required");
    if (errors.length > 0) throw new Error(errors.join(". "));

    const existing = await User.findOne({ phoneNumber: phoneNumber.trim(), _id: { $ne: userId } });
    if (existing) throw new Error("Phone number already in use");

    await User.findByIdAndUpdate(userId, {
        firstName: firstName.trim(),
        lastName: lastName.trim(),
        phoneNumber: phoneNumber.trim()
    });
};

const changePassword = async (userId, { currentPassword, newPassword, confirmPassword }) => {
    if (!currentPassword || !newPassword || !confirmPassword) throw new Error("All fields are required");
    if (newPassword !== confirmPassword) throw new Error("Passwords do not match");
    if (
        newPassword.length < 8 ||
        !/[A-Z]/.test(newPassword) ||
        !/[a-z]/.test(newPassword) ||
        !/[0-9]/.test(newPassword) ||
        !/[^A-Za-z0-9]/.test(newPassword)
    ) throw new Error("Password does not meet requirements");

    const user = await User.findById(userId);
    if (!user) throw new Error("User not found");

    const isMatch = await bcrypt.compare(currentPassword, user.password);
    if (!isMatch) throw new Error("Current password is incorrect");

    const isSame = await bcrypt.compare(newPassword, user.password);
    if (isSame) throw new Error("New password must differ from current password");

    user.password = await bcrypt.hash(newPassword, 10);
    await user.save();
};

// Update profile image - Upload to Cloudinary
const updateProfileImage = async (userId, file) => {
    const { cloudinary } = require('../../config/cloudinary');
    
    try {
        // Convert buffer to base64 data URI
        const b64 = Buffer.from(file.buffer).toString('base64');
        const dataURI = `data:${file.mimetype};base64,${b64}`;
        
        // Upload to Cloudinary
        const result = await cloudinary.uploader.upload(dataURI, {
            folder: 'nextstep/profile_images',
            transformation: [
                { width: 300, height: 300, crop: 'fill', gravity: 'face' }
            ],
            resource_type: 'image'
        });
        
        // Update user's profile image URL in database
        const user = await User.findByIdAndUpdate(
            userId,
            { profileImage: result.secure_url },
            { new: true }
        );
        
        if (!user) {
            throw new Error('User not found');
        }
        
        return result.secure_url;
    } catch (error) {
        console.error('Cloudinary upload error:', error);
        throw new Error('Failed to upload profile image: ' + error.message);
    }
};

module.exports = { 
    getProfile, 
    updateProfile, 
    changePassword,
    updateProfileImage 
};
