const path = require("path");
const dotenv = require("dotenv");
const axios = require("axios");
const DailyFeedLead = require("../models/dailyFeedLeadModel");
const DailyFeedSettings = require("../models/dailyFeedSettingsModel");

function reloadEnv() {
  dotenv.config({ path: path.join(__dirname, "../.env"), override: true });
}

function normalizeMcaState(val) {
  const trimmed = String(val || "").trim();
  if (!trimmed || trimmed.toUpperCase() === "ALL") return "ALL";
  return trimmed.toLowerCase();
}

async function getSavedMcaState() {
  const doc = await DailyFeedSettings.findOne({ key: "default" }).lean();
  if (doc && doc.mcaState) {
    return normalizeMcaState(doc.mcaState);
  }
  const envDefault = (process.env.DATA_GOV_MCA_STATE || "").trim();
  return envDefault ? normalizeMcaState(envDefault) : "ALL";
}

async function saveMcaState(mcaState) {
  const normalized = normalizeMcaState(mcaState);
  await DailyFeedSettings.findOneAndUpdate(
    { key: "default" },
    { $set: { mcaState: normalized } },
    { upsert: true, new: true }
  );
  return normalized;
}

let lastSyncReport = null;
let lastScheduledDate = null;
let schedulerStarted = false;

function getTodayDateString() {
  return new Date().toISOString().slice(0, 10);
}

// Recursive RDAP phone extractor
function extractPhonesFromRDAP(data) {
  const phones = new Set();

  function walk(obj) {
    if (!obj || typeof obj !== "object") return;

    if (Array.isArray(obj)) {
      if (typeof obj[0] === "string" && obj[0].toLowerCase() === "tel") {
        const value = obj[obj.length - 1];
        if (typeof value === "string" && value.trim()) {
          const cleaned = value.trim();
          if (cleaned !== "tel:" && cleaned.length > 4) {
            phones.add(cleaned);
          }
        }
      }
      for (const item of obj) walk(item);
      return;
    }

    for (const [key, value] of Object.entries(obj)) {
      if (["phone", "telephone", "tel", "voice"].includes(key.toLowerCase())) {
        if (typeof value === "string" && value.trim()) {
          const cleaned = value.trim();
          if (cleaned !== "tel:" && cleaned.length > 4) {
            phones.add(cleaned);
          }
        }
      }
      walk(value);
    }
  }

  walk(data);
  return [...phones].join(" | ");
}

function getVcard(entity, property) {
  const card = entity?.vcardArray?.[1];
  if (!Array.isArray(card)) return "";
  const item = card.find(
    (entry) => entry[0]?.toLowerCase() === property.toLowerCase()
  );
  if (!item) return "";
  if (Array.isArray(item[3])) {
    return item[3].filter(Boolean).join(", ");
  }
  return String(item[3] || "");
}

function getEntity(entities, role) {
  const entity = entities?.find((e) => e.roles?.includes(role));
  if (!entity) return {};
  return {
    name: getVcard(entity, "fn"),
    organisation: getVcard(entity, "org"),
    email: getVcard(entity, "email"),
    phone: getVcard(entity, "tel"),
    address: getVcard(entity, "adr"),
  };
}

async function lookupDomainRDAP(domain, retries = 2) {
  try {
    const cleanDomain = String(domain || "").trim().toLowerCase();
    const isDotIn = cleanDomain.endsWith(".in");
    const url = isDotIn
      ? `https://rdap.nixiregistry.in/rdap/domain/${encodeURIComponent(cleanDomain)}`
      : `https://rdap.org/domain/${encodeURIComponent(cleanDomain)}`;

    const response = await fetch(url, {
      headers: {
        Accept: "application/rdap+json",
        "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64)",
      },
      signal: AbortSignal.timeout(15000),
    });

    if (response.status === 429 && retries > 0) {
      await new Promise((r) => setTimeout(r, 1500));
      return lookupDomainRDAP(cleanDomain, retries - 1);
    }

    if (!response.ok) {
      return { domain: cleanDomain, lookupOk: false, statusCode: response.status };
    }

    const data = await response.json();
    const registrant = getEntity(data.entities, "registrant");
    const registrar = getEntity(data.entities, "registrar");
    const events = {};
    for (const event of data.events || []) {
      events[event.eventAction] = event.eventDate || "";
    }

    return {
      domain: (data.ldhName || cleanDomain).toLowerCase(),
      lookupOk: true,
      registrar: registrar.name || registrar.organisation || "",
      companyName: registrant.organisation || registrant.name || "",
      contactName: registrant.name || "",
      email: registrant.email || "",
      registrantPhone:
        registrant.phone && registrant.phone !== "tel:" && registrant.phone.length > 4
          ? registrant.phone
          : "",
      state: registrant.address || "",
      registrationDate: events.registration || "",
      expiryDate: events.expiration || "",
      lastUpdated: events["last changed"] || "",
      dnssec: data.secureDNS?.delegationSigned ? "Signed" : "Unsigned",
      domainStatus: (data.status || []).join("; "),
      nameservers: (data.nameservers || []).map((ns) => ns.ldhName).join("; "),
    };
  } catch (err) {
    return { domain, lookupOk: false, error: err.message };
  }
}

