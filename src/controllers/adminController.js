import mongoose from "mongoose";
import User from "../models/userModel.js";
import Programme from "../models/programmeModel.js";
import Registration from "../models/registrationModel.js";
import cloudinary from "../configs/cloudinary.js";
import crypto from "crypto";
import QRCode from "qrcode";

const escapeRegex = (value) => value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

// Get all users
export const getAllUsers = async (req, res, next) => {
  try {
    const { search, accountType } = req.query;

    // Get pagination values from middleware
    const { page, limit, skip } = req.pagination;

    const filter = {};

    // Search users by name or email
    if (search?.trim()) {
      const safeSearch = search.trim().replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

      filter.$or = [
        { name: { $regex: safeSearch, $options: "i" } },
        { email: { $regex: safeSearch, $options: "i" } },
      ];
    }

    // Filter by account type
    if (accountType) {
      if (!["individual", "organization"].includes(accountType)) {
        return res.status(400).json({
          success: false,
          message: "Invalid account type",
        });
      }

      filter.accountType = accountType;
    }

    const [users, total] = await Promise.all([
      User.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit),

      User.countDocuments(filter),
    ]);

    const totalPages = Math.ceil(total / limit);

    return res.status(200).json({
      success: true,
      message: "Users retrieved successfully",
      users,
      total,
      pagination: {
        page,
        limit,
        totalPages,
        hasNextPage: page < totalPages,
        hasPrevPage: page > 1,
      },
    });
  } catch (error) {
    next(error);
  }
};

// Get user  by ID
export const getUserById = async (req, res, next) => {
  try {
    const { userId } = req.params;

    // 1. Validate MongoDB ID
    if (!mongoose.Types.ObjectId.isValid(userId)) {
      return res.status(400).json({
        success: false,
        message: "Invalid user ID",
      });
    }

    // 2. Find user
    const user = await User.findById(userId);

    // 3. Check if user exists
    if (!user) {
      return res.status(404).json({
        success: false,
        message: "User not found",
      });
    }

    // 4. Return user details
    return res.status(200).json({
      success: true,
      message: "User fetched successfully",
      user,
    });
  } catch (error) {
    next(error);
  }
};

// Suspend user account
export const suspendUser = async (req, res, next) => {
  try {
    const { userId } = req.params;
    const { reason } = req.body;

    if (!mongoose.Types.ObjectId.isValid(userId)) {
      return res.status(400).json({
        success: false,
        message: "Invalid user ID",
      });
    }

    if (!reason?.trim()) {
      return res.status(400).json({
        success: false,
        message: "Suspension reason is required",
      });
    }

    const user = await User.findById(userId).select("+tokenVersion");

    if (!user) {
      return res.status(404).json({
        success: false,
        message: "User not found",
      });
    }

    // Prevent suspending admin accounts
    if (user.role === "admin") {
      return res.status(403).json({
        success: false,
        message: "Admin accounts cannot be suspended through this action",
      });
    }

    if (user.isSuspended) {
      return res.status(400).json({
        success: false,
        message: "User account is already suspended",
      });
    }

    user.isSuspended = true;
    user.suspensionReason = reason.trim();

    // Invalidate existing JWTs
    user.tokenVersion += 1;

    await user.save();

    return res.status(200).json({
      success: true,
      message: "User account suspended successfully",
      user: {
        _id: user._id,
        name: user.name,
        email: user.email,
        isSuspended: user.isSuspended,
        suspensionReason: user.suspensionReason,
      },
    });
  } catch (error) {
    next(error);
  }
};

// Reactivate user account
export const reactivateUser = async (req, res, next) => {
  try {
    const { userId } = req.params;

    if (!mongoose.Types.ObjectId.isValid(userId)) {
      return res.status(400).json({
        success: false,
        message: "Invalid user ID",
      });
    }

    const user = await User.findById(userId).select("+tokenVersion");

    if (!user) {
      return res.status(404).json({
        success: false,
        message: "User not found",
      });
    }

    if (!user.isSuspended) {
      return res.status(400).json({
        success: false,
        message: "User account is not suspended",
      });
    }

    user.isSuspended = false;
    user.suspensionReason = null;

    // Invalidate any previously issued JWTs
    user.tokenVersion += 1;

    await user.save();

    return res.status(200).json({
      success: true,
      message: "User account reactivated successfully",
      user: {
        _id: user._id,
        name: user.name,
        email: user.email,
        isSuspended: user.isSuspended,
      },
    });
  } catch (error) {
    next(error);
  }
};

