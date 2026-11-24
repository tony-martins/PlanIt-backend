import express from "express";

import {
  registerForProgramme,
  getProgrammeRegistrations,
  approveRegistration,
  rejectRegistration,
  checkInAttendee,
  getMyTicket,
  getMyRegistrations,
  cancelMyRegistration,
} from "../controllers/registrationController.js";

import authMiddleware from "../middlewares/authMiddleware.js";
import authorizeRoles from "../middlewares/authorizeRoles.js";
import pagination from "../middlewares/pagination.js";
import optionalAuth from "../middlewares/optionalAuth.js";

const router = express.Router();

// Public attendee registration
router.post("/:slug/register", optionalAuth, registerForProgramme);

// Attendee retrieves their own ticket
router.get("/my-ticket/:slug", authMiddleware, getMyTicket);

router.get("/my-registrations", authMiddleware, getMyRegistrations);

// Organizer registration management
router.get(
  "/:slug",
  authMiddleware,
  authorizeRoles("user", "admin"),
  pagination,
  getProgrammeRegistrations,
);

// Approve attendee
router.patch(
  "/:slug/:registrationId/approve",
  authMiddleware,
  authorizeRoles("user", "admin"),
  approveRegistration,
);

router.post(
  "/:slug/check-in",
  authMiddleware,
  authorizeRoles("user", "admin"),
  checkInAttendee,
);

// Reject attendee
router.patch(
  "/:slug/:registrationId/reject",
  authMiddleware,
  authorizeRoles("user", "admin"),
  rejectRegistration,
);

router.patch(
  "/:registrationId/cancel",
  authMiddleware,
  cancelMyRegistration
);

export default router;
