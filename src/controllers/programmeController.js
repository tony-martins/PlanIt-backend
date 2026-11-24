import mongoose from "mongoose";
import Programme from "../models/programmeModel.js";
import uploadToCloudinary from "../utils/uploadToCloudinary.js";
import cloudinary from "../configs/cloudinary.js";

const escapeRegex = (value) => {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
};

// Find a programme using its slug or MongoDB ID,
// while ensuring it belongs to the logged-in organizer.
const findOrganizerProgramme = (identifier, userId) => {
  const conditions = [{ slug: identifier }];

  if (mongoose.isValidObjectId(identifier)) {
    conditions.push({ _id: identifier });
  }

  return Programme.findOne({
    $or: conditions,
    organizer: userId,
  });
};

// Create programme
export const createProgramme = async (req, res, next) => {
  try {
    const {
      title,
      description,
      category,
      startDate,
      endDate,
      venue,
      address,
      capacity,
      registrationApproval,
    } = req.body;

    if (
      !title ||
      !description ||
      !category ||
      !startDate ||
      !venue ||
      !address ||
      !capacity
    ) {
      return res.status(400).json({
        success: false,
        message: "Please provide all required programme fields",
      });
    }

    // Validate programme dates
    const programmeStart = new Date(startDate);

    if (Number.isNaN(programmeStart.getTime())) {
      return res.status(400).json({
        success: false,
        message: "Invalid programme start date",
      });
    }

    if (endDate) {
      const programmeEnd = new Date(endDate);

      if (
        Number.isNaN(programmeEnd.getTime()) ||
        programmeEnd <= programmeStart
      ) {
        return res.status(400).json({
          success: false,
          message: "End date must be later than start date",
        });
      }
    }

    // Upload image to Cloudinary if a file was provided
    let uploadedImage = null;

    if (req.file) {
      uploadedImage = await uploadToCloudinary(req.file.buffer);
    }

    // Create programme
    const programme = await Programme.create({
      title,
      description,
      category,
      startDate: programmeStart,
      endDate: endDate || null,
      venue,
      address,
      capacity,
      registrationApproval,

      // Save Cloudinary image details
      image: uploadedImage || {
        url: null,
        public_id: null,
      },

      // Get organizer ID from authenticated user
      organizer: req.user._id,
    });

    return res.status(201).json({
      success: true,
      message: "Programme created successfully",
      programme,
    });
  } catch (error) {
    next(error);
  }
};

