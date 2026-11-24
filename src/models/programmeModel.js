import mongoose from "mongoose";

const programmeSchema = new mongoose.Schema(
  {
    // Basic programme information
    title: {
      type: String,
      required: [true, "Programme title is required"],
      trim: true,
    },
    slug: {
      type: String,
      unique: true,
      sparse: true,
      lowercase: true,
      trim: true,
    },
    description: {
      type: String,
      required: [true, "Programme description is required"],
      trim: true,
    },

    category: {
      type: String,
      required: [true, "Programme category is required"],
      enum: [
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
      ],
    },
    // Programme date and time
    startDate: {
      type: Date,
      required: [true, "Programme start date is required"],
    },
    endDate: {
      type: Date,
      default: null,
    },
    // Venue information
    venue: {
      type: String,
      required: [true, "Programme venue is required"],
      trim: true,
    },
    address: {
      type: String,
      required: [true, "Programme address is required"],
      trim: true,
    },
    // Maximum number of people who can register
    capacity: {
      type: Number,
      required: [true, "Programme capacity is required"],
      min: [1, "Capacity must be at least 1"],
    },
    // Programme banner or flyer image
    image: {
      url: {
        type: String,
        default: null,
      },
      public_id: {
        type: String,
        default: null,
      },
    },
    // Who can approve registrations?
    registrationApproval: {
      type: String,
      enum: ["automatic", "manual"],
      default: "automatic",
    },
    // Programme visibility/status
    status: {
      type: String,
      enum: ["published", "cancelled"],
      default: "published",
    },
    // The user who created this programme
    organizer: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
  },
  { timestamps: true },
);

programmeSchema.pre("validate", function () {
  // Generate slug when creating a programme
  // or when its title changes
  if (this.isNew || this.isModified("title")) {
    const baseSlug = this.title
      .normalize("NFKD")
      .replace(/[\u0300-\u036f]/g, "")
      .toLowerCase()
      .trim()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "");

    const uniqueSuffix = this._id.toString().slice(-8);

    this.slug = `${baseSlug || "programme"}-${uniqueSuffix}`;
  }
});

const Programme = mongoose.model("Programme", programmeSchema);

export default Programme;
