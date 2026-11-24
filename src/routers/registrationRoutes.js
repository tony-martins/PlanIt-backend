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

/**
 * @swagger
 * tags:
 *   name: Registrations
 *   description: Programme registration, attendee tickets and check-in
 */

/**
 * @swagger
 * /api/registrations/{slug}/register:
 *   post:
 *     summary: Register for a programme
 *     tags: [Registrations]
 *     description: >
 *       Allows an attendee to register for a programme.
 *       Authentication is optional. If the programme uses automatic
 *       approval, a QR ticket is generated immediately.
 *       Otherwise, registration remains pending until approved.
 *     parameters:
 *       - in: path
 *         name: slug
 *         required: true
 *         schema:
 *           type: string
 *         example: innovation-summit-2027-fadf07dc
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - name
 *               - email
 *               - phoneNo
 *             properties:
 *               name:
 *                 type: string
 *                 example: John Martins
 *               email:
 *                 type: string
 *                 format: email
 *                 example: john@gmail.com
 *               phoneNo:
 *                 type: string
 *                 example: "08012345678"
 *     responses:
 *       201:
 *         description: Registration submitted successfully or ticket generated
 *       400:
 *         description: Missing or invalid attendee information, or programme capacity reached
 *       404:
 *         description: Programme not found or unavailable
 *       409:
 *         description: Already registered for this programme
 */
router.post("/:slug/register", optionalAuth, registerForProgramme);

/**
 * @swagger
 * /api/registrations/my-ticket/{slug}:
 *   get:
 *     summary: Get my programme ticket
 *     tags: [Registrations]
 *     description: Retrieves the authenticated attendee's approved ticket and QR code.
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: slug
 *         required: true
 *         schema:
 *           type: string
 *         example: innovation-summit-2027-fadf07dc
 *     responses:
 *       200:
 *         description: Ticket retrieved successfully
 *       401:
 *         description: Unauthorized
 *       403:
 *         description: Registration has not been approved
 *       404:
 *         description: Programme, registration or ticket not found
 */
router.get("/my-ticket/:slug", authMiddleware, getMyTicket);

/**
 * @swagger
 * /api/registrations/my-registrations:
 *   get:
 *     summary: Get my registrations
 *     tags: [Registrations]
 *     description: Retrieves all registrations belonging to the authenticated attendee.
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: query
 *         name: page
 *         schema:
 *           type: integer
 *           default: 1
 *         description: Page number
 *       - in: query
 *         name: limit
 *         schema:
 *           type: integer
 *           default: 10
 *           maximum: 50
 *         description: Number of registrations per page
 *     responses:
 *       200:
 *         description: Attendee registrations fetched successfully
 *       401:
 *         description: Unauthorized
 */
router.get("/my-registrations", authMiddleware, getMyRegistrations);

/**
 * @swagger
 * /api/registrations/{slug}:
 *   get:
 *     summary: Get all registrations for a programme
 *     tags: [Registrations]
 *     description: Retrieves registrations for a programme owned by the authenticated organizer. Admins can access any programme.
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: slug
 *         required: true
 *         schema:
 *           type: string
 *         example: innovation-summit-2027-fadf07dc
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
 *     responses:
 *       200:
 *         description: Programme registrations fetched successfully
 *       401:
 *         description: Unauthorized
 *       403:
 *         description: Forbidden
 *       404:
 *         description: Programme not found
 */
router.get(
  "/:slug",
  authMiddleware,
  authorizeRoles("user", "admin"),
  pagination,
  getProgrammeRegistrations,
);

/**
 * @swagger
 * /api/registrations/{slug}/{registrationId}/approve:
 *   patch:
 *     summary: Approve an attendee registration
 *     tags: [Registrations]
 *     description: Approves a pending registration and generates a QR ticket. Only the programme organizer or an admin can approve.
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: slug
 *         required: true
 *         schema:
 *           type: string
 *       - in: path
 *         name: registrationId
 *         required: true
 *         schema:
 *           type: string
 *         example: 6af4ecb887848e55d6620ee5
 *     responses:
 *       200:
 *         description: Registration approved and ticket generated successfully
 *       400:
 *         description: Invalid registration ID or registration cannot be approved
 *       401:
 *         description: Unauthorized
 *       403:
 *         description: Not authorized to approve this registration
 *       404:
 *         description: Registration or programme not found
 *       409:
 *         description: Duplicate ticket token
 */
router.patch(
  "/:slug/:registrationId/approve",
  authMiddleware,
  authorizeRoles("user", "admin"),
  approveRegistration,
);

/**
 * @swagger
 * /api/registrations/{slug}/check-in:
 *   post:
 *     summary: Check in an attendee using their ticket
 *     tags: [Registrations]
 *     description: Validates an attendee's ticket token and marks the attendee as checked in. Only the programme organizer or an admin can perform check-in.
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: slug
 *         required: true
 *         schema:
 *           type: string
 *         example: innovation-summit-2027-fadf07dc
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - ticketToken
 *             properties:
 *               ticketToken:
 *                 type: string
 *                 example: 64-character-secure-ticket-token
 *     responses:
 *       200:
 *         description: Attendee checked in successfully
 *       400:
 *         description: Invalid ticket token or registration not approved
 *       401:
 *         description: Unauthorized
 *       403:
 *         description: Not authorized to check in attendees
 *       404:
 *         description: Programme or registration not found
 *       409:
 *         description: Attendee has already checked in
 */
router.post(
  "/:slug/check-in",
  authMiddleware,
  authorizeRoles("user", "admin"),
  checkInAttendee,
);

/**
 * @swagger
 * /api/registrations/{slug}/{registrationId}/reject:
 *   patch:
 *     summary: Reject an attendee registration
 *     tags: [Registrations]
 *     description: Rejects a pending registration for a programme owned by the authenticated organizer.
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: slug
 *         required: true
 *         schema:
 *           type: string
 *       - in: path
 *         name: registrationId
 *         required: true
 *         schema:
 *           type: string
 *         example: 6af4ecb887848e55d6620ee5
 *     responses:
 *       200:
 *         description: Registration rejected successfully
 *       400:
 *         description: Invalid registration ID or registration is not pending
 *       401:
 *         description: Unauthorized
 *       404:
 *         description: Programme or registration not found
 */
router.patch(
  "/:slug/:registrationId/reject",
  authMiddleware,
  authorizeRoles("user", "admin"),
  rejectRegistration,
);

/**
 * @swagger
 * /api/registrations/{registrationId}/cancel:
 *   patch:
 *     summary: Cancel my registration
 *     tags: [Registrations]
 *     description: Allows an authenticated attendee to cancel their own pending or approved registration. The ticket is invalidated.
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: registrationId
 *         required: true
 *         schema:
 *           type: string
 *         example: 6af4ecb887848e55d6620ee5
 *     responses:
 *       200:
 *         description: Registration cancelled successfully
 *       400:
 *         description: Invalid registration ID, already checked in, or registration cannot be cancelled
 *       401:
 *         description: Unauthorized
 *       404:
 *         description: Registration not found
 */
router.patch("/:registrationId/cancel", authMiddleware, cancelMyRegistration);

export default router;