// delete user
export const deleteUser = async (req, res, next) => {
  try {
    const { userId } = req.params;

    // 1. Validate the user ID
    if (!mongoose.Types.ObjectId.isValid(userId)) {
      return res.status(400).json({
        success: false,
        message: "Invalid user ID",
      });
    }

    // 2. Prevent admin from deleting their own account
    if (req.user._id.toString() === userId) {
      return res.status(400).json({
        success: false,
        message: "You cannot delete your own admin account",
      });
    }

    // 3. Find the user
    const user = await User.findById(userId);

    if (!user) {
      return res.status(404).json({
        success: false,
        message: "User not found",
      });
    }

    // 4. Prevent deletion of another admin account
    if (user.role === "admin") {
      return res.status(403).json({
        success: false,
        message: "Admin accounts cannot be deleted through this endpoint",
      });
    }

    // 5. Find programmes created by this user
    const programmes = await Programme.find({
      organizer: userId,
    }).select("_id image");

    const programmeIds = programmes.map((programme) => programme._id);

    // 6. Delete registrations belonging to this user
    // Also delete registrations for programmes they organized
    await Registration.deleteMany({
      $or: [{ attendee: userId }, { programme: { $in: programmeIds } }],
    });

    // 7. Delete the user's programmes
    await Programme.deleteMany({
      organizer: userId,
    });

    // 8. Delete the user account
    await User.findByIdAndDelete(userId);

    // 9. Remove programme images from Cloudinary
    const imageCleanUp = await Promise.allSettled(
      programmes
        .filter((programme) => programme.image?.public_id)
        .map((programme) =>
          cloudinary.uploader.destroy(programme.image.public_id),
        ),
    );

    const failedImageCleanup = imageCleanUp.filter(
      (result) => result.status === "rejected",
    ).length;

    return res.status(200).json({
      success: true,
      message: "User account deleted successfully",
      deletedData: {
        programmes: programmes.length,
        cloudinaryImagesFailedToDelete: failedImageCleanup,
      },
    });
  } catch (error) {
    next(error);
  }
};

// get all programmes
export const getAllProgrammes = async (req, res, next) => {
  try {
    const { search, category, status } = req.query;

    // Use existing pagination middleware
    const { page, limit, skip } = req.pagination;

    // 1. Build filter
    const filter = {};

    // 2. Search by programme title
    if (search) {
      filter.title = {
        $regex: escapeRegex(search.trim()),
        $options: "i",
      };
    }

    // 3. Filter by category
    const allowedCategories = [
      "birthday",
      "wedding",
      "conference",
      "seminar",
      "meeting",
      "workshop",
      "party",
      "religious",
      "academic",
      "other",
    ];

    if (category) {
      if (!allowedCategories.includes(category)) {
        return res.status(400).json({
          success: false,
          message: "Invalid programme category",
        });
      }

      filter.category = category;
    }

    // 4. Filter by status
    if (status) {
      if (!["published", "cancelled"].includes(status)) {
        return res.status(400).json({
          success: false,
          message: "Invalid programme status",
        });
      }

      filter.status = status;
    }

    // 5. Fetch programmes and total count
    const [programmes, total] = await Promise.all([
      Programme.find(filter)
        .populate("organizer", "name email")
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit),

      Programme.countDocuments(filter),
    ]);

    // 6. Return response
    return res.status(200).json({
      success: true,
      message: "Programmes fetched successfully",
      programmes,
      pagination: {
        total,
        page,
        limit,
        totalPages: Math.ceil(total / limit),
      },
    });
  } catch (error) {
    next(error);
  }
};