function extractIndianPhonesFromHtml(html) {
  const found = new Set();
  if (!html) return [];

  // 1. tel: links
  const telMatches = html.match(/tel:([+\d\s().-]{7,20})/gi) || [];
  for (const m of telMatches) {
    const num = m.replace(/^tel:/i, "").replace(/[^\d+]/g, "");
    if (num.length >= 10 && num.length <= 14) found.add(num);
  }

  // 2. WhatsApp links (wa.me/919876543210 or api.whatsapp.com/send?phone=...)
  const waMatches =
    html.match(/(?:wa\.me\/|whatsapp\.com\/send\?phone=)(\d{10,13})/gi) || [];
  for (const m of waMatches) {
    const digits = m.replace(/\D/g, "");
    if (digits.length >= 10) found.add("+" + digits);
  }

  // 3. Visible Indian mobile numbers (+91 XXXXX XXXXX or 10-digit starting 6-9)
  const textOnly = html
    .replace(/<script[\s\S]*?<\/script>/gi, " ")
    .replace(/<style[\s\S]*?<\/style>/gi, " ")
    .replace(/<[^>]+>/g, " ");
  const mobileMatches =
    textOnly.match(/(?:\+91[\s.-]?|0)?[6-9]\d{4}[\s.-]?\d{5}\b/g) || [];
  for (const m of mobileMatches) {
    const clean = m.replace(/[^\d+]/g, "");
    if (clean.length >= 10 && clean.length <= 13) found.add(clean);
  }

  return [...found].slice(0, 3);
}

function extractEmailsFromHtml(html) {
  if (!html) return "";
  const matches = html.match(/[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/g) || [];
  const filtered = [...new Set(matches)].filter(
    (e) =>
      !e.endsWith(".png") &&
      !e.endsWith(".jpg") &&
      !e.includes("example.com") &&
      !e.includes("sentry.io")
  );
  return filtered[0] || "";
}

function extractSiteTitleFromHtml(html) {
  if (!html) return "";
  const match = String(html).match(/<title[^>]*>([\s\S]*?)<\/title>/i);
  if (!match || !match[1]) return "";
  return match[1]
    .replace(/&amp;/gi, "&")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/&#39;/g, "'")
    .replace(/&quot;/gi, '"')
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 140);
}

function formatGooglePlaceTypes(types) {
  if (!Array.isArray(types)) return "";
  const ignored = new Set(["point_of_interest", "establishment", "premise", "subpremise"]);
  return types
    .filter((t) => t && !ignored.has(t))
    .slice(0, 3)
    .map((t) =>
      t
        .split("_")
        .map((w) => (w ? w[0].toUpperCase() + w.slice(1) : ""))
        .join(" ")
    )
    .join(", ");
}

function applyEnrichmentFields(target, enrichment) {
  if (!target || !enrichment) return;
  if (enrichment.address && !target.address) target.address = enrichment.address;
  if (enrichment.industry && !target.industry) target.industry = enrichment.industry;
  if (enrichment.siteTitle && !target.siteTitle) target.siteTitle = enrichment.siteTitle;
  if (enrichment.googleMapsUrl && !target.googleMapsUrl) {
    target.googleMapsUrl = enrichment.googleMapsUrl;
  }
  if (enrichment.googleRating && !target.googleRating) {
    target.googleRating = enrichment.googleRating;
  }
}

async function scrapeWebsiteContact(domainOrUrl) {
  if (!domainOrUrl) return { phone: "", email: "", siteTitle: "" };
  const baseUrl = domainOrUrl.startsWith("http")
    ? domainOrUrl.replace(/\/$/, "")
    : `https://${domainOrUrl}`;

  let siteTitle = "";
  let foundEmail = "";

  for (const targetUrl of [baseUrl, `${baseUrl}/contact`, `${baseUrl}/contact-us`]) {
    try {
      const response = await fetch(targetUrl, {
        headers: { "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64)" },
        signal: AbortSignal.timeout(4500),
      });
      if (!response.ok) continue;
      const html = await response.text();
      if (!siteTitle) siteTitle = extractSiteTitleFromHtml(html);
      const phones = extractIndianPhonesFromHtml(html);
      const email = extractEmailsFromHtml(html);
      if (email && !foundEmail) foundEmail = email;
      if (phones.length > 0) {
        return { phone: phones.join(" | "), email: foundEmail, siteTitle };
      }
    } catch (_) {
      // Ignore unreachable or newly parked domains without websites yet
    }
  }
  return { phone: "", email: foundEmail, siteTitle };
}

const GENERIC_COMPANY_WORDS = new Set([
  "private", "limited", "pvt", "ltd", "llp", "opc", "inc", "self", "na", "n/a",
  "individual", "personal", "redacted", "company", "services", "service",
  "solutions", "solution", "technologies", "technology", "tech", "india",
  "industries", "industry", "enterprises", "enterprise", "traders", "trading",
  "repair", "washing", "machine", "film", "shop", "store", "online", "digital",
]);

function getDistinctiveTokens(name) {
  return String(name || "")
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, " ")
    .split(/\s+/)
    .filter((w) => w.length >= 3 && !GENERIC_COMPANY_WORDS.has(w));
}

