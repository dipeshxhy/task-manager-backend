import mongoose from "mongoose";
import Project from "../models/project.models.js";
import { ApiResponse } from "../utils/api-response.js";
import { asyncHandler } from "../utils/async-handler.js";
import ProjectMember from "../models/projectmember.models.js";
import { ApiError } from "../utils/api-error.js";
import { UserRolesEnum } from "../utils/constants.js";
import User from "../models/user.models.js";

export const getProjects = asyncHandler(async (req, res) => {
  const projects = await Project.aggregate([
    {
      $lookup: {
        from: "projectmembers",
        localField: "_id",
        foreignField: "project",
        as: "members",
        pipeline: [
          {
            $lookup: {
              from: "users",
              localField: "user",
              foreignField: "_id",
              as: "user",
              pipeline: [
                {
                  $project: {
                    username: 1,
                    email: 1,
                    avatar: 1,
                  },
                },
              ],
            },
          },
          {
            $addFields: {
              user: { $first: "$user" },
            },
          },
        ],
      },
    },
    {
      $match: {
        "members.user._id": req.user._id,
      },
    },
  ]);

  return res
    .status(200)
    .json(new ApiResponse(200, projects, "Projects fetched successfully"));
});

export const createProject = asyncHandler(async (req, res) => {
  const { name, description } = req.body;

  if (!name || !description) {
    throw new ApiError(400, "Project name and description are required");
  }

  const project = await Project.create({
    name,
    description,
    createdBy: req.user._id,
  });

  await ProjectMember.create({
    project: project._id,
    user: req.user._id,
  });

  res
    .status(201)
    .json(new ApiResponse(201, project, "Project created successfully"));
});

export const updateProject = asyncHandler(async (req, res) => {
  const { id } = req.params;
  const { name, description } = req.body;

  const project = await Project.findById(id);

  if (!project) {
    throw new ApiError(404, "Project not found");
  }

  if (project.createdBy.toString() !== req.user._id.toString()) {
    throw new ApiError(403, "You are not authorized to update this project");
  }

  const updatedProject = await Project.findByIdAndUpdate(
    id,
    {
      $set: {
        name,
        description,
      },
    },
    { new: true },
  );

  res
    .status(200)
    .json(new ApiResponse(200, updatedProject, "Project updated successfully"));
});

export const deleteProject = asyncHandler(async (req, res) => {
  const { id } = req.params;

  const project = await Project.findById(id);

  if (!project) {
    throw new ApiError(404, "Project not found");
  }

  if (project.createdBy.toString() !== req.user._id.toString()) {
    throw new ApiError(403, "You are not authorized to delete this project");
  }

  await Project.findByIdAndDelete(id);
  await ProjectMember.deleteMany({ project: id });

  res
    .status(200)
    .json(new ApiResponse(200, {}, "Project deleted successfully"));
});

export const getProjectById = asyncHandler(async (req, res) => {
  const { id } = req.params;
  const project = await Project.findById(id);
  if (!project) {
    throw new ApiError(404, "Project not found");
  }
  res
    .status(200)
    .json(new ApiResponse(200, project, "Project fetched successfully"));
});

export const addMemberToProject = asyncHandler(async (req, res) => {
  const { id } = req.params;
  const { userId, role } = req.body;

  const project = await Project.findById(id);
  if (!project) {
    throw new ApiError(404, "Project not found");
  }

  if (project.createdBy.toString() !== req.user._id.toString()) {
    throw new ApiError(
      403,
      "You are not authorized to add members to this project",
    );
  }

  const userToAdd = await User.findById(userId);
  if (!userToAdd) {
    throw new ApiError(404, "User to add not found");
  }

  const existingMember = await ProjectMember.findOne({
    project: id,
    user: userId,
  });

  if (existingMember) {
    throw new ApiError(409, "User is already a member of this project");
  }

  const newMember = await ProjectMember.create({
    project: id,
    user: userId,
    role,
  });

  res
    .status(200)
    .json(new ApiResponse(200, newMember, "Member added successfully"));
});

export const removeMemberFromProject = asyncHandler(async (req, res) => {
  const { id, memberId } = req.params;

  const project = await Project.findById(id);
  if (!project) {
    throw new ApiError(404, "Project not found");
  }

  if (project.createdBy.toString() !== req.user._id.toString()) {
    throw new ApiError(
      403,
      "You are not authorized to remove members from this project",
    );
  }

  const memberToRemove = await ProjectMember.findOne({
    project: id,
    _id: memberId, // Find the membership by the user's ID, not the membership's ID
  });

  if (!memberToRemove) {
    throw new ApiError(404, "Member not found in this project");
  }

  if (memberToRemove.user.toString() === project.createdBy.toString()) {
    throw new ApiError(400, "Project owner cannot be removed");
  }

  await ProjectMember.findByIdAndDelete(memberToRemove._id);

  res.status(200).json(new ApiResponse(200, {}, "Member removed successfully"));
});

export const getProjectMembers = asyncHandler(async (req, res) => {
  const { id } = req.params;
  const members = await ProjectMember.find({ project: id }).populate(
    "user",
    "username email avatar",
  );

  return res
    .status(200)
    .json(
      new ApiResponse(200, members, "Project members fetched successfully"),
    );
});

export const updateProjectMemberRole = asyncHandler(async (req, res) => {
  const { id, memberId } = req.params;
  const { role } = req.body;

  const project = await Project.findById(id);
  if (!project) {
    throw new ApiError(404, "Project not found");
  }

  if (project.createdBy.toString() !== req.user._id.toString()) {
    throw new ApiError(
      403,
      "You are not authorized to update roles in this project",
    );
  }

  const memberToUpdate = await ProjectMember.findById(memberId);

  if (!memberToUpdate) {
    throw new ApiError(404, "Member not found");
  }

  if (memberToUpdate.user.toString() === project.createdBy.toString()) {
    throw new ApiError(400, "Project owner role cannot be changed");
  }

  memberToUpdate.role = role;
  await memberToUpdate.save({ validateBeforeSave: true });

  res
    .status(200)
    .json(new ApiResponse(200, memberToUpdate, "Member role updated"));
});