// Get Programme by ID or Slug.
export const getProgrammeById = async (req, res, next) => {
  try {
    const { identifier } = req.params;

    // 1. Find programme by slug or MongoDB ID
    let programme;

    // Check whether the identifier is a MongoDB ID
    if (mongoose.Types.ObjectId.isValid(identifier)) {
      programme = await Programme.findOne({
        $or: [{ _id: identifier }, { slug: identifier }],
      }).populate("organizer", "name email phoneNo");
    } else {
      // Otherwise, search using the slug
      programme = await Programme.findOne({
        slug: identifier.toLowerCase().trim(),
      }).populate("organizer", "name email phoneNo");
    }

    // 2. Check if programme exists
    if (!programme) {
      return res.status(404).json({
        success: false,
        message: "Programme not found",
      });
    }

    // 3. Prepare registration filter
    const registrationFilter = {
      programme: programme._id,
    };

    // 4. Get registration statistics
    const [
      totalRegistrations,
      pendingRegistrations,
      approvedRegistrations,
      rejectedRegistrations,
      cancelledRegistrations,
      checkedInAttendees,
    ] = await Promise.all([
      Registration.countDocuments(registrationFilter),

      Registration.countDocuments({
        ...registrationFilter,
        status: "pending",
      }),

      Registration.countDocuments({
        ...registrationFilter,
        status: "approved",
      }),

      Registration.countDocuments({
        ...registrationFilter,
        status: "rejected",
      }),

      Registration.countDocuments({
        ...registrationFilter,
        status: "cancelled",
      }),

      Registration.countDocuments({
        ...registrationFilter,
        checkedIn: true,
      }),
    ]);

    // 5. Return programme details and statistics
    return res.status(200).json({
      success: true,
      message: "Programme fetched successfully",
      programme,
      statistics: {
        totalRegistrations,
        pendingRegistrations,
        approvedRegistrations,
        rejectedRegistrations,
        cancelledRegistrations,
        checkedInAttendees,
      },
    });
  } catch (error) {
    next(error);
  }
};

// Admin — Cancel Any Programme.
export const adminCancelProgramme = async (req, res, next) => {
  try {
    const { identifier } = req.params;

    // 1. Find programme by ID or slug
    let programme;

    if (mongoose.Types.ObjectId.isValid(identifier)) {
      programme = await Programme.findById(identifier);
    } else {
      programme = await Programme.findOne({
        slug: identifier.toLowerCase().trim(),
      });
    }

    // 2. Check whether programme exists
    if (!programme) {
      return res.status(404).json({
        success: false,
        message: "Programme not found",
      });
    }

    // 3. Check whether programme is already cancelled
    if (programme.status === "cancelled") {
      return res.status(400).json({
        success: false,
        message: "This programme has already been cancelled",
      });
    }

    // 4. Cancel programme
    programme.status = "cancelled";

    await programme.save();

    // 5. Return response
    return res.status(200).json({
      success: true,
      message: "Programme cancelled successfully",
      programme: {
        _id: programme._id,
        title: programme.title,
        slug: programme.slug,
        status: programme.status,
      },
    });
  } catch (error) {
    next(error);
  }
};

// Admin — Delete Any Programme.
export const adminDeleteProgramme = async (req, res, next) => {
  try {
    const { identifier } = req.params;

    // 1. Find programme by ID or slug
    let programme;

    if (mongoose.Types.ObjectId.isValid(identifier)) {
      programme = await Programme.findById(identifier);
    } else {
      programme = await Programme.findOne({
        slug: identifier.toLowerCase().trim(),
      });
    }

    // 2. Check whether programme exists
    if (!programme) {
      return res.status(404).json({
        success: false,
        message: "Programme not found",
      });
    }

    // 3. Store image public ID before deleting programme
    const imagePublicId = programme.image?.public_id;

    // 4. Delete all registrations belonging to this programme
    const registrationResult = await Registration.deleteMany({
      programme: programme._id,
    });

    // 5. Delete programme
    await Programme.findByIdAndDelete(programme._id);

    // 6. Delete programme image from Cloudinary
    let imageDeleted = null;

    if (imagePublicId) {
      try {
        const result = await cloudinary.uploader.destroy(imagePublicId);
        imageDeleted = result.result === "ok";

        if (!imageDeleted) {
          console.error("Cloudinary deletion result:", result);
        }
      } catch (error) {
        console.error("Cloudinary deletion error:", error);

        imageDeleted = false;
      }
    }

    // 7. Return response
    return res.status(200).json({
      success: true,
      message: "Programme deleted successfully",
      deletedData: {
        programmeId: programme._id,
        programmeTitle: programme.title,
        registrations: registrationResult.deletedCount,
        cloudinaryImageDeleted: imageDeleted,
      },
    });
  } catch (error) {
    next(error);
  }
};

