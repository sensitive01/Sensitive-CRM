const Schedule = require("../models/scheduleModel");

// Get all schedules (with optional status/search/mode filters)
exports.getSchedules = async (req, res) => {
  try {
    const { status, mode, search } = req.query;
    const query = {};

    if (status && status !== "All") {
      query.status = status;
    }
    if (mode && mode !== "All") {
      query.mode = mode;
    }
    if (search && search.trim()) {
      const regex = new RegExp(search.trim(), "i");
      query.$or = [
        { client: regex },
        { project: regex },
        { title: regex },
        { location: regex },
        { additionalParticipants: regex },
      ];
    }

    const schedules = await Schedule.find(query).sort({ dateTime: -1, createdAt: -1 });
    res.status(200).json({ success: true, data: schedules });
  } catch (error) {
    console.error("Error fetching schedules:", error);
    res.status(500).json({ success: false, message: "Failed to fetch schedules", error: error.message });
  }
};

// Get single schedule by ID
exports.getScheduleById = async (req, res) => {
  try {
    const schedule = await Schedule.findById(req.params.id);
    if (!schedule) {
      return res.status(404).json({ success: false, message: "Schedule not found" });
    }
    res.status(200).json({ success: true, data: schedule });
  } catch (error) {
    console.error("Error fetching schedule:", error);
    res.status(500).json({ success: false, message: "Failed to fetch schedule", error: error.message });
  }
};

// Create schedule
exports.createSchedule = async (req, res) => {
  try {
    const schedule = new Schedule(req.body);
    const saved = await schedule.save();
    res.status(201).json({ success: true, data: saved, message: "Schedule created successfully" });
  } catch (error) {
    console.error("Error creating schedule:", error);
    res.status(400).json({ success: false, message: "Failed to create schedule", error: error.message });
  }
};

// Update schedule
exports.updateSchedule = async (req, res) => {
  try {
    const updated = await Schedule.findByIdAndUpdate(
      req.params.id,
      { $set: req.body },
      { new: true, runValidators: true }
    );
    if (!updated) {
      return res.status(404).json({ success: false, message: "Schedule not found" });
    }
    res.status(200).json({ success: true, data: updated, message: "Schedule updated successfully" });
  } catch (error) {
    console.error("Error updating schedule:", error);
    res.status(400).json({ success: false, message: "Failed to update schedule", error: error.message });
  }
};

// Update status & optional Minutes of Meeting
exports.updateScheduleStatus = async (req, res) => {
  try {
    const { status, minutesOfMeeting, postponedDate, postponedTime } = req.body;
    const allowedStatuses = ["Scheduled", "Completed", "Postponed", "Cancelled"];
    if (!allowedStatuses.includes(status)) {
      return res.status(400).json({ success: false, message: "Invalid status value" });
    }

    const updateFields = { status };
    if (status === "Completed" && minutesOfMeeting !== undefined) {
      updateFields.minutesOfMeeting = minutesOfMeeting;
    }
    if (status === "Postponed") {
      if (postponedDate) updateFields.postponedDate = postponedDate;
      if (postponedTime !== undefined) updateFields.postponedTime = postponedTime;
    }

    const updated = await Schedule.findByIdAndUpdate(
      req.params.id,
      { $set: updateFields },
      { new: true, runValidators: true }
    );

    if (!updated) {
      return res.status(404).json({ success: false, message: "Schedule not found" });
    }

    res.status(200).json({ success: true, data: updated, message: "Schedule status updated" });
  } catch (error) {
    console.error("Error updating schedule status:", error);
    res.status(400).json({ success: false, message: "Failed to update status", error: error.message });
  }
};

// Delete schedule
exports.deleteSchedule = async (req, res) => {
  try {
    const deleted = await Schedule.findByIdAndDelete(req.params.id);
    if (!deleted) {
      return res.status(404).json({ success: false, message: "Schedule not found" });
    }
    res.status(200).json({ success: true, message: "Schedule deleted successfully" });
  } catch (error) {
    console.error("Error deleting schedule:", error);
    res.status(500).json({ success: false, message: "Failed to delete schedule", error: error.message });
  }
};
