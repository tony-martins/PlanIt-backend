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

router.post("/register", register);
router.post("/login", limiter, login);

// Protected route
router.get("/me", authMiddleWare, getMe);
router.post("/logout", authMiddleWare, logout);

export default router;
