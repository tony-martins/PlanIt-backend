import mongoose from "mongoose";
import Programme from "../models/programmeModel.js";
import Registration from "../models/registrationModel.js";
import { randomBytes } from "crypto";
import QRCode from "qrcode";

// register attendee
export const registerForProgramme = async (req, res, next) => {
  try {
    // 1. Get the programme slug from the URL
    const { slug } = req.params;

    // 2. Get attendee information from request body
    const { name, email, phoneNo } = req.body;

    // 3. Validate required fields
    if (!name || !email || !phoneNo) {
      return res.status(400).json({
        success: false,
        message: "Please provide your name, email and phone number",
      });
    }

    // 4. Find the programme using its slug
    const programme = await Programme.findOne({
      slug,
      status: { $ne: "cancelled" },
    });

    if (!programme) {
      return res.status(404).json({
        success: false,
        message: "Programme not found or unavailable",
      });
    }

    // 5. Clean attendee information
    const attendeeName = name.trim();
    const attendeeEmail = email.trim().toLowerCase();
    const attendeePhone = phoneNo.trim();

    if (!attendeeName || !attendeeEmail || !attendeePhone) {
      return res.status(400).json({
        success: false,
        message: "Attendee information cannot be empty",
      });
    }

    // Basic email validation
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

    if (!emailRegex.test(attendeeEmail)) {
      return res.status(400).json({
        success: false,
        message: "Please provide a valid email address",
      });
    }

    // 6. Check programme capacity
    // Pending and approved registrations occupy spaces.
    const totalRegistrations = await Registration.countDocuments({
      programme: programme._id,
      status: { $in: ["pending", "approved"] },
    });

    if (totalRegistrations >= programme.capacity) {
      return res.status(400).json({
        success: false,
        message: "Sorry, this programme has reached its registration capacity",
      });
    }

    // 7. Determine registration approval status
    const registrationStatus =
      programme.registrationApproval === "automatic" ? "approved" : "pending";

    // Generate a secure ticket token only for approved registrations
    const ticketToken =
      registrationStatus === "approved"
        ? randomBytes(32).toString("hex")
        : null;

    // Generate QR code only when a ticket is issued
    const qrCode = ticketToken
      ? await QRCode.toDataURL(ticketToken, {
          errorCorrectionLevel: "H",
          margin: 2,
          width: 300,
        })
      : null;

    // Create attendee registration
    const registration = await Registration.create({
      programme: programme._id,
      attendee: req.user?._id || null,
      name: attendeeName,
      email: attendeeEmail,
      phoneNo: attendeePhone,
      status: registrationStatus,
      ticketToken,
    });

    // Return successful response
    return res.status(201).json({
      success: true,
      message:
        registrationStatus === "approved"
          ? "Registration successful. Your ticket has been generated."
          : "Registration submitted successfully. Awaiting organizer approval",
      registration: {
        _id: registration._id,
        programme: registration.programme,
        name: registration.name,
        email: registration.email,
        phoneNo: registration.phoneNo,
        status: registration.status,
        checkedIn: registration.checkedIn,
        createdAt: registration.createdAt,
      },

      ticket: qrCode
        ? { qrCode, issued: true }
        : {
            issued: false,
            message: "Your ticket will be generated after approval",
          },
    });
  } catch (error) {
    // 10. Handle duplicate registration
    if (error.code === 11000) {
      console.log("Duplicate key error:", error.keyPattern);
      console.log("Duplicate value:", error.keyValue);

      if (error.keyPattern?.programme && error.keyPattern?.email) {
        return res.status(409).json({
          success: false,
          message: "You have already registered for this programme",
        });
      }

      if (error.keyPattern?.ticketToken) {
        return res.status(409).json({
          success: false,
          message: "Ticket token already exists",
        });
      }
    }

    next(error);
  }
};