// Get all registrations across the platform
export const getAllRegistrations = async (req, res, next) => {
  try {
    const { search, status, programme, checkedIn } = req.query;
    const { page, limit, skip } = req.pagination;

    const filter = {};

    // 1. Filter by registration status
    const allowedStatuses = ["pending", "approved", "rejected", "cancelled"];

    if (status) {
      if (!allowedStatuses.includes(status)) {
        return res.status(400).json({
          success: false,
          message: "Invalid registration status",
        });
      }

      filter.status = status;
    }

    // 2. Filter by check-in status
    if (checkedIn !== undefined) {
      if (!["true", "false"].includes(checkedIn)) {
        return res.status(400).json({
          success: false,
          message: "checkedIn must be true or false",
        });
      }

      filter.checkedIn = checkedIn === "true";
    }

    // 3. Filter by a specific programme ID or slug
    if (programme) {
      let selectedProgramme;

      if (mongoose.Types.ObjectId.isValid(programme)) {
        selectedProgramme = await Programme.findById(programme);
      } else {
        selectedProgramme = await Programme.findOne({
          slug: programme.toLowerCase().trim(),
        });
      }

      if (!selectedProgramme) {
        return res.status(404).json({
          success: false,
          message: "Programme not found",
        });
      }

      filter.programme = selectedProgramme._id;
    }

    // 4. Search attendee name, email, or programme title
    if (search && search.trim()) {
      const searchRegex = new RegExp(escapeRegex(search.trim()), "i");

      const matchingProgrammes = await Programme.find({
        title: searchRegex,
      }).distinct("_id");

      filter.$or = [
        { name: searchRegex },
        { email: searchRegex },
        { programme: { $in: matchingProgrammes } },
      ];
    }

    // 5. Fetch registrations and total count
    const [registrations, total] = await Promise.all([
      Registration.find(filter)
        .populate("attendee", "name email phoneNo")
        .populate({
          path: "programme",
          select: "title slug category startDate venue status organizer",
          populate: {
            path: "organizer",
            select: "name email",
          },
        })
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit),

      Registration.countDocuments(filter),
    ]);

    return res.status(200).json({
      success: true,
      message: "Registrations fetched successfully",
      total,
      registrations,
      pagination: {
        page,
        limit,
        totalPages: Math.ceil(total / limit),
        hasNextPage: page < Math.ceil(total / limit),
        hasPrevPage: page > 1,
      },
    });
  } catch (error) {
    next(error);
  }
};

// Get a single registration by ID
export const getRegistrationById = async (req, res, next) => {
  try {
    const { registrationId } = req.params;

    if (!mongoose.Types.ObjectId.isValid(registrationId)) {
      return res.status(400).json({
        success: false,
        message: "Invalid registration ID",
      });
    }

    const registration = await Registration.findById(registrationId)
      .populate("attendee", "name email phoneNo")
      .populate({
        path: "programme",
        select:
          "title slug category startDate endDate venue address status organizer",
        populate: {
          path: "organizer",
          select: "name email phoneNo",
        },
      });

    if (!registration) {
      return res.status(404).json({
        success: false,
        message: "Registration not found",
      });
    }

    return res.status(200).json({
      success: true,
      message: "Registration fetched successfully",
      registration,
    });
  } catch (error) {
    next(error);
  }
};

