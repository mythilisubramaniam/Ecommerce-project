const express = require("express");
const router = express.Router();
const profileController = require("../../controllers/customer/profile.controller");
const { isLogin } = require("../../middlewares/auth");

router.get("/", isLogin, profileController.loadProfile);
router.get("/edit", isLogin, profileController.loadEditProfile);
router.patch("/edit", isLogin, profileController.updateProfile);
router.post("/change-password", isLogin, profileController.changePassword);
router.patch("/update-image", isLogin, profileController.updateProfileImage);

module.exports = router;
