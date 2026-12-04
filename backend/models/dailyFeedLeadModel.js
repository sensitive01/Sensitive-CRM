const mongoose = require("mongoose");

const dailyFeedLeadSchema = new mongoose.Schema(
  {
    source: {
      type: String,
      enum: ["DOMAIN", "MCA", "GST"],
      required: true,
      index: true,
    },
    uniqueKey: {
      type: String,
      required: true,
      unique: true,
    },
    companyName: { type: String, default: "" },
    contactName: { type: String, default: "" },
    phone: { type: String, default: "" },
    phoneSource: { type: String, default: "" },
    email: { type: String, default: "" },
    website: { type: String, default: "" },
    state: { type: String, default: "" },
    city: { type: String, default: "" },
    address: { type: String, default: "" },
    registrationDate: { type: String, default: "" },
    expiryDate: { type: String, default: "" },
    industry: { type: String, default: "" },
    siteTitle: { type: String, default: "" },
    googleMapsUrl: { type: String, default: "" },
    googleRating: { type: String, default: "" },

    // Domain-specific fields
    domain: { type: String, default: "" },
    registrar: { type: String, default: "" },
    nameservers: { type: String, default: "" },
    domainStatus: { type: String, default: "" },
    lastUpdated: { type: String, default: "" },
    dnssec: { type: String, default: "" },

    // MCA-specific fields
    cin: { type: String, default: "" },
    roc: { type: String, default: "" },
    companyClass: { type: String, default: "" },
    companyCategory: { type: String, default: "" },
    companySubCategory: { type: String, default: "" },
    companyStatus: { type: String, default: "" },
    listingStatus: { type: String, default: "" },
    nicCode: { type: String, default: "" },
    authorizedCapital: { type: String, default: "" },
    paidUpCapital: { type: String, default: "" },
    directors: { type: String, default: "" },

    // GST-specific fields
    gstin: { type: String, default: "" },
    legalName: { type: String, default: "" },
    tradeName: { type: String, default: "" },
    taxpayerType: { type: String, default: "" },
    jurisdiction: { type: String, default: "" },

    // CRM tracking
    crmStatus: {
      type: String,
      enum: ["New", "Contacted", "Converted", "Ignored"],
      default: "New",
      index: true,
    },
    convertedLeadId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Lead",
      default: null,
    },
    convertedById: { type: String, default: "" },
    convertedByName: { type: String, default: "" },
    convertedByEmpId: { type: String, default: "" },
    convertedByRole: { type: String, default: "" },
    convertedAt: { type: Date, default: null },
    fetchedDate: {
      type: String,
      index: true,
      default: () => new Date().toISOString().slice(0, 10),
    },
    feedProvider: { type: String, default: "" },
  },
  {
    timestamps: true,
  }
);

dailyFeedLeadSchema.index({ createdAt: -1 });
dailyFeedLeadSchema.index({ source: 1, createdAt: -1 });
dailyFeedLeadSchema.index({ crmStatus: 1, createdAt: -1 });
dailyFeedLeadSchema.index({ fetchedDate: 1, createdAt: -1 });

module.exports = mongoose.model("DailyFeedLead", dailyFeedLeadSchema);
