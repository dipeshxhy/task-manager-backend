import { asyncHandler } from "../utils/async-handler.js";
import { ApiResponse } from "../utils/api-response.js";
import { ApiError } from "../utils/api-error.js";
import User from "../models/user.models.js";
import {
  sendMail,
  emailVerificationMailGenContent,
  passwordResetMailGenContent,
} from "../utils/mail.js";
import jwt from "jsonwebtoken";

export const registerUser = asyncHandler(async (req, res) => {
  const { email, username, password, fullname } = req.body;
  console.log(req.body);

  const existingUser = await User.findOne({ $or: [{ email }, { username }] });
  if (existingUser) {
    return res
      .status(400)
      .json(
        new ApiResponse(
          400,
          null,
          "User with given email or username already exists",
        ),
      );
    // throw new ApiError(400, "User with given email or username already exists");
  }
  const newUser = await User.create({ email, username, password, fullname });

  const {
    unHashedToken: verificationToken,
    hashedToken,
    tokenExpiry,
  } = newUser.generateTemporaryToken();
  newUser.emailVerificationToken = hashedToken;
  newUser.emailVerificationTokenExpiry = tokenExpiry;
  await newUser.save();
  // send verification email logic goes here
  const link = `${process.env.BASE_URL}/api/v1/users/verify/${verificationToken}`;
  await sendMail({
    email: newUser.email,
    subject: "Verify your email for Task Manager",
    mailGenContent: emailVerificationMailGenContent(newUser.username, link),
  });
  return res
    .status(201)
    .json(
      new ApiResponse(
        201,
        null,
        "User registered successfully. Please check your email to verify your account.",
      ),
    );
});

export const loginUser = asyncHandler(async (req, res) => {
  const { email, password } = req.body;
  const user = await User.findOne({ email });
  if (!user) {
    return res
      .status(400)
      .json(new ApiResponse(400, null, "Invalid email or password"));
  }
  const isPasswordValid = await user.isPasswordMatched(password);
  if (!isPasswordValid) {
    return res
      .status(400)
      .json(new ApiResponse(400, null, "Invalid email or password"));
  }
  if (!user.isEmailVerified) {
    return res
      .status(400)
      .json(new ApiResponse(400, null, "Please verify your email to login"));
  }
  if (user && user.isEmailVerified && isPasswordValid) {
    const accessToken = user.generateAccessToken();
    const refreshToken = user.generateRefreshToken();

    user.refreshToken = refreshToken;
    await user.save({ validateBeforeSave: false });

    const cookieOptions = {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "strict",
      maxAge: 15 * 60 * 1000, // 15 minutes
    };
    res.cookie("accessToken", accessToken, cookieOptions);
    res.cookie("refreshToken", refreshToken, {
      ...cookieOptions,
      maxAge: 7 * 24 * 60 * 60 * 1000, // 7 days
    });
    return res.status(200).json(
      new ApiResponse(
        200,
        {
          data: {
            id: user._id,
            username: user.username,
            email: user.email,
            fullname: user.fullname,
            role: user.role,
          },
        },
        "Login successful",
      ),
    );
  }
});

export const logoutUser = asyncHandler(async (req, res) => {
  res.clearCookie("accessToken", {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "strict",
  });
  const user = await User.findById(req.user._id);
  user.refreshToken = undefined;

  return res.status(200).json(new ApiResponse(200, null, "Logout successful"));
});

export const verifyEmail = asyncHandler(async (req, res) => {
  const { token } = req.params;
  if (!token) {
    return res
      .status(400)
      .json(new ApiResponse(400, null, "Invalid or missing token"));
  }
  const user = await User.findOne({
    emailVerificationToken: User.hashToken(token),
    emailVerificationTokenExpiry: { $gt: Date.now() },
  });
  if (!user) {
    return res
      .status(400)
      .json(new ApiResponse(400, null, "Invalid or expired token"));
  }
  user.isEmailVerified = true;
  user.emailVerificationToken = undefined;
  user.emailVerificationTokenExpiry = undefined;
  await user.save();
  return res
    .status(200)
    .json(new ApiResponse(200, null, "Email verified successfully"));
});

