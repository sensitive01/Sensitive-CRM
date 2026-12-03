const DailyFeedLead = require("../models/dailyFeedLeadModel");
const Lead = require("../models/leadModel");
const {
  runFullSync,
  importFeedRecords,
  resolveBestPhone,
  getProviderStatus,
  getSavedMcaState,
  saveMcaState,
} = require("../utils/dailyFeedService");

const getDailyFeeds = async (req, res) => {
  try {
    const {
      source = "ALL",
      crmStatus = "ALL",
      search = "",
      hasPhone = "false",
      todayOnly = "false",
      startDate = "",
      endDate = "",
      page = 1,
      limit = 50,
    } = req.query;

    const query = {};
    if (source && source !== "ALL") query.source = source;
    if (crmStatus && crmStatus !== "ALL") query.crmStatus = crmStatus;
    if (hasPhone === "true") query.phone = { $nin: ["", null] };

    const today = new Date().toISOString().slice(0, 10);
    if (todayOnly === "true") {
      query.fetchedDate = today;
    } else if (startDate || endDate) {
      query.fetchedDate = {};
      if (startDate) query.fetchedDate.$gte = startDate;
      if (endDate) query.fetchedDate.$lte = endDate;
    }

    if (search && search.trim()) {
      const escaped = search.trim().replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
      const regex = new RegExp(escaped, "i");
      query.$or = [
        { companyName: regex },
        { contactName: regex },
        { tradeName: regex },
        { legalName: regex },
        { domain: regex },
        { cin: regex },
        { gstin: regex },
        { phone: regex },
        { email: regex },
        { state: regex },
        { city: regex },
        { registrar: regex },
        { roc: regex },
      ];
    }

    const pageNum = Math.max(Number(page) || 1, 1);
    const limitNum = Math.min(Math.max(Number(limit) || 50, 1), 200);

    const [items, totalFiltered, summaryAgg] = await Promise.all([
      DailyFeedLead.find(query)
        .sort({ createdAt: -1 })
        .skip((pageNum - 1) * limitNum)
        .limit(limitNum)
        .lean(),
      DailyFeedLead.countDocuments(query),
      DailyFeedLead.aggregate([
        {
          $group: {
            _id: null,
            total: { $sum: 1 },
            domainCount: {
              $sum: { $cond: [{ $eq: ["$source", "DOMAIN"] }, 1, 0] },
            },
            mcaCount: {
              $sum: { $cond: [{ $eq: ["$source", "MCA"] }, 1, 0] },
            },
            gstCount: {
              $sum: { $cond: [{ $eq: ["$source", "GST"] }, 1, 0] },
            },
            withPhoneCount: {
              $sum: {
                $cond: [
                  { $and: [{ $ne: ["$phone", ""] }, { $ne: ["$phone", null] }] },
                  1,
                  0,
                ],
              },
            },
            convertedCount: {
              $sum: { $cond: [{ $eq: ["$crmStatus", "Converted"] }, 1, 0] },
            },
            todayCount: {
              $sum: { $cond: [{ $eq: ["$fetchedDate", today] }, 1, 0] },
            },
          },
        },
      ]),
    ]);

    const summary = summaryAgg[0] || {
      total: 0,
      domainCount: 0,
      mcaCount: 0,
      gstCount: 0,
      withPhoneCount: 0,
      convertedCount: 0,
      todayCount: 0,
    };

    const savedMcaState = await getSavedMcaState();

    res.status(200).json({
      items,
      totalFiltered,
      page: pageNum,
      totalPages: Math.max(Math.ceil(totalFiltered / limitNum), 1),
      summary,
      providerStatus: getProviderStatus(),
      settings: {
        mcaState: savedMcaState,
      },
    });
  } catch (error) {
    console.error("Error fetching daily feeds:", error);
    res.status(500).json({ message: "Failed to fetch daily feeds", error: error.message });
  }
};

const syncDailyFeeds = async (req, res) => {
  try {
    const { source = "ALL", limit = 20, tld = ".in", enrichPhones = true, mcaState } = req.body || {};
    const report = await runFullSync({ source, limit, tld, enrichPhones, mcaState });
    res.status(200).json({ message: "Sync completed", report });
  } catch (error) {
    console.error("Error syncing daily feeds:", error);
    res.status(500).json({ message: "Sync failed", error: error.message });
  }
};

const updateDailyFeedSettings = async (req, res) => {
  try {
    const { mcaState = "ALL" } = req.body || {};
    const saved = await saveMcaState(mcaState);
    res.status(200).json({ message: "Settings updated", settings: { mcaState: saved } });
  } catch (error) {
    console.error("Error updating feed settings:", error);
    res.status(500).json({ message: "Failed to update settings", error: error.message });
  }
};

