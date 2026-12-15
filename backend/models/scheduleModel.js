const mongoose = require("mongoose");

const attachmentSchema = new mongoose.Schema(
  {
    name: { type: String, required: true },
    type: { type: String, default: "" },
    size: { type: Number, default: 0 },
    data: { type: String, default: "" },
  },
  { _id: false }
);

const scheduleSchema = new mongoose.Schema(
  {
    client: { type: String, required: true, trim: true },
    status: {
      type: String,
      enum: ["Scheduled", "Completed", "Postponed", "Cancelled"],
      default: "Scheduled",
    },
    project: { type: String, default: "", trim: true },
    dateTime: { type: Date, required: true },
    time: { type: String, default: "", trim: true },
    postponedDate: { type: Date, default: null },
    postponedTime: { type: String, default: "", trim: true },
    mode: {
      type: String,
      enum: ["Online", "Offline"],
      default: "Online",
    },
    location: { type: String, default: "", trim: true },
    additionalParticipants: { type: String, default: "", trim: true },
    title: { type: String, required: true, trim: true },
    highlights: { type: String, default: "", trim: true },
    description: { type: String, default: "", trim: true },
    attachments: { type: [attachmentSchema], default: [] },
    minutesOfMeeting: { type: String, default: "", trim: true },
    createdBy: { type: String, default: "" },
  },
  { timestamps: true }
);

module.exports = mongoose.model("Schedule", scheduleSchema);
