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

// All admin endpoints require authentication and admin privileges.
router.use(authMiddleware, authorizeRoles("admin"));

/**
 * @swagger
 * tags:
 *   name: Admin
 *   description: Administrative management of PlanIt
 */

/**
 * @swagger
 * /api/admin/users:
 *   get:
 *     summary: Get all users
 *     tags: [Admin]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: query
 *         name: page
 *         schema:
 *           type: integer
 *           default: 1
 *       - in: query
 *         name: limit
 *         schema:
 *           type: integer
 *           default: 10
 *       - in: query
 *         name: search
 *         schema:
 *           type: string
 *         description: Search users by name or email
 *       - in: query
 *         name: accountType
 *         schema:
 *           type: string
 *           enum: [individual, organization]
 *     responses:
 *       200:
 *         description: Users fetched successfully
 *       401:
 *         description: Unauthorized
 *       403:
 *         description: Admin access required
 */
router.get("/users", pagination, getAllUsers);

/**
 * @swagger
 * /api/admin/users/{userId}:
 *   get:
 *     summary: Get a user by ID
 *     tags: [Admin]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: userId
 *         required: true
 *         schema:
 *           type: string
 *     responses:
 *       200:
 *         description: User fetched successfully
 *       401:
 *         description: Unauthorized
 *       403:
 *         description: Admin access required
 *       404:
 *         description: User not found
 */
router.get("/users/:userId", getUserById);

/**
 * @swagger
 * /api/admin/users/{userId}/suspend:
 *   patch:
 *     summary: Suspend a user
 *     tags: [Admin]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: userId
 *         required: true
 *         schema:
 *           type: string
 *     requestBody:
 *       required: false
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               reason:
 *                 type: string
 *                 example: Violation of platform guidelines
 *     responses:
 *       200:
 *         description: User suspended successfully
 *       400:
 *         description: Invalid suspension request
 *       401:
 *         description: Unauthorized
 *       403:
 *         description: Admin cannot suspend another admin
 *       404:
 *         description: User not found
 */
router.patch("/users/:userId/suspend", suspendUser);

/**
 * @swagger
 * /api/admin/users/{userId}/reactivate:
 *   patch:
 *     summary: Reactivate a suspended user
 *     tags: [Admin]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: userId
 *         required: true
 *         schema:
 *           type: string
 *     responses:
 *       200:
 *         description: User reactivated successfully
 *       401:
 *         description: Unauthorized
 *       403:
 *         description: Admin access required
 *       404:
 *         description: User not found
 */
router.patch("/users/:userId/reactivate", reactivateUser);

/**
 * @swagger
 * /api/admin/users/{userId}/delete:
 *   delete:
 *     summary: Delete a user
 *     tags: [Admin]
 *     description: Deletes a user and their associated programmes and registrations.
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: userId
 *         required: true
 *         schema:
 *           type: string
 *     responses:
 *       200:
 *         description: User deleted successfully
 *       400:
 *         description: Invalid deletion request
 *       401:
 *         description: Unauthorized
 *       403:
 *         description: Admin cannot delete their own account or another admin
 *       404:
 *         description: User not found
 */
router.delete("/users/:userId/delete", deleteUser);

/**
 * @swagger
 * /api/admin/programmes:
 *   get:
 *     summary: Get all programmes
 *     tags: [Admin]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: query
 *         name: page
 *         schema:
 *           type: integer
 *           default: 1
 *       - in: query
 *         name: limit
 *         schema:
 *           type: integer
 *           default: 10
 *       - in: query
 *         name: search
 *         schema:
 *           type: string
 *         description: Search programmes
 *       - in: query
 *         name: category
 *         schema:
 *           type: string
 *         description: Filter by programme category
 *       - in: query
 *         name: status
 *         schema:
 *           type: string
 *           enum: [published, cancelled]
 *     responses:
 *       200:
 *         description: Programmes fetched successfully
 *       401:
 *         description: Unauthorized
 *       403:
 *         description: Admin access required
 */
router.get("/programmes", pagination, getAllProgrammes);

/**
 * @swagger
 * /api/admin/programmes/{identifier}:
 *   get:
 *     summary: Get programme details
 *     tags: [Admin]
 *     description: Retrieves a programme by its MongoDB ID or slug.
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: identifier
 *         required: true
 *         schema:
 *           type: string
 *     responses:
 *       200:
 *         description: Programme details fetched successfully
 *       401:
 *         description: Unauthorized
 *       403:
 *         description: Admin access required
 *       404:
 *         description: Programme not found
 */
router.get("/programmes/:identifier", getProgrammeById);

/**
 * @swagger
 * /api/admin/programmes/{identifier}/cancel:
 *   patch:
 *     summary: Cancel a programme
 *     tags: [Admin]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: identifier
 *         required: true
 *         schema:
 *           type: string
 *     responses:
 *       200:
 *         description: Programme cancelled successfully
 *       400:
 *         description: Programme cannot be cancelled
 *       401:
 *         description: Unauthorized
 *       404:
 *         description: Programme not found
 */
