import bcrypt from "bcrypt";
import User from "../models/userModel.js";
import { generateToken } from "../utils/generateToken.js";
import uploadAvatarToCloudinary from "../utils/uploadAvatarToCloudinary.js";
import cloudinary from "../configs/cloudinary.js";

// Register
export async function register(req, res, next) {
  let uploadedAvatar = null;

  try {
    const { name, email, password, phoneNo } = req.body;

    // 1. Validate required fields
    if (!name || !email || !password) {
      return res.status(400).json({
        success: false,
        message: "Name, email and password are required",
      });
    }

    // 2. Validate password length
    if (password.length < 8) {
      return res.status(400).json({
        success: false,
        message: "Password must be at least 8 characters",
      });
    }

    // 3. Check if email already exists
    const normalizedEmail = email.toLowerCase().trim();

    const existingUser = await User.findOne({
      email: normalizedEmail,
    });

    if (existingUser) {
      return res.status(409).json({
        success: false,
        message: "Email already registered",
      });
    }

    // 4. Upload avatar if provided
    if (req.file) {
      uploadedAvatar = await uploadAvatarToCloudinary(req.file.buffer);
    }

    // 5. Create user
    const user = await User.create({
      name: name.trim(),
      email: normalizedEmail,
      password,
      phoneNo: phoneNo?.trim() || null,
      avatar: uploadedAvatar || undefined,
    });

    // 6. Generate JWT
    const token = generateToken(user._id, user.tokenVersion);

    // 7. Return response
    return res.status(201).json({
      success: true,
      message: "Registration successful",
      token,
      user,
    });
  } catch (error) {
    // Clean up uploaded avatar if user creation fails
    if (uploadedAvatar?.public_id) {
      try {
        await cloudinary.uploader.destroy(uploadedAvatar.public_id);
      } catch (cleanupError) {
        console.error("Avatar cleanup failed:", cleanupError);
      }
    }

    if (error.code === 11000) {
      return res.status(409).json({
        success: false,
        message: "Email already registered",
      });
    }

    next(error);
  }
}

// Login
export async function login(req, res, next) {
  try {
    const { email, password } = req.body;

    if (!email || !password) {
      return res.status(400).json({
        success: false,
        message: "Email and password are required",
      });
    }

    // Retrieve both password and tokenVersion
    const user = await User.findOne({
      email: email.toLowerCase().trim(),
    }).select("+password +tokenVersion");

    if (!user) {
      return res.status(401).json({
        success: false,
        message: "Invalid email or password",
      });
    }

    const isPasswordValid = await bcrypt.compare(password, user.password);

    if (!isPasswordValid) {
      return res.status(401).json({
        success: false,
        message: "Invalid email or password",
      });
    }

    // Generate token using the current tokenVersion
    const token = generateToken(user._id, user.tokenVersion);

    return res.status(200).json({
      success: true,
      message: "Login successful",
      token,
      user,
    });
  } catch (error) {
    next(error);
  }
}

// Get current logged-in user
export async function getMe(req, res, next) {
  try {
    return res.status(200).json({
      success: true,
      message: "User fetched successfully",
      user: req.user,
    });
  } catch (error) {
    next(error);
  }
}

// Logout
export async function logout(req, res, next) {
  try {
    // Increment token version to invalidate existing tokens
    req.user.tokenVersion += 1;

    await req.user.save();

    return res.status(200).json({
      success: true,
      message: "Logout successful",
    });
  } catch (error) {
    next(error);
  }
}
