import jwt from "jsonwebtoken";
import User from "../models/user.models.js";
import { asyncHandler } from "../utils/async-handler.js";
import { ApiResponse } from "../utils/api-response.js";
import { ApiError } from "../utils/api-error.js";
import ProjectMember from "../models/projectmember.models.js";
import mongoose from "mongoose";

export const verifyJWT = asyncHandler(async (req, res, next) => {
  try {
    const token =
      req.cookies?.accessToken ||
      req.header("Authorization")?.replace("Bearer ", "");

    if (!token) {
      return res
        .status(401)
        .json(new ApiResponse(401, null, "Unauthorized request"));
    }

    const decodedToken = jwt.verify(token, process.env.ACCESS_TOKEN_SECRET);

    const user = await User.findById(decodedToken?.userId).select(
      "-password -refreshToken",
    );

    if (!user) {
      return res
        .status(401)
        .json(new ApiResponse(401, null, "Invalid access token"));
    }

    req.user = user;
    next();
  } catch (error) {
    return res
      .status(401)
      .json(
        new ApiResponse(401, null, error?.message || "Invalid access token"),
      );
  }
});

export const validateUserIsAdmin = asyncHandler(async (req, res, next) => {
  if (req.user.role !== "admin") {
    throw new ApiError(403, "Forbidden: Admins only");
  }
  next();
});

export const validateProjectPermissions = (roles = []) =>
  asyncHandler(async (req, res, next) => {
    const { projectId } = req.params;
    const project = await ProjectMember.findOne({
      project: projectId,
      user: req.user._id,
    });
    if (!project) {
      throw new ApiError(404, "Project not found");
    }
    const userRole = project.role;

    if (!roles.includes(userRole)) {
      throw new ApiError(403, "Forbidden: Insufficient permissions");
    }

    next();
  });
