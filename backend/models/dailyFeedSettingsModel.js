const mongoose = require("mongoose");

const dailyFeedSettingsSchema = new mongoose.Schema(
  {
    key: {
      type: String,
      default: "default",
      unique: true,
    },
    mcaState: {
      type: String,
      default: "ALL",
    },
  },
  {
    timestamps: true,
  }
);

module.exports = mongoose.model("DailyFeedSettings", dailyFeedSettingsSchema);