// Admin approves a registration
export const adminApproveRegistration = async (req, res, next) => {
  try {
    const { registrationId } = req.params;

    if (!mongoose.Types.ObjectId.isValid(registrationId)) {
      return res.status(400).json({
        success: false,
        message: "Invalid registration ID",
      });
    }

    const registration = await Registration.findById(registrationId);

    if (!registration) {
      return res.status(404).json({
        success: false,
        message: "Registration not found",
      });
    }

    if (registration.status !== "pending") {
      return res.status(400).json({
        success: false,
        message: `This registration cannot be approved because its status is ${registration.status}`,
      });
    }

    const programme = await Programme.findById(registration.programme);

    if (!programme) {
      return res.status(404).json({
        success: false,
        message: "Programme not found",
      });
    }

    if (programme.status === "cancelled") {
      return res.status(400).json({
        success: false,
        message: "Cannot approve registrations for a cancelled programme",
      });
    }

    // Check programme capacity
    const approvedCount = await Registration.countDocuments({
      programme: programme._id,
      status: "approved",
    });

    if (approvedCount >= programme.capacity) {
      return res.status(400).json({
        success: false,
        message: "Programme capacity has been reached",
      });
    }

    // Generate unique ticket token
    const ticketToken = crypto.randomBytes(32).toString("hex");

    // Generate QR code
    const qrCode = await QRCode.toDataURL(ticketToken, {
      errorCorrectionLevel: "H",
      margin: 2,
      width: 300,
    });

    registration.status = "approved";
    registration.ticketToken = ticketToken;

    await registration.save();

    return res.status(200).json({
      success: true,
      message: "Registration approved successfully",
      registration: {
        _id: registration._id,
        name: registration.name,
        email: registration.email,
        status: registration.status,
        qrCode,
      },
    });
  } catch (error) {
    next(error);
  }
};

// Admin rejects a registration
export const adminRejectRegistration = async (req, res, next) => {
  try {
    const { registrationId } = req.params;

    if (!mongoose.Types.ObjectId.isValid(registrationId)) {
      return res.status(400).json({
        success: false,
        message: "Invalid registration ID",
      });
    }

    const registration = await Registration.findById(registrationId);

    if (!registration) {
      return res.status(404).json({
        success: false,
        message: "Registration not found",
      });
    }

    if (registration.status !== "pending") {
      return res.status(400).json({
        success: false,
        message: `This registration cannot be rejected because its status is ${registration.status}`,
      });
    }

    registration.status = "rejected";
    registration.ticketToken = null;

    await registration.save();

    return res.status(200).json({
      success: true,
      message: "Registration rejected successfully",
      registration: {
        _id: registration._id,
        name: registration.name,
        email: registration.email,
        status: registration.status,
      },
    });
  } catch (error) {
    next(error);
  }
};

// Admin cancels a registration
export const adminCancelRegistration = async (req, res, next) => {
  try {
    const { registrationId } = req.params;

    if (!mongoose.Types.ObjectId.isValid(registrationId)) {
      return res.status(400).json({
        success: false,
        message: "Invalid registration ID",
      });
    }

    const registration = await Registration.findById(registrationId);

    if (!registration) {
      return res.status(404).json({
        success: false,
        message: "Registration not found",
      });
    }

    if (registration.status === "cancelled") {
      return res.status(400).json({
        success: false,
        message: "This registration has already been cancelled",
      });
    }

    if (registration.status === "rejected") {
      return res.status(400).json({
        success: false,
        message: "A rejected registration cannot be cancelled",
      });
    }

    if (registration.checkedIn) {
      return res.status(400).json({
        success: false,
        message: "A checked-in registration cannot be cancelled",
      });
    }

    registration.status = "cancelled";
    registration.ticketToken = null;

    await registration.save();

    return res.status(200).json({
      success: true,
      message: "Registration cancelled successfully",
      registration: {
        _id: registration._id,
        name: registration.name,
        email: registration.email,
        status: registration.status,
      },
    });
  } catch (error) {
    next(error);
  }
};