// Get My Programmes
export const getMyProgrammes = async (req, res, next) => {
  try {
    const { page, limit, skip } = req.pagination;

    const filter = {
      organizer: req.user._id,
    };

    // Fetch programmes and total count together
    const [programmes, total] = await Promise.all([
      Programme.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit),

      Programme.countDocuments(filter),
    ]);

    return res.status(200).json({
      success: true,
      programmes,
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

// getPublicProgrammes.
export const getPublicProgrammes = async (req, res, next) => {
  try {
    const { page, limit, skip } = req.pagination;

    const { category, search, startDate } = req.query;

    // Only show published programmes
    const filter = { status: "published" };

    // Filter by category
    if (category) {
      filter.category = category.toLowerCase();
    }

    // Search by programme title
    if (search?.trim()) {
      filter.title = {
        $regex: escapeRegex(search.trim()),
        $options: "i",
      };
    }

    // Filter by start date
    if (startDate) {
      // Require YYYY-MM-DD
      if (!/^\d{4}-\d{2}-\d{2}$/.test(startDate)) {
        return res.status(400).json({
          success: false,
          message: "Start date must use YYYY-MM-DD format",
        });
      }
      const date = new Date(`${startDate}T00:00:00.000Z`);

      // Ensure the date actually exists
      if (date.toISOString().slice(0, 10) !== startDate) {
        return res.status(400).json({
          success: false,
          message: "Please provide a valid start date",
        });
      }

      const nextDay = new Date(date);
      nextDay.setUTCDate(nextDay.getUTCDate() + 1);

      filter.startDate = {
        $gte: date,
        $lt: nextDay,
      };
    }

    const [programmes, total] = await Promise.all([
      Programme.find(filter)
        .select("-__v")
        .sort({ startDate: 1 })
        .skip(skip)
        .limit(limit),

      Programme.countDocuments(filter),
    ]);

    return res.status(200).json({
      success: true,
      message: "Programmes fetched successfully",
      programmes,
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

// get programme by id
export const getProgrammeBySlug = async (req, res, next) => {
  try {
    const { slug } = req.params;

    let programme;

    // Check whether the supplied value is a MongoDB ObjectId
    if (mongoose.isValidObjectId(slug)) {
      programme = await Programme.findOne({
        _id: slug,
        status: "published",
      });
    }

    // If it wasn't found by ID, search using the slug
    if (!programme) {
      programme = await Programme.findOne({
        slug,
        status: "published",
      });
    }

    // Check if programme exists
    if (!programme) {
      return res.status(404).json({
        success: false,
        message: "Programme not found",
      });
    }

    // Return programme
    return res.status(200).json({
      success: true,
      message: "Programme fetched successfully",
      programme,
    });
  } catch (error) {
    next(error);
  }
};

// Update programme
export const updateProgramme = async (req, res, next) => {
  let uploadedImage = null;

  try {
    const { slug } = req.params;

    const programme = await findOrganizerProgramme(slug, req.user._id);

    if (!programme) {
      return res.status(404).json({
        success: false,
        message: "Programme not found",
      });
    }

    const allowedFields = [
      "title",
      "description",
      "category",
      "startDate",
      "endDate",
      "venue",
      "address",
      "capacity",
      "registrationApproval",
    ];

    const updates = {};

    for (const field of allowedFields) {
      if (req.body[field] !== undefined) {
        updates[field] = req.body[field];
      }
    }

    // Validate that at least one update was provided
    if (Object.keys(updates).length === 0 && !req.file) {
      return res.status(400).json({
        success: false,
        message: "Please provide at least one valid field to update",
      });
    }

    // Validate final start date
    const finalStartDate = new Date(updates.startDate ?? programme.startDate);

    if (Number.isNaN(finalStartDate.getTime())) {
      return res.status(400).json({
        success: false,
        message: "Invalid programme start date",
      });
    }

    // Validate final end date
    const finalEndDate =
      updates.endDate !== undefined
        ? updates.endDate
          ? new Date(updates.endDate)
          : null
        : programme.endDate;

    if (finalEndDate && Number.isNaN(finalEndDate.getTime())) {
      return res.status(400).json({
        success: false,
        message: "Invalid programme end date",
      });
    }

    if (finalEndDate && finalEndDate <= finalStartDate) {
      return res.status(400).json({
        success: false,
        message: "End date must be later than start date",
      });
    }

    updates.startDate = finalStartDate;
    updates.endDate = finalEndDate;

    // Keep the previous image public ID
    const previousImageId = programme.image?.public_id;

    // Upload replacement image if provided
    if (req.file) {
      uploadedImage = await uploadToCloudinary(req.file.buffer);
      updates.image = uploadedImage;
    }

    // Apply updates
    Object.assign(programme, updates);

    // Save programme
    try {
      await programme.save();
    } catch (saveError) {
      // Remove newly uploaded image if database save fails
      if (uploadedImage) {
        await cloudinary.uploader
          .destroy(uploadedImage.public_id)
          .catch((error) => console.error("New image cleanup failed:", error));
      }

      throw saveError;
    }

    // Delete previous image only after successful database save
    if (uploadedImage && previousImageId) {
      try {
        await cloudinary.uploader.destroy(previousImageId);
      } catch (error) {
        console.error("Previous image cleanup failed:", error);
      }
    }

    return res.status(200).json({
      success: true,
      message: "Programme updated successfully",
      programme,
    });
  } catch (error) {
    next(error);
  }
};

// Cancel programme
export const cancelProgramme = async (req, res, next) => {
  try {
    const { slug } = req.params;

    const programme = await findOrganizerProgramme(slug, req.user._id);

    if (!programme) {
      return res.status(404).json({
        success: false,
        message: "Programme not found",
      });
    }

    // Check if already cancelled
    if (programme.status === "cancelled") {
      return res.status(400).json({
        success: false,
        message: "This programme has already been cancelled",
      });
    }

    // 4. Cancel programme
    programme.status = "cancelled";

    await programme.save();

    return res.status(200).json({
      success: true,
      message: "Programme cancelled successfully",
    });
  } catch (error) {
    next(error);
  }
};

// Delete programme image
export const deleteProgrammeImage = async (req, res, next) => {
  try {
    const { slug } = req.params;

    // Find programme belonging to logged-in organiser
    const programme = await findOrganizerProgramme(slug, req.user._id);

    if (!programme) {
      return res.status(404).json({
        success: false,
        message: "Programme not found",
      });
    }

    // Check whether programme has an image
    if (!programme.image?.public_id) {
      return res.status(404).json({
        success: false,
        message: "This programme has no image to delete",
      });
    }

    // Store Cloudinary public ID before clearing it
    const imagePublicId = programme.image.public_id;

    // Remove image details from programme
    programme.image = {
      url: null,
      public_id: null,
    };

    // Save database changes first
    await programme.save();

    try {
      const result = await cloudinary.uploader.destroy(imagePublicId);

      if (result.result !== "ok" && result.result !== "not found") {
        console.error("Cloudinary image deletion was not confirmed:", result);
      }
    } catch (cloudinaryError) {
      // Database is already updated; log cleanup failure for later retry
      console.error("Cloudinary image deletion failed:", cloudinaryError);
    }

    return res.status(200).json({
      success: true,
      message: "Programme image deleted successfully",
      programme,
    });
  } catch (error) {
    next(error);
  }
};
