const LoginLog = require("../models/loginLogSchema");

const getLoginLogs = async (req, res) => {
  try {
    const page = Math.max(parseInt(req.query.page, 10) || 1, 1);
    const limit = Math.min(Math.max(parseInt(req.query.limit, 10) || 25, 1), 100);
    const search = String(req.query.search || "").trim();
    const status = String(req.query.status || "ALL").trim();
    const loginMethod = String(req.query.loginMethod || "ALL").trim();

    const query = {};
    if (status && status !== "ALL") {
      query.status =
        status === "FAILED_OR_INACTIVE"
          ? { $in: ["Failed", "Inactive"] }
          : status;
    }
    if (loginMethod && loginMethod !== "ALL") {
      query.loginMethod = loginMethod;
    }
    if (search) {
      const regex = new RegExp(search.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "i");
      query.$or = [
        { email: regex },
        { name: regex },
        { ipAddress: regex },
        { location: regex },
        { browser: regex },
        { os: regex },
      ];
    }

    const [logs, total, statsAgg] = await Promise.all([
      LoginLog.find(query)
        .sort({ createdAt: -1 })
        .skip((page - 1) * limit)
        .limit(limit)
        .lean(),
      LoginLog.countDocuments(query),
      LoginLog.aggregate([
        {
          $group: {
            _id: "$status",
            count: { $sum: 1 },
          },
        },
      ]),
    ]);

    const stats = {
      total: 0,
      successCount: 0,
      unregisteredCount: 0,
      inactiveCount: 0,
      failedCount: 0,
    };
    for (const item of statsAgg) {
      stats.total += item.count;
      if (item._id === "Success") stats.successCount = item.count;
      else if (item._id === "Unregistered") stats.unregisteredCount = item.count;
      else if (item._id === "Inactive") stats.inactiveCount = item.count;
      else if (item._id === "Failed") stats.failedCount = item.count;
    }

    return res.status(200).json({
      logs,
      total,
      page,
      totalPages: Math.max(Math.ceil(total / limit), 1),
      stats,
    });
  } catch (err) {
    console.error("Error fetching login logs:", err);
    return res.status(500).json({ message: "Failed to fetch login logs" });
  }
};

const deleteLoginLog = async (req, res) => {
  try {
    await LoginLog.findByIdAndDelete(req.params.id);
    return res.status(200).json({ message: "Login log deleted" });
  } catch (err) {
    console.error("Error deleting login log:", err);
    return res.status(500).json({ message: "Failed to delete login log" });
  }
};

module.exports = {
  getLoginLogs,
  deleteLoginLog,
};
