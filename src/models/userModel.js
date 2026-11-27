import mongoose from "mongoose";
import bcrypt from "bcrypt";

const userSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, "Name is required"],
      trim: true,
    },
    email: {
      type: String,
      required: [true, "Email is required"],
      trim: true,
      unique: true,
      lowercase: true,
    },
    password: {
      type: String,
      required: [true, "Password is required"],
      minlength: 8,
      select: false,
    },
    phoneNo: {
      default: null,
      type: String,
      trim: true,
    },
    avatar: {
      url: {
        type: String,
        default: "",
      },
      public_id: {
        type: String,
        default: "",
      },
    },
    role: {
      enum: ["user", "admin"],
      default: "user",
      type: String,
    },
    accountType: {
      type: String,
      enum: ["individual", "organization"],
      default: "individual",
    },
    isSuspended: {
      type: Boolean,
      default: false,
    },

    suspensionReason: {
      type: String,
      default: null,
      trim: true,
    },
    refresh_token: {
      type: String,
      select: false,
    },
    tokenVersion: {
      type: Number,
      default: 0,
      select: false,
    },
  },
  { timestamps: true },
);

// hash password before saving
userSchema.pre("save", async function () {
  if (!this.isModified("password")) return;

  this.password = await bcrypt.hash(this.password, 12);
});

// return user information without crictical or sensitive field
userSchema.methods.toJSON = function () {
  const user = this.toObject();

  delete user.password;
  delete user.refresh_token;
  delete user.tokenVersion;
  delete user.__v;

  return user;
};

const User = mongoose.model("User", userSchema);

export default User;