export const resendVerificationEmail = asyncHandler(async (req, res) => {
  const { email } = req.body;

  const user = await User.findOne({ email });
  if (!user) {
    return res
      .status(404)
      .json(new ApiResponse(404, null, "User with given email not found"));
  }

  if (
    user.emailVerificationTokenExpiry &&
    user.emailVerificationTokenExpiry > Date.now()
  ) {
    return res
      .status(429)
      .json(
        new ApiResponse(
          429,
          null,
          "Please wait before requesting another verification email",
        ),
      );
  }
  if (user.isEmailVerified) {
    return res
      .status(400)
      .json(new ApiResponse(400, null, "Email is already verified"));
  }
  const {
    unHashedToken: verificationToken,
    hashedToken,
    tokenExpiry,
  } = user.generateTemporaryToken();
  user.emailVerificationToken = hashedToken;
  user.emailVerificationTokenExpiry = tokenExpiry;
  await user.save();

  // Send verification email
  await sendMail({
    email: user.email,
    subject: "Verify your email for Task Manager",
    mailGenContent: emailVerificationMailGenContent(
      user.username,
      `${process.env.BASE_URL}/api/v1/users/verify/${verificationToken}`,
    ),
  });

  return res
    .status(200)
    .json(new ApiResponse(200, null, "Verification email sent"));
});
export const refreshAccessToken = asyncHandler(async (req, res) => {
  const incomingRefreshToken = req.cookies.refreshToken;

  if (!incomingRefreshToken) {
    return res
      .status(401)
      .json(new ApiResponse(401, null, "Unauthorized request"));
  }

  const decodedToken = jwt.verify(
    incomingRefreshToken,
    process.env.REFRESH_TOKEN_SECRET,
  );

  const user = await User.findById(decodedToken?.userId);

  if (!user) {
    return res.status(401).json(new ApiResponse(401, null, "Invalid user"));
  }

  if (incomingRefreshToken !== user.refreshToken) {
    return res
      .status(401)
      .json(new ApiResponse(401, null, "Refresh token is expired or used"));
  }

  const newAccessToken = user.generateAccessToken();
  const newRefreshToken = user.generateRefreshToken();

  user.refreshToken = newRefreshToken;
  await user.save({ validateBeforeSave: false });

  const cookieOptions = {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
  };

  res.cookie("accessToken", newAccessToken, cookieOptions);
  res.cookie("refreshToken", newRefreshToken, cookieOptions);

  return res
    .status(200)
    .json(
      new ApiResponse(200, { accessToken: newAccessToken }, "Token refreshed"),
    );
});

export const forgotPasswordRequest = asyncHandler(async (req, res) => {
  const { email } = req.body;
  const user = await User.findOne({ email });
  if (!user) {
    return res
      .status(404)
      .json(new ApiResponse(404, null, "Invalid Credentials"));
  }
  const {
    unHashedToken: resetToken,
    hashedToken,
    tokenExpiry,
  } = user.generateTemporaryToken();
  user.forgotPasswordToken = hashedToken;
  user.forgotPasswordTokenExpiry = tokenExpiry;
  await user.save();
  await sendMail({
    email: user.email,
    subject: "Password Reset Request for Task Manager",
    mailGenContent: passwordResetMailGenContent(
      user.username,
      `${process.env.BASE_URL}/api/v1/users/reset-password/${resetToken}`,
    ),
  });
  return res
    .status(200)
    .json(
      new ApiResponse(
        200,
        null,
        "Password reset email sent. Please check your inbox.",
      ),
    );
});
export const changeCurrentPassword = asyncHandler(async (req, res) => {
  const { token } = req.params;
  if (!token) {
    return res
      .status(400)
      .json(new ApiResponse(400, null, "Invalid or missing token"));
  }
  const user = await User.findOne({
    forgotPasswordToken: User.hashToken(token),
    forgotPasswordTokenExpiry: { $gt: Date.now() },
  });
  if (!user) {
    return res
      .status(400)
      .json(new ApiResponse(400, null, "Invalid or expired token"));
  }
  const { newPassword, confirmPassword } = req.body;
  if (newPassword !== confirmPassword) {
    return res
      .status(400)
      .json(new ApiResponse(400, null, "Passwords do not match"));
  }

  user.password = newPassword;
  user.forgotPasswordToken = undefined;
  user.forgotPasswordTokenExpiry = undefined;
  await user.save();
  return res
    .status(200)
    .json(new ApiResponse(200, null, "Password reset successful"));
});
export const getProfile = asyncHandler(async (req, res) => {
  const user = await User.findById(req.user?._id).select(
    "-password -refreshToken -__v",
  );
  console.log(user);

  if (!user) {
    return res.status(404).json(new ApiResponse(404, null, "User not found"));
  }

  return res
    .status(200)
    .json(new ApiResponse(200, user, "User profile fetched successfully"));
});

export const getAllUsers = asyncHandler(async (req, res) => {
  const users = await User.find().select("-password -refreshToken -__v");
  if (!users) {
    return res.status(404).json(new ApiResponse(404, null, "No users found"));
  }
  return res
    .status(200)
    .json(new ApiResponse(200, users, "All users fetched successfully"));
});