// Approve an attendee
export const approveRegistration = async (req, res, next) => {
  try {
    const { slug, registrationId } = req.params;

    // Validate registration ID
    if (!mongoose.isValidObjectId(registrationId)) {
      return res.status(400).json({
        success: false,
        message: "Invalid registration ID",
      });
    }

    // Find registration and its programme
    const registration =
      await Registration.findById(registrationId).populate("programme");

    if (registration.programme.slug !== slug) {
      return res.status(404).json({
        success: false,
        message: "Registration does not belong to this programme",
      });
    }

    if (!registration) {
      return res.status(404).json({
        success: false,
        message: "Registration not found",
      });
    }

    const programme = registration.programme;

    if (!programme) {
      return res.status(404).json({
        success: false,
        message: "Programme not found",
      });
    }

    // Check programme ownership (admins can approve any registration)
    const isAdmin = req.user.role === "admin";
    const isOrganizer =
      programme.organizer.toString() === req.user._id.toString();

    if (!isAdmin && !isOrganizer) {
      return res.status(403).json({
        success: false,
        message: "You are not authorized to approve this registration",
      });
    }

    // Only pending registrations can be approved
    if (registration.status !== "pending") {
      return res.status(400).json({
        success: false,
        message: `This registration cannot be approved because its status is ${registration.status}`,
      });
    }

    // Generate unique ticket token
    const ticketToken = randomBytes(32).toString("hex");

    // Generate QR code
    const qrCode = await QRCode.toDataURL(ticketToken, {
      errorCorrectionLevel: "H",
      margin: 2,
      width: 300,
    });

    // Approve registration and save ticket token
    registration.status = "approved";
    registration.ticketToken = ticketToken;

    await registration.save();

    return res.status(200).json({
      success: true,
      message: "Registration approved. Ticket generated successfully",

      registration: {
        _id: registration._id,
        name: registration.name,
        email: registration.email,
        status: registration.status,
        checkedIn: registration.checkedIn,
      },

      ticket: {
        qrCode,
        issued: true,
      },
    });
  } catch (error) {
    if (error.code === 11000) {
      return res.status(409).json({
        success: false,
        message: "A duplicate ticket token was generated. Please try again.",
      });
    }

    next(error);
  }
};