async function enrichPhoneWithGooglePlaces(businessName, locationHint = "") {
  const apiKey = process.env.GOOGLE_API_KEY;
  if (!apiKey || !businessName) return { phone: "", website: "" };

  const cleanedName = businessName
    .replace(/\b(private limited|pvt\.?\s*ltd\.?|llp|opc|inc\.?|self|n\/a)\b/gi, "")
    .trim();
  const distinctiveTokens = getDistinctiveTokens(cleanedName);
  if (cleanedName.length < 3 || distinctiveTokens.length === 0) {
    return { phone: "", website: "" };
  }

  const query = [cleanedName, locationHint, "India"].filter(Boolean).join(" ");

  try {
    const findUrl = `https://maps.googleapis.com/maps/api/place/findplacefromtext/json?input=${encodeURIComponent(
      query
    )}&inputtype=textquery&fields=place_id,name&key=${apiKey}`;
    const findRes = await axios.get(findUrl, { timeout: 6000 });
    const candidate = findRes.data?.candidates?.[0];
    if (!candidate?.place_id) return { phone: "", website: "" };

    // Verify Google Places result actually matches a distinctive token from the company name
    const placeNameLower = String(candidate.name || "").toLowerCase();
    const hasMatch = distinctiveTokens.some((tok) => placeNameLower.includes(tok));
    if (!hasMatch) {
      return { phone: "", website: "" };
    }

    const detailsUrl = `https://maps.googleapis.com/maps/api/place/details/json?place_id=${encodeURIComponent(
      candidate.place_id
    )}&fields=formatted_phone_number,international_phone_number,website,formatted_address,types,url,rating,user_ratings_total&key=${apiKey}`;
    const detailsRes = await axios.get(detailsUrl, { timeout: 6000 });
    const result = detailsRes.data?.result || {};
    const ratingStr = result.rating
      ? `${result.rating}${result.user_ratings_total ? ` (${result.user_ratings_total} reviews)` : ""}`
      : "";

    return {
      phone: result.international_phone_number || result.formatted_phone_number || "",
      website: result.website || "",
      address: result.formatted_address || "",
      industry: formatGooglePlaceTypes(result.types),
      googleMapsUrl: result.url || "",
      googleRating: ratingStr,
    };
  } catch (_) {
    return {
      phone: "",
      website: "",
      address: "",
      industry: "",
      googleMapsUrl: "",
      googleRating: "",
    };
  }
}

async function resolveBestPhone({ domain, companyName, state, registrantPhone, existingEmail }) {
  const extras = { siteTitle: "", address: "", industry: "", googleMapsUrl: "", googleRating: "" };

  // 1. Try live website/WhatsApp contact scraping first (free)
  if (domain) {
    const webContact = await scrapeWebsiteContact(domain);
    applyEnrichmentFields(extras, webContact);
    if (webContact.email && !existingEmail) {
      existingEmail = webContact.email;
    }
    if (webContact.phone) {
      return {
        phone: webContact.phone,
        phoneSource: "Website",
        email: existingEmail || "",
        ...extras,
      };
    }
  }

  // 2. Try Google Places lookup if we have a non-generic company name
  if (companyName && getDistinctiveTokens(companyName).length > 0) {
    const gPlaces = await enrichPhoneWithGooglePlaces(companyName, state);
    applyEnrichmentFields(extras, gPlaces);
    if (gPlaces.phone || gPlaces.website || gPlaces.googleMapsUrl) {
      let finalEmail = existingEmail || "";
      if (gPlaces.website && (!finalEmail || !extras.siteTitle)) {
        const gpSite = await scrapeWebsiteContact(gPlaces.website);
        applyEnrichmentFields(extras, gpSite);
        if (!finalEmail) finalEmail = gpSite.email || "";
      }
      if (gPlaces.phone) {
        return {
          phone: gPlaces.phone,
          phoneSource: "Google Places",
          email: finalEmail,
          website: gPlaces.website || "",
          ...extras,
        };
      }
    }
  }

  // 3. Only use RDAP phone if it came directly from an unredacted registrant entity (never registrar/abuse)
  if (registrantPhone) {
    return {
      phone: registrantPhone,
      phoneSource: "RDAP (Registrant)",
      email: existingEmail || "",
      ...extras,
    };
  }

  return { phone: "", phoneSource: "", email: existingEmail || "", ...extras };
}

function parseCsvText(csvText) {
  const lines = csvText.split(/\r?\n/).filter((l) => l.trim());
  if (lines.length === 0) return [];

  const splitLine = (line) => {
    const out = [];
    let cur = "";
    let inQuotes = false;
    for (let i = 0; i < line.length; i++) {
      const ch = line[i];
      if (ch === '"') {
        if (inQuotes && line[i + 1] === '"') {
          cur += '"';
          i++;
        } else {
          inQuotes = !inQuotes;
        }
      } else if (ch === "," && !inQuotes) {
        out.push(cur.trim());
        cur = "";
      } else {
        cur += ch;
      }
    }
    out.push(cur.trim());
    return out;
  };

  const firstCols = splitLine(lines[0]);
  const looksLikeHeader =
    firstCols.length > 1 ||
    /^(domain|company|cin|gstin|name)/i.test(firstCols[0]);

  if (!looksLikeHeader || (firstCols.length === 1 && firstCols[0].includes("."))) {
    return lines.map((l) => ({ domain: l.trim().split(/\s+/)[0] }));
  }

  const headers = firstCols.map((h) => h.trim());
  return lines.slice(1).map((line) => {
    const vals = splitLine(line);
    const obj = {};
    headers.forEach((h, idx) => {
      obj[h] = vals[idx] || "";
    });
    return obj;
  });
}

