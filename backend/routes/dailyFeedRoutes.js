const express = require("express");
const router = express.Router();
const {
  getDailyFeeds,
  syncDailyFeeds,
  updateDailyFeedSettings,
  importDailyFeeds,
  enrichSinglePhone,
  convertToCrmLead,
  updateFeedStatus,
  deleteFeedRecord,
  bulkDeleteFeedRecords,
} = require("../controllers/dailyFeedController");

router.get("/", getDailyFeeds);
router.post("/sync", syncDailyFeeds);
router.put("/settings", updateDailyFeedSettings);
router.post("/import", importDailyFeeds);
router.post("/enrich-phone/:id", enrichSinglePhone);
router.post("/convert/:id", convertToCrmLead);
router.patch("/:id/status", updateFeedStatus);
router.post("/bulk-delete", bulkDeleteFeedRecords);
router.delete("/:id", deleteFeedRecord);

module.exports = router;