router.patch("/programmes/:identifier/cancel", adminCancelProgramme);

/**
 * @swagger
 * /api/admin/programmes/{identifier}/delete:
 *   delete:
 *     summary: Delete a programme
 *     tags: [Admin]
 *     description: Deletes a programme, its registrations and attempts to delete its Cloudinary image.
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: identifier
 *         required: true
 *         schema:
 *           type: string
 *     responses:
 *       200:
 *         description: Programme deleted successfully
 *       401:
 *         description: Unauthorized
 *       404:
 *         description: Programme not found
 */
router.delete("/programmes/:identifier/delete", adminDeleteProgramme);

/**
 * @swagger
 * /api/admin/registrations:
 *   get:
 *     summary: Get all registrations
 *     tags: [Admin]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: query
 *         name: page
 *         schema:
 *           type: integer
 *           default: 1
 *       - in: query
 *         name: limit
 *         schema:
 *           type: integer
 *           default: 10
 *       - in: query
 *         name: search
 *         schema:
 *           type: string
 *         description: Search attendee name, email or programme title
 *       - in: query
 *         name: status
 *         schema:
 *           type: string
 *           enum: [pending, approved, rejected, cancelled]
 *       - in: query
 *         name: programme
 *         schema:
 *           type: string
 *         description: Filter by programme ID or slug
 *       - in: query
 *         name: checkedIn
 *         schema:
 *           type: boolean
 *     responses:
 *       200:
 *         description: Registrations fetched successfully
 *       401:
 *         description: Unauthorized
 *       403:
 *         description: Admin access required
 */
router.get("/registrations", pagination, getAllRegistrations);

/**
 * @swagger
 * /api/admin/registrations/{registrationId}:
 *   get:
 *     summary: Get registration details
 *     tags: [Admin]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: registrationId
 *         required: true
 *         schema:
 *           type: string
 *     responses:
 *       200:
 *         description: Registration details fetched successfully
 *       401:
 *         description: Unauthorized
 *       404:
 *         description: Registration not found
 */
router.get("/registrations/:registrationId", getRegistrationById);

/**
 * @swagger
 * /api/admin/registrations/{registrationId}/approve:
 *   patch:
 *     summary: Approve a registration
 *     tags: [Admin]
 *     description: Approves a pending registration and generates a QR ticket.
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: registrationId
 *         required: true
 *         schema:
 *           type: string
 *     responses:
 *       200:
 *         description: Registration approved and ticket generated
 *       400:
 *         description: Registration cannot be approved
 *       401:
 *         description: Unauthorized
 *       404:
 *         description: Registration or programme not found
 *       409:
 *         description: Duplicate ticket token
 */
router.patch(
  "/registrations/:registrationId/approve",
  adminApproveRegistration,
);

/**
 * @swagger
 * /api/admin/registrations/{registrationId}/reject:
 *   patch:
 *     summary: Reject a registration
 *     tags: [Admin]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: registrationId
 *         required: true
 *         schema:
 *           type: string
 *     responses:
 *       200:
 *         description: Registration rejected successfully
 *       400:
 *         description: Registration cannot be rejected
 *       401:
 *         description: Unauthorized
 *       404:
 *         description: Registration not found
 */
router.patch("/registrations/:registrationId/reject", adminRejectRegistration);

/**
 * @swagger
 * /api/admin/registrations/{registrationId}/cancel:
 *   patch:
 *     summary: Cancel a registration
 *     tags: [Admin]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: registrationId
 *         required: true
 *         schema:
 *           type: string
 *     responses:
 *       200:
 *         description: Registration cancelled successfully
 *       400:
 *         description: Registration cannot be cancelled
 *       401:
 *         description: Unauthorized
 *       404:
 *         description: Registration not found
 */
router.patch("/registrations/:registrationId/cancel", adminCancelRegistration);

/**
 * @swagger
 * /api/admin/registrations/{registrationId}/check-in:
 *   patch:
 *     summary: Manually check in an attendee
 *     tags: [Admin]
 *     description: Allows an administrator to manually check in an approved attendee.
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: registrationId
 *         required: true
 *         schema:
 *           type: string
 *     responses:
 *       200:
 *         description: Attendee checked in successfully
 *       400:
 *         description: Registration is not approved
 *       401:
 *         description: Unauthorized
 *       404:
 *         description: Registration not found
 *       409:
 *         description: Attendee has already checked in
 */
router.patch("/registrations/:registrationId/check-in", adminManualCheckIn);

/**
 * @swagger
 * /api/admin/dashboard:
 *   get:
 *     summary: Get admin dashboard statistics
 *     tags: [Admin]
 *     description: Retrieves platform statistics and recent users, programmes and registrations.
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: Admin dashboard data fetched successfully
 *       401:
 *         description: Unauthorized
 *       403:
 *         description: Admin access required
 */
router.get("/dashboard", getAdminDashboard);

export default router;
