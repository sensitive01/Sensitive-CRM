const mongoose = require("mongoose");

const loginLogSchema = new mongoose.Schema(
  {
    email: { type: String, trim: true, index: true, default: "" },
    name: { type: String, trim: true, default: "" },
    picture: { type: String, trim: true, default: "" },
    loginMethod: {
      type: String,
      enum: ["Google", "Email OTP"],
      required: true,
    },
    status: {
      type: String,
      enum: ["Success", "Unregistered", "Inactive", "Failed"],
      required: true,
    },
    reason: { type: String, default: "" },
    role: { type: String, default: "" },
    empId: { type: String, default: "" },
    ipAddress: { type: String, default: "" },
    location: { type: String, default: "" },
    deviceType: { type: String, default: "Desktop" },
    browser: { type: String, default: "Unknown" },
    os: { type: String, default: "Unknown" },
    userAgent: { type: String, default: "" },
  },
  { timestamps: true }
);

loginLogSchema.index({ createdAt: -1 });

module.exports = mongoose.model("LoginLog", loginLogSchema);
