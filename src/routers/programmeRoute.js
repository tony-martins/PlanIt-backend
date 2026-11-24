import express from "express";
import authMiddleware from "../middlewares/authMiddleware.js";
import authorizeRoles from "../middlewares/authorizeRoles.js";
import {
  cancelProgramme,
  createProgramme,
  deleteProgrammeImage,
  getMyProgrammes,
  getProgrammeBySlug,
  getPublicProgrammes,
  updateProgramme,
} from "../controllers/programmeController.js";
import pagination from "../middlewares/pagination.js";
import upload from "../middlewares/upload.js";

const router = express.Router();

// Create programme
router.post(
  "/",
  authMiddleware,
  authorizeRoles("user", "admin"),
  upload.single("image"),
  createProgramme,
);

// Get programmes created by logged-in organizer
router.get("/my-programmes", authMiddleware, pagination, getMyProgrammes);

router.get("/", pagination, getPublicProgrammes);

// Update programme using slug
router.patch(
  "/:slug",
  authMiddleware,
  authorizeRoles("user", "admin"),
  upload.single("image"),
  updateProgramme,
);

// Cancel programme using slug
router.patch(
  "/:slug/cancel",
  authMiddleware,
  authorizeRoles("user", "admin"),
  cancelProgramme,
);

router.delete(
  "/:slug/image",
  authMiddleware,
  authorizeRoles("user", "admin"),
  deleteProgrammeImage,
);

// Get one programme using slug
router.get("/:slug", getProgrammeBySlug);

export default router;
