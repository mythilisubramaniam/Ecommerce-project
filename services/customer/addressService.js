const Address = require("../../models/addressModel");

const getAddresses = async (userId) => {
    return await Address.find({ user_id: userId }).sort({ is_default: -1, createdAt: -1 });
};

const addAddress = async (userId, data) => {
    const { name, label, type, house_number, locality, city, state, pincode, phone_number } = data;

    if (!name || !house_number || !locality || !city || !state || !pincode || !phone_number) {
        throw new Error("All required fields must be filled");
    }
    if (!/^[6-9]\d{9}$/.test(phone_number)) throw new Error("Invalid phone number");
    if (!/^\d{6}$/.test(pincode)) throw new Error("Invalid pincode");

    const count = await Address.countDocuments({ user_id: userId });
    const is_default = count === 0;

    return await Address.create({ user_id: userId, name, label, type, house_number, locality, city, state, pincode, phone_number, is_default });
};

const editAddress = async (userId, addressId, data) => {
    const address = await Address.findOne({ _id: addressId, user_id: userId });
    if (!address) throw new Error("Address not found");

    const { name, label, type, house_number, locality, city, state, pincode, phone_number } = data;
    if (!/^[6-9]\d{9}$/.test(phone_number)) throw new Error("Invalid phone number");
    if (!/^\d{6}$/.test(pincode)) throw new Error("Invalid pincode");

    Object.assign(address, { name, label, type, house_number, locality, city, state, pincode, phone_number });
    await address.save();
    return address;
};

const deleteAddress = async (userId, addressId) => {
    const address = await Address.findOne({ _id: addressId, user_id: userId });
    if (!address) throw new Error("Address not found");
    await address.deleteOne();
};

const setDefault = async (userId, addressId) => {
    await Address.updateMany({ user_id: userId }, { is_default: false });
    await Address.findOneAndUpdate({ _id: addressId, user_id: userId }, { is_default: true });
};

module.exports = { getAddresses, addAddress, editAddress, deleteAddress, setDefault };