const importDailyFeeds = async (req, res) => {
  try {
    const { source = "DOMAIN", csvText, rows, enrichRDAP = true, enrichPhones = true } =
      req.body || {};
    if (!["DOMAIN", "MCA", "GST"].includes(source)) {
      return res.status(400).json({ message: "Invalid source. Use DOMAIN, MCA, or GST." });
    }
    const result = await importFeedRecords({
      source,
      csvText,
      rows,
      enrichRDAP,
      enrichPhones,
    });
    res.status(200).json({ message: "Import completed", result });
  } catch (error) {
    console.error("Error importing feeds:", error);
    res.status(400).json({ message: error.message || "Import failed" });
  }
};

const enrichSinglePhone = async (req, res) => {
  try {
    const record = await DailyFeedLead.findById(req.params.id);
    if (!record) return res.status(404).json({ message: "Record not found" });

    const phoneInfo = await resolveBestPhone({
      domain: record.domain,
      companyName: record.companyName || record.tradeName || record.legalName,
      state: record.state || record.city,
      rdapPhone: "",
      existingEmail: record.email,
    });

    if (phoneInfo.phone) {
      record.phone = phoneInfo.phone;
      record.phoneSource = phoneInfo.phoneSource;
    }
    if (phoneInfo.email && !record.email) record.email = phoneInfo.email;
    if (phoneInfo.website && !record.website) record.website = phoneInfo.website;

    await record.save();
    res.status(200).json({ message: "Phone enrichment completed", data: record });
  } catch (error) {
    console.error("Error enriching phone:", error);
    res.status(500).json({ message: "Phone enrichment failed", error: error.message });
  }
};

const convertToCrmLead = async (req, res) => {
  try {
    const record = await DailyFeedLead.findById(req.params.id);
    if (!record) return res.status(404).json({ message: "Record not found" });

    if (record.convertedLeadId) {
      return res.status(200).json({
        message: "Already converted to Enquiries",
        data: record,
      });
    }

    const identifier = record.domain || record.cin || record.gstin || record._id;
    const newLead = new Lead({
      name: record.contactName || record.companyName || String(identifier),
      contact: record.phone || "N/A",
      email: record.email || `${String(identifier).replace(/[^a-zA-Z0-9.-]/g, "")}@pending.local`,
      requirements: `${record.source} Daily Lead (${record.feedProvider || "Automated Feed"})`,
      company: record.companyName || record.tradeName || record.legalName || record.domain || "",
      location: [record.city, record.state, record.address].filter(Boolean).join(", "),
      links: record.website || (record.domain ? `https://${record.domain}` : ""),
      comments: [
        record.domain ? `Domain: ${record.domain}` : "",
        record.cin ? `CIN: ${record.cin}` : "",
        record.gstin ? `GSTIN: ${record.gstin}` : "",
        record.registrar ? `Registrar: ${record.registrar}` : "",
        record.registrationDate ? `Reg Date: ${record.registrationDate}` : "",
      ]
        .filter(Boolean)
        .join(" | "),
      status: "Pending",
    });

    await newLead.save();

    record.crmStatus = "Converted";
    record.convertedLeadId = newLead._id;
    await record.save();

    res.status(201).json({
      message: "Converted to CRM Enquiry successfully",
      data: record,
      lead: newLead,
    });
  } catch (error) {
    console.error("Error converting to CRM lead:", error);
    res.status(500).json({ message: "Conversion failed", error: error.message });
  }
};

const updateFeedStatus = async (req, res) => {
  try {
    const { crmStatus } = req.body;
    const record = await DailyFeedLead.findByIdAndUpdate(
      req.params.id,
      { crmStatus },
      { new: true }
    );
    if (!record) return res.status(404).json({ message: "Record not found" });
    res.status(200).json({ message: "Status updated", data: record });
  } catch (error) {
    res.status(500).json({ message: "Failed to update status", error: error.message });
  }
};

const deleteFeedRecord = async (req, res) => {
  try {
    const deleted = await DailyFeedLead.findByIdAndDelete(req.params.id);
    if (!deleted) return res.status(404).json({ message: "Record not found" });
    res.status(200).json({ message: "Deleted successfully" });
  } catch (error) {
    res.status(500).json({ message: "Failed to delete record", error: error.message });
  }
};

module.exports = {
  getDailyFeeds,
  syncDailyFeeds,
  updateDailyFeedSettings,
  importDailyFeeds,
  enrichSinglePhone,
  convertToCrmLead,
  updateFeedStatus,
  deleteFeedRecord,
};
