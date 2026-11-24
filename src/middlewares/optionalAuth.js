import jwt from "jsonwebtoken";
import User from "../models/userModel.js";

const optionalAuth = async (req, res, next) => {
  try {
    const authHeader = req.headers.authorization;

    // Allow guests without a token
    if (!authHeader || !authHeader.startsWith("Bearer ")) {
      return next();
    }

    const token = authHeader.split(" ")[1];

    const decoded = jwt.verify(token, process.env.jwt_secret);

    const user = await User.findById(decoded.userId).select("+tokenVersion");

    // Invalid user or outdated token
    if (!user || user.tokenVersion !== (decoded.tokenVersion ?? 0)) {
      return res.status(401).json({
        success: false,
        message: "Invalid or expired token",
      });
    }

    // Prevent suspended users from using authenticated access
    if (user.isSuspended) {
      return res.status(403).json({
        success: false,
        message: "Your account has been suspended. Please contact support.",
      });
    }

    req.user = user;

    next();
  } catch (error) {
    return res.status(401).json({
      success: false,
      message: "Invalid or expired token",
    });
  }
};

export default optionalAuth;
