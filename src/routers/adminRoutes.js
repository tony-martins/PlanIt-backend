import express from "express";
import authMiddleware from "../middlewares/authMiddleware.js";
import authorizeRoles from "../middlewares/authorizeRoles.js";
import pagination from "../middlewares/pagination.js";
import {
  adminApproveRegistration,
  adminCancelProgramme,
  adminCancelRegistration,
  adminDeleteProgramme,
  adminManualCheckIn,
  adminRejectRegistration,
  deleteUser,
  getAdminDashboard,
  getAllProgrammes,
  getAllRegistrations,
  getAllUsers,
  getProgrammeById,
  getRegistrationById,
  getUserById,
  reactivateUser,
  suspendUser,
} from "../controllers/adminController.js";

const router = express.Router();

// Protect all admin routes
router.use(authMiddleware, authorizeRoles("admin"));

// Get all users
router.get("/users", pagination, getAllUsers);
// Get user by Id
router.get("/users/:userId", getUserById);

// Suspend user
router.patch("/users/:userId/suspend", suspendUser);
// Reactivate user
router.patch("/users/:userId/reactivate", reactivateUser);

// delete user
router.delete("/users/:userId/delete", deleteUser);

// get all Programmes
router.get("/programmes", pagination, getAllProgrammes);
// get programme by id
router.get("/programmes/:identifier", getProgrammeById);

// cancel programmes
router.patch("/programmes/:identifier/cancel", adminCancelProgramme);
// delete programmes
router.delete("/programmes/:identifier/delete", adminDeleteProgramme);

// fetch all registrations
router.get("/registrations", pagination, getAllRegistrations);
// get registration by id
router.get("/registrations/:registrationId", getRegistrationById);

// approve registration
router.patch(
  "/registrations/:registrationId/approve",
  adminApproveRegistration,
);
// reject registration
router.patch("/registrations/:registrationId/reject", adminRejectRegistration);
// cancel registration
router.patch("/registrations/:registrationId/cancel", adminCancelRegistration);
// checkin attendee
router.patch("/registrations/:registrationId/check-in", adminManualCheckIn);

// Dashboard
router.get("/dashboard", getAdminDashboard);

export default router;
