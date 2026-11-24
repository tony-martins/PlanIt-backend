import mongoose from "mongoose";

const registrationSchema = new mongoose.Schema(
  {
    // Programme the attendee is registering for
    programme: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Programme",
      required: true,
    },

    // User account, optional because guests can register
    attendee: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null,
    },

    // Attendee information
    name: {
      type: String,
      required: [true, "Attendee name is required"],
      trim: true,
    },

    email: {
      type: String,
      required: [true, "Attendee email is required"],
      trim: true,
      lowercase: true,
    },

    phoneNo: {
      type: String,
      required: [true, "Attendee phone number is required"],
      trim: true,
    },

    // Registration approval status
    status: {
      type: String,
      enum: ["pending", "approved", "rejected", "cancelled"],
      default: "pending",
    },

    // Ticket verification fields
    ticketToken: {
      type: String,
      default: null,
      select: false,
    },

    checkedIn: {
      type: Boolean,
      default: false,
    },

    checkedInAt: {
      type: Date,
      default: null,
    },
  },
  { timestamps: true },
);

// Prevent the same email from registering twice
// for the same programme
registrationSchema.index({ programme: 1, email: 1 }, { unique: true });

// Ensure every generated ticket token is unique
registrationSchema.index(
  { ticketToken: 1 },
  {
    unique: true,
    partialFilterExpression: {
      ticketToken: { $type: "string" },
    },
  },
);

const Registration = mongoose.model("Registration", registrationSchema);

export default Registration;
