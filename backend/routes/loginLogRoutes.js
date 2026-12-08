const express = require("express");
const router = express.Router();
const { getLoginLogs, deleteLoginLog } = require("../controllers/loginLogController");

router.get("/", getLoginLogs);
router.delete("/:id", deleteLoginLog);

module.exports = router;