// CheckIn attendee
export const checkInAttendee = async (req, res, next) => {
  try {
    const { slug } = req.params;
    const { ticketToken } = req.body;

    // Validate request
    if (!ticketToken || typeof ticketToken !== "string") {
      return res.status(400).json({
        success: false,
        message: "Please provide a valid ticket token",
      });
    }

    // Find programme
    const programme = await Programme.findOne({
      slug,
      status: { $ne: "cancelled" },
    });

    if (!programme) {
      return res.status(404).json({
        success: false,
        message: "Programme not found",
      });
    }

    // Check organiser ownership
    const isAdmin = req.user.role === "admin";
    const isOrganizer =
      programme.organizer.toString() === req.user._id.toString();

    if (!isAdmin && !isOrganizer) {
      return res.status(403).json({
        success: false,
        message:
          "You are not authorized to check in attendees for this programme",
      });
    }

    // Find registration using programme and ticket token
    const registration = await Registration.findOne({
      programme: programme._id,
      ticketToken,
    });

    if (!registration) {
      return res.status(404).json({
        success: false,
        message: "Invalid ticket. Registration not found",
      });
    }

    // Only approved registrations can check in
    if (registration.status !== "approved") {
      return res.status(400).json({
        success: false,
        message: "This registration has not been approved",
      });
    }

    // Prevent duplicate check-in
    if (registration.checkedIn) {
      return res.status(409).json({
        success: false,
        message: "This attendee has already checked in",
        checkedInAt: registration.checkedInAt,
      });
    }

    // Atomically mark attendee as checked in
    const checkedInRegistration = await Registration.findOneAndUpdate(
      {
        _id: registration._id,
        checkedIn: false,
        status: "approved",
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

    // Handles simultaneous scans of the same ticket
    if (!checkedInRegistration) {
      return res.status(409).json({
        success: false,
        message: "This attendee has already checked in",
      });
    }

    return res.status(200).json({
      success: true,
      message: "Attendee checked in successfully",
      attendee: {
        registrationId: checkedInRegistration._id,
        name: checkedInRegistration.name,
        email: checkedInRegistration.email,
        checkedIn: checkedInRegistration.checkedIn,
        checkedInAt: checkedInRegistration.checkedInAt,
      },
    });
  } catch (error) {
    next(error);
  }
};

// Get all registrations for a programme
export const getProgrammeRegistrations = async (req, res, next) => {
  try {
    const { slug } = req.params;
    const { page, limit, skip } = req.pagination;

    // Find programme and verify ownership
    const programme = await Programme.findOne({
      slug,
      ...(req.user.role !== "admin" && {
        organizer: req.user._id,
      }),
    });

    if (!programme) {
      return res.status(404).json({
        success: false,
        message: "Programme not found",
      });
    }

    // Fetch registrations and total count
    const [registrations, total] = await Promise.all([
      Registration.find({ programme: programme._id })
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit),

      Registration.countDocuments({
        programme: programme._id,
      }),
    ]);

    return res.status(200).json({
      success: true,
      message: "Programme registrations fetched successfully",
      registrations,
      pagination: {
        total,
        page,
        limit,
        totalPages: Math.ceil(total / limit),
        hasNextPage: page * limit < total,
        hasPrevPage: page > 1,
      },
    });
  } catch (error) {
    next(error);
  }
};

// Reject an attendee
export const rejectRegistration = async (req, res, next) => {
  try {
    const { slug, registrationId } = req.params;

    if (!mongoose.isValidObjectId(registrationId)) {
      return res.status(400).json({
        success: false,
        message: "Invalid registration ID",
      });
    }

    // Verify programme ownership
    const programme = await Programme.findOne({
      slug,
      organizer: req.user._id,
    });

    if (!programme) {
      return res.status(404).json({
        success: false,
        message: "Programme not found",
      });
    }

    const registration = await Registration.findOne({
      _id: registrationId,
      programme: programme._id,
    });

    if (!registration) {
      return res.status(404).json({
        success: false,
        message: "Registration not found",
      });
    }

    if (registration.status !== "pending") {
      return res.status(400).json({
        success: false,
        message: "Only pending registrations can be rejected",
      });
    }

    registration.status = "rejected";

    await registration.save();

    return res.status(200).json({
      success: true,
      message: "Registration rejected successfully",
      registration,
    });
  } catch (error) {
    next(error);
  }
};

// Get my ticket
export const getMyTicket = async (req, res, next) => {
  try {
    const { slug } = req.params;

    // 1. Find the programme
    const programme = await Programme.findOne({
      slug,
      status: "published",
    });

    if (!programme) {
      return res.status(404).json({
        success: false,
        message: "Programme not found",
      });
    }

    // 2. Find the logged-in attendee's registration
    const registration = await Registration.findOne({
      programme: programme._id,
      attendee: req.user._id,
    }).select("+ticketToken");

    if (!registration) {
      return res.status(404).json({
        success: false,
        message: "You have not registered for this programme",
      });
    }

    // 3. Check approval status
    if (registration.status !== "approved") {
      return res.status(403).json({
        success: false,
        message: "Your registration has not been approved yet",
        status: registration.status,
      });
    }

    // 4. Check ticket token
    if (!registration.ticketToken) {
      return res.status(404).json({
        success: false,
        message: "Ticket has not been generated",
      });
    }

    // 5. Generate QR code
    const qrCode = await QRCode.toDataURL(registration.ticketToken, {
      errorCorrectionLevel: "H",
      margin: 2,
      width: 300,
    });

    // 6. Return ticket
    return res.status(200).json({
      success: true,
      message: "Ticket retrieved successfully",
      ticket: {
        qrCode,
        issued: true,
      },
      registration: {
        name: registration.name,
        email: registration.email,
        status: registration.status,
        checkedIn: registration.checkedIn,
        checkedInAt: registration.checkedInAt,
      },
      programme: {
        title: programme.title,
        slug: programme.slug,
        startDate: programme.startDate,
        venue: programme.venue,
        address: programme.address,
      },
    });
  } catch (error) {
    next(error);
  }
};

// get My Registrations
export const getMyRegistrations = async (req, res, next) => {
  try {
    // pagination
    const page = Math.max(1, Number(req.query.page) || 1);
    const limit = Math.min(50, Math.max(1, Number(req.query.limit) || 10));

    const skip = (page - 1) * limit;

    // Find all registrations belonging to the logged-in attendee
    const registrations = await Registration.find({
      attendee: req.user?._id,
    })
      .populate({
        path: "programme",
        select:
          "title slug category startDate endDate venue address image status",
      })
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit);

    // Count total registrations
    const total = await Registration.countDocuments({
      attendee: req.user._id,
    });

    return res.status(200).json({
      success: true,
      message: "Your registrations fetched successfully",
      registrations,
      total,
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

// cancel my registration
export const cancelMyRegistration = async (req, res, next) => {
  try {
    const { registrationId } = req.params;

    if (!mongoose.Types.ObjectId.isValid(registrationId)) {
      return res.status(400).json({
        success: false,
        message: "Invalid registration ID",
      });
    }

    // Find registration belonging to the logged-in attendee
    const registration = await Registration.findOne({
      _id: registrationId,
      attendee: req.user._id,
    });

    if (!registration) {
      return res.status(404).json({
        success: false,
        message: "Registration not found",
      });
    }

    // Prevent cancellation if already checked in
    if (registration.checkedIn) {
      return res.status(400).json({
        success: false,
        message: "You cannot cancel a registration after check-in",
      });
    }

    // Only pending or approved registrations can be cancelled
    if (!["pending", "approved"].includes(registration.status)) {
      return res.status(400).json({
        success: false,
        message: `You cannot cancel a ${registration.status} registration`,
      });
    }

    registration.status = "cancelled";

    // Invalidate the existing ticket
    registration.ticketToken = null;

    await registration.save();

    return res.status(200).json({
      success: true,
      message: "Registration cancelled successfully",
      registration: {
        _id: registration._id,
        status: registration.status,
      },
    });
  } catch (error) {
    next(error);
  }
};
