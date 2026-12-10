const mongoose = require("mongoose");
const DailyFeedLead = require("../models/dailyFeedLeadModel");
const Lead = require("../models/leadModel");
const Employee = require("../models/employeeSchema");
const Admin = require("../models/superadminModel");
const {
  runFullSync,
  importFeedRecords,
  resolveBestPhone,
  getProviderStatus,
  getSavedMcaState,
  saveMcaState,
} = require("../utils/dailyFeedService");

const FOLLOW_UP_STATUSES = [
  "Follow Up",
  "Callback",
  "Contacted",
  "Busy / RNR",
  "Interested",
  "Quotation Sent",
  "Schedule Meeting",
];

const CLOSED_STATUSES = [
  "Not Interested",
  "No Requirements",
  "Invalid Number",
  "Ignored",
];

const getDailyFeeds = async (req, res) => {
  try {
    const {
      source = "ALL",
      crmStatus = "ALL",
      leadView = "",
      followUpDue = "ALL",
      search = "",
      hasPhone = "false",
      todayOnly = "false",
      startDate = "",
      endDate = "",
      dateField = "fetchedDate",
      extension = "",
      country = "",
      state = "",
      city = "",
      exportAll = "false",
      convertedOnly = "false",
      excludeConverted = "false",
      page = 1,
      limit = 10,
    } = req.query;

    const effectiveView =
      leadView || (convertedOnly === "true" ? "converted" : "");

    const query = {};
    if (source && source !== "ALL") query.source = source;

    if (effectiveView === "converted") {
      query.crmStatus = "Converted";
    } else if (effectiveView === "followup") {
      query.crmStatus =
        crmStatus && FOLLOW_UP_STATUSES.includes(crmStatus)
          ? crmStatus
          : { $in: FOLLOW_UP_STATUSES };
    } else if (effectiveView === "closed") {
      query.crmStatus =
        crmStatus && CLOSED_STATUSES.includes(crmStatus)
          ? crmStatus
          : { $in: CLOSED_STATUSES };
    } else if (effectiveView === "daily") {
      query.crmStatus = "New";
    } else if (crmStatus && crmStatus !== "ALL") {
      query.crmStatus = crmStatus;
    } else if (excludeConverted === "true") {
      query.crmStatus = { $ne: "Converted" };
    }

    if (hasPhone === "true") query.phone = { $nin: ["", null] };

    const today = new Date().toISOString().slice(0, 10);
    if (effectiveView === "followup" && followUpDue === "today") {
      query.nextFollowUpDate = today;
    } else if (effectiveView === "followup" && followUpDue === "overdue") {
      query.nextFollowUpDate = { $gt: "", $lt: today };
    }

    if (todayOnly === "true") {
      query.fetchedDate = today;
    } else if (startDate || endDate) {
      if (dateField === "convertedAt") {
        const range = {};
        if (startDate) {
          const start = new Date(`${startDate}T00:00:00.000Z`);
          if (!isNaN(start)) range.$gte = start;
        }
        if (endDate) {
          const end = new Date(`${endDate}T23:59:59.999Z`);
          if (!isNaN(end)) range.$lte = end;
        }
        if (Object.keys(range).length > 0) query.convertedAt = range;
      } else if (dateField === "registrationDate") {
        const range = {};
        if (startDate) range.$gte = startDate;
        if (endDate) range.$lte = `${endDate}T23:59:59.999Z`;
        query.registrationDate = range;
      } else if (dateField === "nextFollowUpDate") {
        const range = { $gt: "" };
        if (startDate) range.$gte = startDate;
        if (endDate) range.$lte = endDate;
        query.nextFollowUpDate = range;
      } else {
        query.fetchedDate = {};
        if (startDate) query.fetchedDate.$gte = startDate;
        if (endDate) query.fetchedDate.$lte = endDate;
      }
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
        { convertedByName: regex },
        { convertedByEmpId: regex },
        { convertedByRole: regex },
        { assignedToName: regex },
        { assignedToEmpId: regex },
        { assignedToRole: regex },
        { lastFollowUpNote: regex },
      ];
    }

    const andConditions = [];
    if (extension && extension !== "all") {
      const extClean = extension.trim().replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
      andConditions.push({ domain: new RegExp(`${extClean}$`, "i") });
    }
    if (state && state.trim() && state.trim().toLowerCase() !== "all") {
      const stEsc = state.trim().replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
      const stRegex = new RegExp(stEsc, "i");
      andConditions.push({
        $or: [{ state: stRegex }, { address: stRegex }, { roc: stRegex }],
      });
    }
    if (city && city.trim()) {
      const cityEsc = city.trim().replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
      const cityRegex = new RegExp(cityEsc, "i");
      andConditions.push({
        $or: [{ city: cityRegex }, { address: cityRegex }, { state: cityRegex }],
      });
    }
    if (country && country.trim() && country.trim().toLowerCase() !== "all") {
      const cEsc = country.trim().replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
      const cRegex = new RegExp(cEsc, "i");
      if (country.trim().toLowerCase() === "india") {
        andConditions.push({
          $or: [
            { country: cRegex },
            { address: cRegex },
            { domain: /\.in$/i },
            { source: { $in: ["MCA", "GST"] } },
          ],
        });
      } else {
        andConditions.push({
          $or: [{ country: cRegex }, { address: cRegex }, { state: cRegex }],
        });
      }
    }
    if (andConditions.length > 0) {
      query.$and = andConditions;
    }

    if (exportAll === "true") {
      const items = await DailyFeedLead.find(query)
        .sort({ registrationDate: -1, createdAt: -1 })
        .limit(10000)
        .lean();
      return res.status(200).json({ items, totalFiltered: items.length });
    }

    const pageNum = Math.max(Number(page) || 1, 1);
    const limitNum = Math.min(Math.max(Number(limit) || 10, 1), 200);

    const inViewCond =
      effectiveView === "converted"
        ? { $eq: ["$crmStatus", "Converted"] }
        : effectiveView === "followup"
        ? { $in: ["$crmStatus", FOLLOW_UP_STATUSES] }
        : effectiveView === "closed"
        ? { $in: ["$crmStatus", CLOSED_STATUSES] }
        : effectiveView === "daily"
        ? { $eq: ["$crmStatus", "New"] }
        : excludeConverted === "true"
        ? { $ne: ["$crmStatus", "Converted"] }
        : true;

    const [items, totalFiltered, summaryAgg] = await Promise.all([
      DailyFeedLead.find(query)
        .sort({ registrationDate: -1, createdAt: -1 })
        .skip((pageNum - 1) * limitNum)
        .limit(limitNum)
        .lean(),
      DailyFeedLead.countDocuments(query),
      DailyFeedLead.aggregate([
        ...(source && source !== "ALL" ? [{ $match: { source } }] : []),
        {
          $group: {
            _id: null,
            total: { $sum: { $cond: [inViewCond, 1, 0] } },
            domainCount: {
              $sum: {
                $cond: [{ $and: [inViewCond, { $eq: ["$source", "DOMAIN"] }] }, 1, 0],
              },
            },
            mcaCount: {
              $sum: {
                $cond: [{ $and: [inViewCond, { $eq: ["$source", "MCA"] }] }, 1, 0],
              },
            },
            gstCount: {
              $sum: {
                $cond: [{ $and: [inViewCond, { $eq: ["$source", "GST"] }] }, 1, 0],
              },
            },
            withPhoneCount: {
              $sum: {
                $cond: [
                  {
                    $and: [
                      inViewCond,
                      { $ne: ["$phone", ""] },
                      { $ne: ["$phone", null] },
                    ],
                  },
                  1,
                  0,
                ],
              },
            },
            activeCount: {
              $sum: { $cond: [{ $eq: ["$crmStatus", "New"] }, 1, 0] },
            },
            followUpCount: {
              $sum: { $cond: [{ $in: ["$crmStatus", FOLLOW_UP_STATUSES] }, 1, 0] },
            },
            dueTodayCount: {
              $sum: {
                $cond: [
                  {
                    $and: [
                      { $in: ["$crmStatus", FOLLOW_UP_STATUSES] },
                      { $eq: ["$nextFollowUpDate", today] },
                    ],
                  },
                  1,
                  0,
                ],
              },
            },
            overdueCount: {
              $sum: {
                $cond: [
                  {
                    $and: [
                      { $in: ["$crmStatus", FOLLOW_UP_STATUSES] },
                      { $ne: ["$nextFollowUpDate", ""] },
                      { $ne: ["$nextFollowUpDate", null] },
                      { $lt: ["$nextFollowUpDate", today] },
                    ],
                  },
                  1,
                  0,
                ],
              },
            },
            closedCount: {
              $sum: { $cond: [{ $in: ["$crmStatus", CLOSED_STATUSES] }, 1, 0] },
            },
            followUpLogsCount: {
              $sum: { $size: { $ifNull: ["$followUps", []] } },
            },
            convertedCount: {
              $sum: { $cond: [{ $eq: ["$crmStatus", "Converted"] }, 1, 0] },
            },
            todayCount: {
              $sum: {
                $cond: [
                  { $and: [inViewCond, { $eq: ["$fetchedDate", today] }] },
                  1,
                  0,
                ],
              },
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
      activeCount: 0,
      followUpCount: 0,
      dueTodayCount: 0,
      overdueCount: 0,
      closedCount: 0,
      followUpLogsCount: 0,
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

    if (phoneInfo.phone && !record.phone) {
      record.phone = phoneInfo.phone;
      record.phoneSource = phoneInfo.phoneSource;
    }
    if (phoneInfo.email && !record.email) record.email = phoneInfo.email;
    if (phoneInfo.website && !record.website) record.website = phoneInfo.website;
    if (phoneInfo.address && !record.address) record.address = phoneInfo.address;
    if (phoneInfo.industry && !record.industry) record.industry = phoneInfo.industry;
    if (phoneInfo.siteTitle && !record.siteTitle) record.siteTitle = phoneInfo.siteTitle;
    if (phoneInfo.googleMapsUrl && !record.googleMapsUrl) {
      record.googleMapsUrl = phoneInfo.googleMapsUrl;
    }
    if (phoneInfo.googleRating && !record.googleRating) {
      record.googleRating = phoneInfo.googleRating;
    }

    await record.save();
    res.status(200).json({ message: "Lead enrichment completed", data: record });
  } catch (error) {
    console.error("Error enriching phone:", error);
    res.status(500).json({ message: "Phone enrichment failed", error: error.message });
  }
};

const resolveConvertedActor = async (req) => {
  const body = req.body || {};
  const userId = body.convertedById || req.headers["x-user-id"] || "";

  if (userId && mongoose.Types.ObjectId.isValid(userId)) {
    const emp = await Employee.findById(userId, {
      name: 1,
      empId: 1,
      role: 1,
      officeEmail: 1,
      email: 1,
    }).lean();
    if (emp) {
      return {
        convertedById: String(emp._id),
        convertedByName: emp.name || emp.officeEmail || emp.email || body.convertedByName || "Unknown",
        convertedByEmpId: emp.empId || body.convertedByEmpId || "",
        convertedByRole: emp.role || body.convertedByRole || "",
      };
    }

    const admin = await Admin.findById(userId, {
      name: 1,
      role: 1,
      adminType: 1,
      officeEmail: 1,
    }).lean();
    if (admin) {
      return {
        convertedById: String(admin._id),
        convertedByName: admin.name || admin.officeEmail || body.convertedByName || "Admin",
        convertedByEmpId: "",
        convertedByRole: admin.role || admin.adminType || body.convertedByRole || "Superadmin",
      };
    }
  }

  return {
    convertedById: String(userId || ""),
    convertedByName: body.convertedByName || "",
    convertedByEmpId: body.convertedByEmpId || "",
    convertedByRole: body.convertedByRole || "",
  };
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

    const actor = await resolveConvertedActor(req);
    const convertedByLabel = actor.convertedByName
      ? `${actor.convertedByName}${actor.convertedByRole ? ` (${actor.convertedByRole})` : ""}`
      : "";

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
        record.lastFollowUpNote ? `Follow-Up Note: ${record.lastFollowUpNote}` : "",
        convertedByLabel ? `Converted By: ${convertedByLabel}` : "",
      ]
        .filter(Boolean)
        .join(" | "),
      status: "Pending",
    });

    await newLead.save();

    record.crmStatus = "Converted";
    record.convertedLeadId = newLead._id;
    record.convertedById = actor.convertedById;
    record.convertedByName = actor.convertedByName;
    record.convertedByEmpId = actor.convertedByEmpId;
    record.convertedByRole = actor.convertedByRole;
    record.convertedAt = new Date();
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

const addFollowUp = async (req, res) => {
  try {
    const record = await DailyFeedLead.findById(req.params.id);
    if (!record) return res.status(404).json({ message: "Record not found" });

    const { status = "Follow Up", note = "", nextFollowUpDate = "" } = req.body || {};
    const actor = await resolveConvertedActor(req);
    const cleanNote = String(note || "").trim();
    const cleanNextDate = String(nextFollowUpDate || "").trim();

    record.crmStatus = status || "Follow Up";
    if (!record.assignedToName && actor.convertedByName) {
      record.assignedToId = actor.convertedById;
      record.assignedToName = actor.convertedByName;
      record.assignedToEmpId = actor.convertedByEmpId;
      record.assignedToRole = actor.convertedByRole;
    }

    if (cleanNote) {
      record.lastFollowUpNote = cleanNote;
    }
    record.nextFollowUpDate = cleanNextDate;
    record.lastFollowUpAt = new Date();
    record.followUps.push({
      status: record.crmStatus,
      note: cleanNote,
      nextFollowUpDate: cleanNextDate,
      updatedById: actor.convertedById,
      updatedByName: actor.convertedByName,
      updatedByEmpId: actor.convertedByEmpId,
      updatedByRole: actor.convertedByRole,
      createdAt: new Date(),
    });
    record.followUpCount = record.followUps.length;

    await record.save();
    res.status(200).json({ message: "Follow-up saved", data: record });
  } catch (error) {
    console.error("Error adding follow-up:", error);
    res.status(500).json({ message: "Failed to save follow-up", error: error.message });
  }
};

const updateFeedStatus = async (req, res) => {
  try {
    const { crmStatus, note = "", nextFollowUpDate = "" } = req.body || {};
    const record = await DailyFeedLead.findById(req.params.id);
    if (!record) return res.status(404).json({ message: "Record not found" });

    const actor = await resolveConvertedActor(req);
    record.crmStatus = crmStatus;

    if (crmStatus === "Converted") {
      record.convertedById = actor.convertedById;
      record.convertedByName = actor.convertedByName;
      record.convertedByEmpId = actor.convertedByEmpId;
      record.convertedByRole = actor.convertedByRole;
      record.convertedAt = new Date();
    } else {
      record.convertedById = "";
      record.convertedByName = "";
      record.convertedByEmpId = "";
      record.convertedByRole = "";
      record.convertedAt = null;
    }

    if (crmStatus !== "New" && !record.assignedToName && actor.convertedByName) {
      record.assignedToId = actor.convertedById;
      record.assignedToName = actor.convertedByName;
      record.assignedToEmpId = actor.convertedByEmpId;
      record.assignedToRole = actor.convertedByRole;
    }

    if (FOLLOW_UP_STATUSES.includes(crmStatus) || CLOSED_STATUSES.includes(crmStatus)) {
      const cleanNote = String(note || "").trim();
      const cleanNextDate = String(nextFollowUpDate || "").trim();
      if (cleanNote) record.lastFollowUpNote = cleanNote;
      if (nextFollowUpDate !== undefined && nextFollowUpDate !== "") {
        record.nextFollowUpDate = cleanNextDate;
      }
      record.lastFollowUpAt = new Date();
      record.followUps.push({
        status: crmStatus,
        note: cleanNote || `Status changed to ${crmStatus}`,
        nextFollowUpDate: cleanNextDate,
        updatedById: actor.convertedById,
        updatedByName: actor.convertedByName,
        updatedByEmpId: actor.convertedByEmpId,
        updatedByRole: actor.convertedByRole,
        createdAt: new Date(),
      });
      record.followUpCount = record.followUps.length;
    }

    await record.save();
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

const getFollowUpLogs = async (req, res) => {
  try {
    const {
      source = "ALL",
      crmStatus = "ALL",
      search = "",
      hasPhone = "false",
      todayOnly = "false",
      startDate = "",
      endDate = "",
      dateField = "logDate",
      exportAll = "false",
      page = 1,
      limit = 10,
    } = req.query;

    const leadMatch = { "followUps.0": { $exists: true } };
    if (source && source !== "ALL") leadMatch.source = source;
    if (hasPhone === "true") leadMatch.phone = { $nin: ["", null] };

    const logMatch = {};
    if (crmStatus && crmStatus !== "ALL") {
      logMatch["followUps.status"] = crmStatus;
    }

    const today = new Date().toISOString().slice(0, 10);
    if (todayOnly === "true") {
      logMatch["followUps.createdAt"] = {
        $gte: new Date(`${today}T00:00:00.000Z`),
        $lte: new Date(`${today}T23:59:59.999Z`),
      };
    } else if (startDate || endDate) {
      if (dateField === "nextFollowUpDate") {
        const range = { $gt: "" };
        if (startDate) range.$gte = startDate;
        if (endDate) range.$lte = endDate;
        logMatch["followUps.nextFollowUpDate"] = range;
      } else {
        const range = {};
        if (startDate) {
          const s = new Date(`${startDate}T00:00:00.000Z`);
          if (!isNaN(s)) range.$gte = s;
        }
        if (endDate) {
          const e = new Date(`${endDate}T23:59:59.999Z`);
          if (!isNaN(e)) range.$lte = e;
        }
        if (Object.keys(range).length > 0) {
          logMatch["followUps.createdAt"] = range;
        }
      }
    }

    if (search && search.trim()) {
      const escaped = search.trim().replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
      const regex = new RegExp(escaped, "i");
      logMatch.$or = [
        { companyName: regex },
        { tradeName: regex },
        { legalName: regex },
        { domain: regex },
        { cin: regex },
        { gstin: regex },
        { phone: regex },
        { "followUps.note": regex },
        { "followUps.status": regex },
        { "followUps.updatedByName": regex },
        { "followUps.updatedByEmpId": regex },
        { "followUps.updatedByRole": regex },
      ];
    }

    const pageNum = Math.max(Number(page) || 1, 1);
    const limitNum =
      exportAll === "true"
        ? 10000
        : Math.min(Math.max(Number(limit) || 10, 1), 200);
    const skip = exportAll === "true" ? 0 : (pageNum - 1) * limitNum;

    const pipeline = [
      { $match: leadMatch },
      { $unwind: "$followUps" },
      ...(Object.keys(logMatch).length > 0 ? [{ $match: logMatch }] : []),
      { $sort: { "followUps.createdAt": -1 } },
      {
        $facet: {
          items: [
            { $skip: skip },
            { $limit: limitNum },
            {
              $project: {
                _id: "$followUps._id",
                leadId: "$_id",
                source: 1,
                domain: 1,
                cin: 1,
                gstin: 1,
                companyName: 1,
                tradeName: 1,
                legalName: 1,
                phone: 1,
                phoneSource: 1,
                email: 1,
                website: 1,
                state: 1,
                city: 1,
                address: 1,
                registrar: 1,
                roc: 1,
                registrationDate: 1,
                fetchedDate: 1,
                leadCreatedAt: "$createdAt",
                currentStatus: "$crmStatus",
                assignedToName: 1,
                assignedToRole: 1,
                assignedToEmpId: 1,
                convertedByName: 1,
                convertedByRole: 1,
                convertedByEmpId: 1,
                convertedAt: 1,
                logStatus: "$followUps.status",
                note: "$followUps.note",
                nextFollowUpDate: "$followUps.nextFollowUpDate",
                updatedByName: "$followUps.updatedByName",
                updatedByEmpId: "$followUps.updatedByEmpId",
                updatedByRole: "$followUps.updatedByRole",
                loggedAt: "$followUps.createdAt",
              },
            },
          ],
          total: [{ $count: "count" }],
        },
      },
    ];

    const [aggResult] = await DailyFeedLead.aggregate(pipeline);
    const items = aggResult?.items || [];
    const totalFiltered = aggResult?.total?.[0]?.count || 0;

    res.status(200).json({
      items,
      totalFiltered,
      page: pageNum,
      totalPages: Math.max(Math.ceil(totalFiltered / limitNum), 1),
    });
  } catch (error) {
    console.error("Error fetching follow-up logs:", error);
    res.status(500).json({ message: "Failed to fetch follow-up logs", error: error.message });
  }
};

const bulkDeleteFeedRecords = async (req, res) => {
  try {
    const { ids } = req.body || {};
    if (!Array.isArray(ids) || ids.length === 0) {
      return res.status(400).json({ message: "No record IDs provided" });
    }
    const result = await DailyFeedLead.deleteMany({ _id: { $in: ids } });
    res.status(200).json({
      message: `Deleted ${result.deletedCount} record(s) successfully`,
      deletedCount: result.deletedCount,
    });
  } catch (error) {
    res.status(500).json({ message: "Failed to bulk delete records", error: error.message });
  }
};

module.exports = {
  getDailyFeeds,
  getFollowUpLogs,
  syncDailyFeeds,
  updateDailyFeedSettings,
  importDailyFeeds,
  enrichSinglePhone,
  convertToCrmLead,
  addFollowUp,
  updateFeedStatus,
  deleteFeedRecord,
  bulkDeleteFeedRecords,
};
