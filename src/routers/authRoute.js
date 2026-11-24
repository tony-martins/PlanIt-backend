import express from "express";
import {
  getMe,
  login,
  logout,
  register,
} from "../controllers/authControllers.js";
import authMiddleWare from "../middlewares/authMiddleware.js";
import limiter from "../middlewares/limiter.js";

const router = express.Router();

/**
 * @swagger
 * /api/auth/register:
 *   post:
 *     summary: Register a new PlanIt account
 *     tags: [Authentication]
 *     description: Creates a new individual or organization account.
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             $ref: '#/components/schemas/RegisterRequest'
 *           example:
 *             name: Martins
 *             email: martins@gmail.com
 *             password: Martins123
 *             phoneNo: "08012345678"
 *             accountType: individual
 *     responses:
 *       201:
 *         description: Account registered successfully
 *       400:
 *         description: Invalid input or email already exists
 *       500:
 *         description: Server error
 */
router.post("/register", register);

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
