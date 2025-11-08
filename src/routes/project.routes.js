import { Router } from "express";
import {
  addMemberToProject,
  createProject,
  deleteProject,
  getProjectById,
  getProjectMembers,
  getProjects,
  removeMemberFromProject,
  updateProject,
  updateProjectMemberRole,
} from "../controllers/project.controllers.js";
import { verifyJWT } from "../middlewares/auth.middleware.js";

const router = Router();

// Apply verifyJWT middleware to all routes in this file
router.use(verifyJWT);

router.route("/").get(getProjects).post(createProject);

router
  .route("/:id")
  .get(getProjectById)
  .patch(updateProject)
  .delete(deleteProject);

router.route("/:id/members").get(getProjectMembers).post(addMemberToProject);

router
  .route("/:id/members/:memberId")
  .patch(updateProjectMemberRole)
  .delete(removeMemberFromProject);

export default router;
