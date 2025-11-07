import express from "express";
import {
  changeCurrentPassword,
  forgotPasswordRequest,
  getProfile,
  loginUser,
  logoutUser,
  refreshAccessToken,
  registerUser,
  resendVerificationEmail,
  verifyEmail,
} from "../controllers/auth.controllers.js";
import { validate } from "../middlewares/validators.middleware.js";
import { loginValidator, registerValidator } from "../validators/index.js";
import { verifyJWT } from "../middlewares/auth.middleware.js";

const router = express.Router();

router.route("/register").post(registerValidator(), validate, registerUser);
router.route("/login").post(loginValidator(), validate, loginUser);
router.route("/verify/:token").get(verifyEmail);
router.route("/resend-verification").post(resendVerificationEmail);
router.route("/refresh-access-token").post(refreshAccessToken);
router.route("/logout").post(verifyJWT, logoutUser);
router.route("/profile").get(verifyJWT, getProfile);
router.route("/forgot-password").post(forgotPasswordRequest);
router.route("/reset-password/:token").post(changeCurrentPassword);

export default router;
