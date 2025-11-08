import express from "express";
import {
  changeCurrentPassword,
  forgotPasswordRequest,
  getAllUsers,
  getProfile,
  loginUser,
  logoutUser,
  refreshAccessToken,
  registerUser,
  resendVerificationEmail,
  verifyEmail,
} from "../controllers/auth.controllers.js";
import { validate } from "../middlewares/validators.middleware.js";
import {
  loginValidator,
  registerValidator,
  userForgotPasswordValidator,
  userResetForgottenPasswordValidator,
} from "../validators/index.js";
import {
  validateUserIsAdmin,
  verifyJWT,
} from "../middlewares/auth.middleware.js";

const router = express.Router();

router.route("/").get(verifyJWT, validateUserIsAdmin, getAllUsers);
router.route("/register").post(registerValidator(), validate, registerUser);
router.route("/login").post(loginValidator(), validate, loginUser);
router.route("/verify/:token").get(verifyEmail);
router.route("/resend-verification").post(resendVerificationEmail);
router.route("/refresh-access-token").post(refreshAccessToken);
router.route("/logout").post(verifyJWT, logoutUser);
router.route("/profile").get(verifyJWT, getProfile);
router
  .route("/forgot-password")
  .post(userForgotPasswordValidator(), validate, forgotPasswordRequest);
router
  .route("/reset-password/:token")
  .post(userResetForgottenPasswordValidator(), validate, changeCurrentPassword);

export default router;
