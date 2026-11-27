import express from "express";
import {
  getMe,
  login,
  logout,
  register,
} from "../controllers/authControllers.js";
import authMiddleWare from "../middlewares/authMiddleware.js";
import limiter from "../middlewares/limiter.js";
import upload from "../middlewares/upload.js";

const router = express.Router();

/**
 * @swagger
 * /api/auth/register:
 *   post:
 *     summary: Register a new PlanIt account
 *     tags: [Authentication]
 *     description: Creates a new individual account with an optional profile image.
 *     requestBody:
 *       required: true
 *       content:
 *         multipart/form-data:
 *           schema:
 *             type: object
 *             required:
 *               - name
 *               - email
 *               - password
 *             properties:
 *               name:
 *                 type: string
 *                 example: Martins
 *               email:
 *                 type: string
 *                 example: martins@gmail.com
 *               password:
 *                 type: string
 *                 minLength: 8
 *                 example: Martins123
 *               phoneNo:
 *                 type: string
 *                 nullable: true
 *                 example: "08012345678"
 *               avatar:
 *                 type: string
 *                 format: binary
 *                 description: Optional profile image (maximum 5MB).
 *     responses:
 *       201:
 *         description: Account registered successfully
 *       400:
 *         description: Invalid input
 *       409:
 *         description: Email already registered
 *       500:
 *         description: Server error
 */
router.post("/register", upload.single("avatar"), register);

/**
 * @swagger
 * /api/auth/login:
 *   post:
 *     summary: Login to PlanIt
 *     tags: [Authentication]
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             $ref: '#/components/schemas/LoginRequest'
 *           example:
 *             email: martins@gmail.com
 *             password: Martins123
 *     responses:
 *       200:
 *         description: Login successful
 *       400:
 *         description: Invalid email or password
 *       500:
 *         description: Server error
 */
router.post("/login", limiter, login);

// Protected route

/**
 * @swagger
 * /api/auth/me:
 *   get:
 *     summary: Get the currently authenticated user
 *     tags: [Authentication]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: User fetched successfully
 *       401:
 *         description: Unauthorized or invalid token
 */
router.get("/me", authMiddleWare, getMe);

/**
 * @swagger
 * /api/auth/logout:
 *   post:
 *     summary: Logout from PlanIt
 *     tags: [Authentication]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: Logout successful
 *       401:
 *         description: Unauthorized
 */
router.post("/logout", authMiddleWare, logout);

export default router;
