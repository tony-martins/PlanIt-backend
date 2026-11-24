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

/**
 * @swagger
 * /api/programmes:
 *   post:
 *     summary: Create a new programme
 *     tags: [Programmes]
 *     security:
 *       - bearerAuth: []
 *     description: Creates a programme. An optional banner image can be uploaded.
 *     requestBody:
 *       required: true
 *       content:
 *         multipart/form-data:
 *           schema:
 *             type: object
 *             required:
 *               - title
 *               - description
 *               - category
 *               - startDate
 *               - venue
 *               - address
 *               - capacity
 *             properties:
 *               title:
 *                 type: string
 *                 example: Innovation Summit 2027
 *               description:
 *                 type: string
 *                 example: A technology and innovation conference.
 *               category:
 *                 type: string
 *                 enum:
 *                   - birthday
 *                   - wedding
 *                   - conference
 *                   - seminar
 *                   - meeting
 *                   - workshop
 *                   - party
 *                   - religious
 *                   - academic
 *                   - other
 *               startDate:
 *                 type: string
 *                 format: date-time
 *                 example: "2027-01-10T10:00:00.000Z"
 *               endDate:
 *                 type: string
 *                 format: date-time
 *               venue:
 *                 type: string
 *                 example: Shehu Musa Yar'Adua Centre
 *               address:
 *                 type: string
 *                 example: Abuja, Nigeria
 *               capacity:
 *                 type: integer
 *                 example: 200
 *               registrationApproval:
 *                 type: string
 *                 enum: [automatic, manual]
 *                 example: manual
 *               image:
 *                 type: string
 *                 format: binary
 *     responses:
 *       201:
 *         description: Programme created successfully
 *       400:
 *         description: Invalid programme information
 *       401:
 *         description: Unauthorized
 *       403:
 *         description: Forbidden
 */
router.post(
  "/",
  authMiddleware,
  authorizeRoles("user", "admin"),
  upload.single("image"),
  createProgramme,
);

/**
 * @swagger
 * /api/programmes:
 *   get:
 *     summary: Get all published programmes
 *     tags: [Programmes]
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
 *         name: category
 *         schema:
 *           type: string
 *         description: Filter programmes by category
 *       - in: query
 *         name: search
 *         schema:
 *           type: string
 *         description: Search programme titles
 *       - in: query
 *         name: startDate
 *         schema:
 *           type: string
 *           format: date
 *         description: Filter programmes by start date
 *     responses:
 *       200:
 *         description: Programmes fetched successfully
 *       400:
 *         description: Invalid query parameters
 */
router.get("/", pagination, getPublicProgrammes);

// Get programmes created by logged-in organizer

/**
 * @swagger
 * /api/programmes/my-programmes:
 *   get:
 *     summary: Get programmes created by the authenticated user
 *     tags: [Programmes]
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
 *     responses:
 *       200:
 *         description: User programmes fetched successfully
 *       401:
 *         description: Unauthorized
 */
router.get("/my-programmes", authMiddleware, pagination, getMyProgrammes);

/**
 * @swagger
 * /api/programmes/{slug}:
 *   get:
 *     summary: Get a published programme by slug
 *     tags: [Programmes]
 *     parameters:
 *       - in: path
 *         name: slug
 *         required: true
 *         schema:
 *           type: string
 *         example: innovation-summit-2027-fadf07dc
 *     responses:
 *       200:
 *         description: Programme fetched successfully
 *       404:
 *         description: Programme not found
 */
router.get("/:slug", getProgrammeBySlug);

// Update programme using slug

/**
 * @swagger
 * /api/programmes/{slug}:
 *   patch:
 *     summary: Update a programme
 *     tags: [Programmes]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: slug
 *         required: true
 *         schema:
 *           type: string
 *     requestBody:
 *       required: true
 *       content:
 *         multipart/form-data:
 *           schema:
 *             type: object
 *             properties:
 *               title:
 *                 type: string
 *               description:
 *                 type: string
 *               category:
 *                 type: string
 *               startDate:
 *                 type: string
 *                 format: date-time
 *               endDate:
 *                 type: string
 *                 format: date-time
 *               venue:
 *                 type: string
 *               address:
 *                 type: string
 *               capacity:
 *                 type: integer
 *               registrationApproval:
 *                 type: string
 *                 enum: [automatic, manual]
 *               image:
 *                 type: string
 *                 format: binary
 *     responses:
 *       200:
 *         description: Programme updated successfully
 *       400:
 *         description: Invalid programme information
 *       401:
 *         description: Unauthorized
 *       403:
 *         description: Not authorized to update this programme
 *       404:
 *         description: Programme not found
 */
router.patch(
  "/:slug",
  authMiddleware,
  authorizeRoles("user", "admin"),
  upload.single("image"),
  updateProgramme,
);

// Cancel programme using slug

/**
 * @swagger
 * /api/programmes/{slug}/cancel:
 *   patch:
 *     summary: Cancel a programme
 *     tags: [Programmes]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: slug
 *         required: true
 *         schema:
 *           type: string
 *     responses:
 *       200:
 *         description: Programme cancelled successfully
 *       400:
 *         description: Programme already cancelled
 *       401:
 *         description: Unauthorized
 *       403:
 *         description: Not authorized
 *       404:
 *         description: Programme not found
 */
router.patch(
  "/:slug/cancel",
  authMiddleware,
  authorizeRoles("user", "admin"),
  cancelProgramme,
);

/**
 * @swagger
 * /api/programmes/{slug}/image:
 *   delete:
 *     summary: Delete a programme banner image
 *     tags: [Programmes]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: slug
 *         required: true
 *         schema:
 *           type: string
 *     responses:
 *       200:
 *         description: Programme image deleted successfully
 *       401:
 *         description: Unauthorized
 *       403:
 *         description: Not authorized
 *       404:
 *         description: Programme not found
 */
router.delete(
  "/:slug/image",
  authMiddleware,
  authorizeRoles("user", "admin"),
  deleteProgrammeImage,
);

export default router;
