import express from "express";
import {
  createNote,
  deleteNote,
  getNoteById,
  getNotes,
  updateNote,
} from "../controllers/note.controllers.js";
import { UserRolesEnum } from "../utils/constants.js";

import {
  verifyJWT,
  validateProjectPermissions,
} from "../middlewares/auth.middleware.js";
const router = express.Router();

router.use(verifyJWT);
router
  .route("/:projectId")
  .get(
    validateProjectPermissions([UserRolesEnum.ADMIN, UserRolesEnum.MEMBER]),
    getNotes,
  )
  .post(
    validateProjectPermissions([UserRolesEnum.ADMIN, UserRolesEnum.MEMBER]),
    createNote,
  );
router
  .route("/:projectId/:noteId")
  .get(
    validateProjectPermissions([UserRolesEnum.ADMIN, UserRolesEnum.MEMBER]),
    getNoteById,
  )
  .put(
    validateProjectPermissions([UserRolesEnum.ADMIN, UserRolesEnum.MEMBER]),
    updateNote,
  )
  .delete(
    validateProjectPermissions([UserRolesEnum.ADMIN, UserRolesEnum.MEMBER]),
    deleteNote,
  );
export default router;