// Admin manually checks in an attendee
export const adminManualCheckIn = async (req, res, next) => {
  try {
    const { registrationId } = req.params;

    if (!mongoose.Types.ObjectId.isValid(registrationId)) {
      return res.status(400).json({
        success: false,
        message: "Invalid registration ID",
      });
    }

    const registration = await Registration.findById(registrationId);

    if (!registration) {
      return res.status(404).json({
        success: false,
        message: "Registration not found",
      });
    }

    if (registration.status !== "approved") {
      return res.status(400).json({
        success: false,
        message: "Only approved registrations can be checked in",
      });
    }

    if (registration.checkedIn) {
      return res.status(400).json({
        success: false,
        message: "This attendee has already checked in",
      });
    }

    const programme = await Programme.findById(registration.programme);

    if (!programme) {
      return res.status(404).json({
        success: false,
        message: "Programme not found",
      });
    }

    if (programme.status === "cancelled") {
      return res.status(400).json({
        success: false,
        message: "Cannot check in attendees for a cancelled programme",
      });
    }

    // Atomic update prevents duplicate check-ins
    const updatedRegistration = await Registration.findOneAndUpdate(
      {
        _id: registrationId,
        status: "approved",
        checkedIn: false,
      },
      {
        $set: {
          checkedIn: true,
          checkedInAt: new Date(),
        },
      },
      {
        new: true,
        runValidators: true,
      },
    );

    if (!updatedRegistration) {
      return res.status(409).json({
        success: false,
        message:
          "This attendee has already checked in or is no longer eligible",
      });
    }

    return res.status(200).json({
      success: true,
      message: "Attendee checked in successfully",
      registration: {
        _id: updatedRegistration._id,
        name: updatedRegistration.name,
        email: updatedRegistration.email,
        status: updatedRegistration.status,
        checkedIn: updatedRegistration.checkedIn,
        checkedInAt: updatedRegistration.checkedInAt,
      },
    });
  } catch (error) {
    next(error);
  }
};

// Get platform-wide statistics/Dashboard
export const getAdminDashboard = async (req, res, next) => {
  try {
    const [
      // User statistics
      totalUsers,
      individualAccounts,
      organizationAccounts,
      suspendedUsers,

      // Programme statistics
      totalProgrammes,
      publishedProgrammes,
      cancelledProgrammes,
      organizers,

      // Registration statistics
      totalRegistrations,
      pendingRegistrations,
      approvedRegistrations,
      rejectedRegistrations,
      cancelledRegistrations,
      checkedInAttendees,

      // Recent activities
      recentUsers,
      recentProgrammes,
      recentRegistrations,
    ] = await Promise.all([
      // User counts
      User.countDocuments(),

      User.countDocuments({ accountType: "individual" }),

      User.countDocuments({ accountType: "organization" }),

      User.countDocuments({ isSuspended: true }),

      // Programme counts
      Programme.countDocuments(),

      Programme.countDocuments({ status: "published" }),

      Programme.countDocuments({ status: "cancelled" }),

      Programme.distinct("organizer").then((ids) => ids.length),

      // Registration counts
      Registration.countDocuments(),

      Registration.countDocuments({ status: "pending" }),

      Registration.countDocuments({ status: "approved" }),

      Registration.countDocuments({ status: "rejected" }),

      Registration.countDocuments({ status: "cancelled" }),

      Registration.countDocuments({
        status: "approved",
        checkedIn: true,
      }),

      // Recent users
      User.find()
        .select("name email role accountType isSuspended createdAt")
        .sort({ createdAt: -1 })
        .limit(5),

      // Recent programmes
      Programme.find()
        .select("title slug category status startDate organizer createdAt")
        .populate("organizer", "name email")
        .sort({ createdAt: -1 })
        .limit(5),

      // Recent registrations
      Registration.find()
        .select("name email status checkedIn createdAt programme")
        .populate("programme", "title slug")
        .sort({ createdAt: -1 })
        .limit(5),
    ]);

    return res.status(200).json({
      success: true,
      message: "Admin dashboard data fetched successfully",

      statistics: {
        users: {
          total: totalUsers,
          individualAccounts,
          organizationAccounts,
          suspendedUsers,
          organizers,
        },

        programmes: {
          total: totalProgrammes,
          published: publishedProgrammes,
          cancelled: cancelledProgrammes,
        },

        registrations: {
          total: totalRegistrations,
          pending: pendingRegistrations,
          approved: approvedRegistrations,
          rejected: rejectedRegistrations,
          cancelled: cancelledRegistrations,
          checkedIn: checkedInAttendees,
        },
      },

      recentActivity: {
        users: recentUsers,
        programmes: recentProgrammes,
        registrations: recentRegistrations,
      },
    });
  } catch (error) {
    next(error);
  }
};
