const express = require("express");
const router = express.Router();
const {
  getSchedules,
  getScheduleById,
  createSchedule,
  updateSchedule,
  updateScheduleStatus,
  deleteSchedule,
} = require("../controllers/scheduleController");

router.get("/", getSchedules);
router.get("/:id", getScheduleById);
router.post("/", createSchedule);
router.put("/:id", updateSchedule);
router.patch("/:id/status", updateScheduleStatus);
router.delete("/:id", deleteSchedule);

module.exports = router;