function normalizeExternalRow(source, raw, feedProvider) {
  const pick = (keys) => {
    for (const k of keys) {
      if (raw[k] !== undefined && raw[k] !== null && String(raw[k]).trim() !== "") {
        return String(raw[k]).trim();
      }
      const lowerMatch = Object.keys(raw).find(
        (rk) => rk.toLowerCase() === k.toLowerCase()
      );
      if (lowerMatch && String(raw[lowerMatch]).trim() !== "") {
        return String(raw[lowerMatch]).trim();
      }
    }
    return "";
  };

  const today = getTodayDateString();

  if (source === "MCA") {
    const cin = pick([
      "cin", "CIN", "llpin", "LLPIN", "company_cin",
      "Corporate_Identification_Number", "corporate_identification_number"
    ]).toUpperCase();
    const companyName = pick([
      "companyName", "CompanyName", "company_name", "Company Name", "Company_Name", "name"
    ]);
    if (!cin && !companyName) return null;
    const rawState = pick([
      "state", "State", "Registered_State", "registered_state", "CompanyStateCode"
    ]);
    const formattedState = rawState
      ? rawState.replace(/\b\w/g, (c) => c.toUpperCase())
      : "";
    const uniqueKey = `MCA:${cin || companyName.toLowerCase()}`;
    return {
      source: "MCA",
      uniqueKey,
      cin,
      companyName,
      contactName: pick(["directors", "directorName", "director_name", "contactName"]),
      directors: pick(["directors", "directorName", "director_name"]),
      phone: pick(["phone", "mobile", "contact", "directorMobile"]),
      phoneSource: pick(["phone", "mobile", "contact", "directorMobile"]) ? "Feed" : "",
      email: pick(["email", "companyEmail", "emailId", "Email_id", "email_id"]),
      state: formattedState,
      city: pick(["city", "district", "District"]),
      address: pick(["address", "registeredAddress", "registered_address", "Registered_Office_Address", "Address"]),
      roc: pick(["roc", "RoC", "ROC", "CompanyROCcode", "Registrar_of_Companies", "registrar_of_companies"]),
      companyClass: pick(["companyClass", "CompanyClass", "class", "Class", "Company_Class"]),
      companyCategory: pick(["companyCategory", "CompanyCategory", "category", "Category", "Company_Category"]),
      companySubCategory: pick(["companySubCategory", "CompanySubCategory", "subCategory", "SubCategory"]),
      companyStatus: pick(["companyStatus", "CompanyStatus", "status", "Status"]),
      listingStatus: pick(["listingStatus", "Listingstatus", "ListingStatus", "listing_status"]),
      nicCode: pick(["nicCode", "nic_code", "NICCode", "nic"]),
      industry: pick(["industry", "CompanyIndustrialClassification", "industrialClassification", "activity"]),
      authorizedCapital: pick(["authorizedCapital", "AuthorizedCapital", "authorized_capital", "Authorized_Capital", "Authorised_Capital"]),
      paidUpCapital: pick(["paidUpCapital", "PaidupCapital", "paid_up_capital", "Paidup_Capital"]),
      registrationDate: pick([
        "registrationDate", "CompanyRegistrationdate_date", "dateOfIncorporation",
        "doi", "incorporation_date", "Date_of_Registration", "Registration_Date"
      ]) || today,
      fetchedDate: today,
      feedProvider,
    };
  }

  if (source === "GST") {
    const gstin = pick(["gstin", "GSTIN", "gstNumber", "gst_number"]).toUpperCase();
    const legalName = pick(["legalName", "legal_name", "Legal Name", "companyName", "name"]);
    const tradeName = pick(["tradeName", "trade_name", "Trade Name"]);
    if (!gstin && !legalName && !tradeName) return null;
    const uniqueKey = `GST:${gstin || (tradeName || legalName).toLowerCase()}`;
    return {
      source: "GST",
      uniqueKey,
      gstin,
      legalName,
      tradeName,
      companyName: tradeName || legalName,
      contactName: legalName || tradeName,
      phone: pick(["phone", "mobile", "contact"]),
      phoneSource: pick(["phone", "mobile", "contact"]) ? "Feed" : "",
      email: pick(["email", "emailId"]),
      state: pick(["state", "State"]),
      city: pick(["city", "district", "District"]),
      address: pick(["address", "principalPlaceOfBusiness", "principal_address"]),
      taxpayerType: pick(["taxpayerType", "taxpayer_type", "constitution"]),
      jurisdiction: pick(["jurisdiction", "Jurisdiction"]),
      registrationDate: pick(["registrationDate", "registration_date", "dateOfRegistration"]) || today,
      fetchedDate: today,
      feedProvider,
    };
  }

  return null;
}

function isQualityBusinessDomain(domain) {
  const parts = String(domain || "").toLowerCase().split(".");
  if (parts.length < 2) return false;
  const root = parts[0];
  if (!root || root.length < 4 || root.length > 32) return false;
  if (root.startsWith("xn--") || root.startsWith("0") || root.includes("000")) return false;
  if ((root.match(/-/g) || []).length > 2) return false;
  // Require at least 3 consecutive letters (skips bot hashes like 0-yi9-9jvbb-2cup)
  if (!/[a-z]{3,}/.test(root)) return false;
  const digitCount = (root.match(/\d/g) || []).length;
  if (digitCount > Math.floor(root.length * 0.35)) return false;
  return true;
}

