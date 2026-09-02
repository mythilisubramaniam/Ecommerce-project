const express = require("express");
const router = express.Router();
const addressController = require("../../controllers/customer/address.controller");
const { isLogin } = require("../../middlewares/auth");

router.get("/", isLogin, addressController.loadAddresses);
router.post("/add", isLogin, addressController.addAddress);
router.patch("/edit/:id", isLogin, addressController.editAddress);
router.delete("/delete/:id", isLogin, addressController.deleteAddress);
router.post("/set-default/:id", isLogin, addressController.setDefault);

module.exports = router;