function shuffleArray(arr) {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function isWithinRecentDays(dateStr, maxAgeDays = 2) {
  if (!dateStr) return true;
  const parsed = new Date(dateStr);
  if (Number.isNaN(parsed.getTime())) return true;
  const cutoff = new Date();
  cutoff.setUTCHours(0, 0, 0, 0);
  cutoff.setUTCDate(cutoff.getUTCDate() - maxAgeDays);
  return parsed >= cutoff;
}

async function syncDomains({ limit = 20, tld = ".in", enrichPhones = true } = {}) {
  const safeLimit = Math.min(Math.max(Number(limit) || 20, 1), 60);
  const tldFilter = (tld || ".in").trim().toLowerCase();
  const today = getTodayDateString();

  let rawDomains = [];
  let providerLabel = "Smet.cz (Free Daily NRD) + RDAP";

  if (process.env.WHOISEXTRACTOR_FEED_URL) {
    providerLabel = "WhoisExtractor API + RDAP";
    const res = await fetch(process.env.WHOISEXTRACTOR_FEED_URL, {
      headers: { "User-Agent": "SensitiveCRM/1.0" },
      signal: AbortSignal.timeout(20000),
    });
    if (!res.ok) throw new Error(`WhoisExtractor HTTP ${res.status}`);
    const text = await res.text();
    rawDomains = text.split(/\r?\n/).map((l) => l.trim().split(",")[0]).filter(Boolean);
  } else {
    const res = await fetch("https://smet.cz/nrd/data/today.txt", {
      headers: { "User-Agent": "SensitiveCRM/1.0" },
      signal: AbortSignal.timeout(20000),
    });
    if (!res.ok) throw new Error(`Smet.cz NRD feed HTTP ${res.status}`);
    const text = await res.text();
    rawDomains = text.split(/\r?\n/).map((l) => l.trim().toLowerCase()).filter(Boolean);
  }

  let filteredDomains = rawDomains.filter((d) => d.includes("."));
  if (tldFilter && tldFilter !== "all") {
    filteredDomains = filteredDomains.filter((d) => d.endsWith(tldFilter));
  } else {
    // When All TLDs is chosen, focus on clean business extensions rather than spam TLDs
    const businessTlds = [".in", ".com", ".co.in", ".org", ".net", ".io", ".ai"];
    filteredDomains = filteredDomains.filter((d) =>
      businessTlds.some((ext) => d.endsWith(ext))
    );
  }

  filteredDomains = filteredDomains.filter(isQualityBusinessDomain);

  // Filter out domains already stored in MongoDB
  const existingKeys = new Set(
    (
      await DailyFeedLead.find({ source: "DOMAIN" })
        .select("domain")
        .lean()
    ).map((doc) => doc.domain)
  );

  // Shuffle across A-Z so we don't always grab 000/aaa rows at the top of the alphabetical file
  const pendingDomains = shuffleArray(
    filteredDomains.filter((d) => !existingKeys.has(d))
  ).slice(0, safeLimit);

  let inserted = 0;
  let skippedOld = 0;
  let phonesFound = 0;
  let googleCalls = 0;

  // Process in batches of 2 to respect NIXI RDAP rate limits
  for (let i = 0; i < pendingDomains.length; i += 2) {
    const batch = pendingDomains.slice(i, i + 2);
    const enrichedBatch = await Promise.all(
      batch.map(async (domain) => {
        const rdap = await lookupDomainRDAP(domain);
        if (rdap.registrationDate && !isWithinRecentDays(rdap.registrationDate, 4)) {
          skippedOld++;
          return null;
        }
        let phoneInfo = {
          phone: rdap.registrantPhone || "",
          phoneSource: rdap.registrantPhone ? "RDAP (Registrant)" : "",
          email: rdap.email || "",
          website: `https://${domain}`,
        };

        if (enrichPhones) {
          // Only hit Google Places up to 10 times per sync to stay inside free tier
          const allowGoogle = googleCalls < 10;
          const webContact = await scrapeWebsiteContact(domain);
          applyEnrichmentFields(phoneInfo, webContact);
          if (webContact.email && !phoneInfo.email) {
            phoneInfo.email = webContact.email;
          }

          if (webContact.phone) {
            phoneInfo.phone = webContact.phone;
            phoneInfo.phoneSource = "Website";
          } else if (
            allowGoogle &&
            rdap.companyName &&
            getDistinctiveTokens(rdap.companyName).length > 0
          ) {
            googleCalls++;
            const gp = await enrichPhoneWithGooglePlaces(rdap.companyName, rdap.state);
            applyEnrichmentFields(phoneInfo, gp);
            let extraEmail = phoneInfo.email || "";
            if (gp.website && (!extraEmail || !phoneInfo.siteTitle)) {
              const gpSite = await scrapeWebsiteContact(gp.website);
              applyEnrichmentFields(phoneInfo, gpSite);
              if (!extraEmail) extraEmail = gpSite.email || "";
            }
            if (gp.phone) {
              phoneInfo.phone = gp.phone;
              phoneInfo.phoneSource = "Google Places";
              phoneInfo.email = extraEmail;
              phoneInfo.website = gp.website || `https://${domain}`;
            } else if (extraEmail) {
              phoneInfo.email = extraEmail;
            }
          }
        }

        if (phoneInfo.phone) phonesFound++;

        return {
          source: "DOMAIN",
          uniqueKey: `DOMAIN:${domain}`,
          domain,
          website: phoneInfo.website || `https://${domain}`,
          companyName: rdap.companyName || domain,
          contactName: rdap.contactName || rdap.companyName || "",
          registrar: rdap.registrar || "",
          phone: phoneInfo.phone || "",
          phoneSource: phoneInfo.phoneSource || "",
          email: phoneInfo.email || "",
          address: phoneInfo.address || "",
          industry: phoneInfo.industry || "",
          siteTitle: phoneInfo.siteTitle || "",
          googleMapsUrl: phoneInfo.googleMapsUrl || "",
          googleRating: phoneInfo.googleRating || "",
          state: rdap.state || "",
          registrationDate: rdap.registrationDate || today,
          expiryDate: rdap.expiryDate || "",
          lastUpdated: rdap.lastUpdated || "",
          dnssec: rdap.dnssec || "",
          domainStatus: rdap.domainStatus || "",
          nameservers: rdap.nameservers || "",
          fetchedDate: today,
          feedProvider: providerLabel,
        };
      })
    );

    for (const doc of enrichedBatch) {
      if (!doc) continue;
      await DailyFeedLead.updateOne(
        { uniqueKey: doc.uniqueKey },
        { $setOnInsert: doc },
        { upsert: true }
      );
      inserted++;
    }

    await new Promise((r) => setTimeout(r, 300));
  }

  return {
    source: "DOMAIN",
    status: "ok",
    provider: providerLabel,
    availableInFeed: filteredDomains.length,
    inserted,
    skippedOld,
    phonesFound,
  };
}

async function fetchExternalFeedRows(url, headers = {}) {
  const res = await axios.get(url, { headers, timeout: 25000 });
  if (Array.isArray(res.data)) return res.data;
  if (Array.isArray(res.data?.records)) return res.data.records;
  if (Array.isArray(res.data?.data)) return res.data.data;
  if (typeof res.data === "string") return parseCsvText(res.data);
  return [];
}

async function syncMCA({ limit = 50, enrichPhones = true, mcaState } = {}) {
  let rows = [];
  let providerLabel = "";
  const effectiveState =
    mcaState !== undefined && mcaState !== null
      ? await saveMcaState(mcaState)
      : await getSavedMcaState();

  if (process.env.REGISTRYFEED_MCA_URL) {
    providerLabel = "RegistryFeed MCA API";
    const headers = process.env.REGISTRYFEED_API_KEY
      ? { Authorization: `Bearer ${process.env.REGISTRYFEED_API_KEY}` }
      : {};
    rows = await fetchExternalFeedRows(process.env.REGISTRYFEED_MCA_URL, headers);
  } else if (process.env.NEWCOMPANYALERT_MCA_URL) {
    providerLabel = "NewCompanyAlert MCA API";
    const headers = process.env.NEWCOMPANYALERT_API_KEY
      ? { "x-api-key": process.env.NEWCOMPANYALERT_API_KEY }
      : {};
    rows = await fetchExternalFeedRows(process.env.NEWCOMPANYALERT_MCA_URL, headers);
  } else if (process.env.APIFY_TOKEN && process.env.APIFY_MCA_ACTOR_ID) {
    providerLabel = "Apify MCA Feed";
    const actorId = process.env.APIFY_MCA_ACTOR_ID.trim().replace("/", "~");
    const lastRunUrl = `https://api.apify.com/v2/acts/${actorId}/runs/last/dataset/items?token=${process.env.APIFY_TOKEN}`;
    try {
      rows = await fetchExternalFeedRows(lastRunUrl);
    } catch (_) {
      rows = [];
    }
    if (rows.length === 0) {
      const syncRunUrl = `https://api.apify.com/v2/acts/${actorId}/run-sync-get-dataset-items?token=${process.env.APIFY_TOKEN}`;
      const runRes = await axios.post(syncRunUrl, { onlyNewSinceLastRun: true, maxItems: limit }, { timeout: 60000 });
      if (Array.isArray(runRes.data)) rows = runRes.data;
    }
  } else if (process.env.DATA_GOV_API_KEY && process.env.DATA_GOV_MCA_RESOURCE_ID) {
    providerLabel = "data.gov.in MCA API";
    const stateFilterVal = effectiveState === "ALL" ? "" : effectiveState;
    const countQuery = {
      source: "MCA",
      feedProvider: "data.gov.in MCA API",
    };
    if (stateFilterVal) {
      const escapedState = stateFilterVal.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
      countQuery.state = new RegExp(`^${escapedState}$`, "i");
    }
    const existingMcaCount = await DailyFeedLead.countDocuments(countQuery);
    const stateParam = stateFilterVal
      ? `&filters[CompanyStateCode]=${encodeURIComponent(stateFilterVal.toLowerCase())}`
      : "";
    const url = `https://api.data.gov.in/resource/${process.env.DATA_GOV_MCA_RESOURCE_ID}?api-key=${process.env.DATA_GOV_API_KEY}&format=json&limit=${limit}&offset=${existingMcaCount}&filters[CompanyStatus]=Active&sort[CompanyRegistrationdate_date]=desc${stateParam}`;
    rows = await fetchExternalFeedRows(url);
  } else {
    return {
      source: "MCA",
      status: "needs_config",
      inserted: 0,
      message:
        "No MCA API configured yet. Add APIFY_TOKEN + APIFY_MCA_ACTOR_ID, DATA_GOV_API_KEY + DATA_GOV_MCA_RESOURCE_ID, REGISTRYFEED_MCA_URL, or NEWCOMPANYALERT_MCA_URL in backend/.env (or use Import CSV/JSON).",
    };
  }

  let inserted = 0;
  let googleCalls = 0;
  for (const raw of rows.slice(0, limit)) {
    const doc = normalizeExternalRow("MCA", raw, providerLabel);
    if (!doc) continue;

    if (enrichPhones && !doc.phone && googleCalls < 10) {
      googleCalls++;
      const gp = await enrichPhoneWithGooglePlaces(doc.companyName, doc.state || doc.city);
      applyEnrichmentFields(doc, gp);
      if (gp.phone) {
        doc.phone = gp.phone;
        doc.phoneSource = "Google Places";
      }
      if (gp.website && !doc.website) {
        doc.website = gp.website;
        const gpSite = await scrapeWebsiteContact(gp.website);
        applyEnrichmentFields(doc, gpSite);
        if (gpSite.email && !doc.email) doc.email = gpSite.email;
        if (gpSite.phone && !doc.phone) {
          doc.phone = gpSite.phone;
          doc.phoneSource = "Website";
        }
      }
    }

    const result = await DailyFeedLead.updateOne(
      { uniqueKey: doc.uniqueKey },
      { $setOnInsert: doc },
      { upsert: true }
    );
    if (result.upsertedCount > 0) inserted++;
  }

  return {
    source: "MCA",
    status: "ok",
    provider: providerLabel,
    state: effectiveState === "ALL" ? "All States" : effectiveState,
    inserted,
  };
}

async function syncGST({ limit = 50, enrichPhones = true } = {}) {
  let rows = [];
  let providerLabel = "";

  if (process.env.REGISTRYFEED_GST_URL) {
    providerLabel = "RegistryFeed GST API";
    const headers = process.env.REGISTRYFEED_API_KEY
      ? { Authorization: `Bearer ${process.env.REGISTRYFEED_API_KEY}` }
      : {};
    rows = await fetchExternalFeedRows(process.env.REGISTRYFEED_GST_URL, headers);
  } else if (process.env.NEWCOMPANYALERT_GST_URL) {
    providerLabel = "NewCompanyAlert GST API";
    const headers = process.env.NEWCOMPANYALERT_API_KEY
      ? { "x-api-key": process.env.NEWCOMPANYALERT_API_KEY }
      : {};
    rows = await fetchExternalFeedRows(process.env.NEWCOMPANYALERT_GST_URL, headers);
  } else if (process.env.GST_FEED_URL) {
    providerLabel = "Custom GST Feed API";
    const headers = process.env.GST_FEED_API_KEY
      ? { Authorization: `Bearer ${process.env.GST_FEED_API_KEY}` }
      : {};
    rows = await fetchExternalFeedRows(process.env.GST_FEED_URL, headers);
  } else {
    return {
      source: "GST",
      status: "needs_config",
      inserted: 0,
      message:
        "No GST API configured yet. Add REGISTRYFEED_GST_URL, NEWCOMPANYALERT_GST_URL, or GST_FEED_URL in backend/.env (or use Import CSV/JSON).",
    };
  }

  let inserted = 0;
  let googleCalls = 0;
  for (const raw of rows.slice(0, limit)) {
    const doc = normalizeExternalRow("GST", raw, providerLabel);
    if (!doc) continue;

    if (enrichPhones && !doc.phone && googleCalls < 10) {
      googleCalls++;
      const gp = await enrichPhoneWithGooglePlaces(doc.companyName, doc.state || doc.city);
      applyEnrichmentFields(doc, gp);
      if (gp.phone) {
        doc.phone = gp.phone;
        doc.phoneSource = "Google Places";
        if (gp.website && !doc.website) doc.website = gp.website;
      }
    }

    const result = await DailyFeedLead.updateOne(
      { uniqueKey: doc.uniqueKey },
      { $setOnInsert: doc },
      { upsert: true }
    );
    if (result.upsertedCount > 0) inserted++;
  }

  return { source: "GST", status: "ok", provider: providerLabel, inserted };
}

async function importFeedRecords({ source, csvText, rows, enrichRDAP = true, enrichPhones = true }) {
  const parsedRows = Array.isArray(rows) ? rows : parseCsvText(csvText || "");
  if (parsedRows.length === 0) {
    throw new Error("No valid rows found in import input");
  }

  const today = getTodayDateString();
  let inserted = 0;
  let skipped = 0;

  if (source === "DOMAIN") {
    const domains = [
      ...new Set(
        parsedRows
          .map((r) => (typeof r === "string" ? r : r.domain || Object.values(r)[0] || ""))
          .map((d) => d.trim().toLowerCase())
          .filter((d) => d && d.includes("."))
      ),
    ];

    for (let i = 0; i < domains.length; i += 2) {
      const batch = domains.slice(i, i + 2);
      const docs = await Promise.all(
        batch.map(async (domain) => {
          const rdap = enrichRDAP ? await lookupDomainRDAP(domain) : { domain };
          const phoneInfo = enrichPhones
            ? await resolveBestPhone({
                domain,
                companyName: rdap.companyName,
                state: rdap.state,
                registrantPhone: rdap.registrantPhone,
                existingEmail: rdap.email,
              })
            : { phone: rdap.registrantPhone || "", phoneSource: rdap.registrantPhone ? "RDAP (Registrant)" : "", email: rdap.email || "" };

          return {
            source: "DOMAIN",
            uniqueKey: `DOMAIN:${domain}`,
            domain,
            website: phoneInfo.website || `https://${domain}`,
            companyName: rdap.companyName || domain,
            contactName: rdap.contactName || "",
            registrar: rdap.registrar || "",
            phone: phoneInfo.phone || "",
            phoneSource: phoneInfo.phoneSource || "",
            email: phoneInfo.email || "",
            state: rdap.state || "",
            registrationDate: rdap.registrationDate || today,
            expiryDate: rdap.expiryDate || "",
            domainStatus: rdap.domainStatus || "",
            nameservers: rdap.nameservers || "",
            fetchedDate: today,
            feedProvider: "Manual Import + RDAP",
          };
        })
      );

      for (const doc of docs) {
        const res = await DailyFeedLead.updateOne(
          { uniqueKey: doc.uniqueKey },
          { $setOnInsert: doc },
          { upsert: true }
        );
        if (res.upsertedCount > 0) inserted++;
        else skipped++;
      }
    }

    return { source: "DOMAIN", total: domains.length, inserted, skipped };
  }

  for (const raw of parsedRows) {
    const doc = normalizeExternalRow(source, raw, "Manual CSV/JSON Import");
    if (!doc) {
      skipped++;
      continue;
    }
    const res = await DailyFeedLead.updateOne(
      { uniqueKey: doc.uniqueKey },
      { $setOnInsert: doc },
      { upsert: true }
    );
    if (res.upsertedCount > 0) inserted++;
    else skipped++;
  }

  return { source, total: parsedRows.length, inserted, skipped };
}

function getProviderStatus() {
  reloadEnv();
  return {
    domain: {
      configured: true,
      mode: process.env.WHOISEXTRACTOR_FEED_URL ? "Paid (WhoisExtractor)" : "Free (Smet.cz Daily NRD + RDAP)",
    },
    mca: {
      configured: Boolean(
        process.env.REGISTRYFEED_MCA_URL ||
          process.env.NEWCOMPANYALERT_MCA_URL ||
          (process.env.APIFY_TOKEN && process.env.APIFY_MCA_ACTOR_ID) ||
          (process.env.DATA_GOV_API_KEY && process.env.DATA_GOV_MCA_RESOURCE_ID)
      ),
      mode: process.env.REGISTRYFEED_MCA_URL
        ? "RegistryFeed"
        : process.env.NEWCOMPANYALERT_MCA_URL
        ? "NewCompanyAlert"
        : process.env.APIFY_TOKEN && process.env.APIFY_MCA_ACTOR_ID
        ? "Apify"
        : process.env.DATA_GOV_API_KEY && process.env.DATA_GOV_MCA_RESOURCE_ID
        ? "data.gov.in"
        : "Not Configured (Import CSV/JSON or add API key in .env)",
    },
    gst: {
      configured: Boolean(
        process.env.REGISTRYFEED_GST_URL ||
          process.env.NEWCOMPANYALERT_GST_URL ||
          process.env.GST_FEED_URL
      ),
      mode: process.env.REGISTRYFEED_GST_URL
        ? "RegistryFeed"
        : process.env.NEWCOMPANYALERT_GST_URL
        ? "NewCompanyAlert"
        : process.env.GST_FEED_URL
        ? "Custom Feed"
        : "Not Configured (Import CSV/JSON or add API key in .env)",
    },
    phoneEnrichment: {
      websiteScraper: true,
      googlePlaces: Boolean(process.env.GOOGLE_API_KEY),
    },
    schedulerActive: schedulerStarted,
    lastSyncReport,
  };
}

async function runFullSync({ source = "ALL", limit = 20, tld = ".in", enrichPhones = true, mcaState } = {}) {
  reloadEnv();
  const results = {};

  if (source === "ALL" || source === "DOMAIN") {
    try {
      results.domain = await syncDomains({ limit, tld, enrichPhones });
    } catch (err) {
      results.domain = { source: "DOMAIN", status: "error", message: err.message };
    }
  }

  if (source === "ALL" || source === "MCA") {
    try {
      results.mca = await syncMCA({ limit, enrichPhones, mcaState });
    } catch (err) {
      results.mca = { source: "MCA", status: "error", message: err.message };
    }
  }

  if (source === "ALL" || source === "GST") {
    try {
      results.gst = await syncGST({ limit, enrichPhones });
    } catch (err) {
      results.gst = { source: "GST", status: "error", message: err.message };
    }
  }

  lastSyncReport = {
    ranAt: new Date().toISOString(),
    results,
  };

  return lastSyncReport;
}

function startDailyFeedScheduler() {
  if (schedulerStarted) return;
  schedulerStarted = true;

  // Checks once per minute; automatically triggers daily sync at 06:00 AM local server time
  setInterval(async () => {
    const now = new Date();
    const today = now.toISOString().slice(0, 10);
    if (now.getHours() === 6 && now.getMinutes() === 0 && lastScheduledDate !== today) {
      lastScheduledDate = today;
      console.log("[DailyFeedScheduler] Starting scheduled 06:00 AM CRM feed sync...");
      try {
        const savedState = await getSavedMcaState();
        await runFullSync({ source: "ALL", limit: 20, tld: ".in", enrichPhones: true, mcaState: savedState });
        console.log("[DailyFeedScheduler] Daily sync completed.");
      } catch (err) {
        console.error("[DailyFeedScheduler] Daily sync failed:", err.message);
      }
    }
  }, 60 * 1000);
}

module.exports = {
  runFullSync,
  importFeedRecords,
  resolveBestPhone,
  getProviderStatus,
  getSavedMcaState,
  saveMcaState,
  startDailyFeedScheduler,
};
