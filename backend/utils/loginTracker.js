const axios = require("axios");
const LoginLog = require("../models/loginLogSchema");

function getClientIp(req) {
  const xff = req.headers["x-forwarded-for"];
  let rawIp = "";
  if (typeof xff === "string" && xff.trim()) {
    rawIp = xff.split(",")[0].trim();
  } else if (req.headers["x-real-ip"]) {
    rawIp = String(req.headers["x-real-ip"]).trim();
  } else {
    rawIp = req.ip || req.socket?.remoteAddress || "";
  }
  return rawIp.replace(/^::ffff:/, "");
}

function parseUserAgent(ua = "") {
  const s = String(ua);

  let deviceType = "Desktop";
  if (/iPad|Tablet|PlayBook|Silk/i.test(s) || (/Android/i.test(s) && !/Mobile/i.test(s))) {
    deviceType = "Tablet";
  } else if (/Mobile|iPhone|iPod|Android|BlackBerry|IEMobile|Opera Mini/i.test(s)) {
    deviceType = "Mobile";
  }

  let os = "Unknown";
  if (/Windows NT/i.test(s)) os = "Windows";
  else if (/Android/i.test(s)) os = "Android";
  else if (/iPhone|iPad|iPod/i.test(s)) os = "iOS";
  else if (/Mac OS X|Macintosh/i.test(s)) os = "macOS";
  else if (/Linux/i.test(s)) os = "Linux";

  let browser = "Unknown";
  if (/Edg\//i.test(s)) browser = "Edge";
  else if (/OPR\/|Opera/i.test(s)) browser = "Opera";
  else if (/Chrome\/|CriOS\//i.test(s)) browser = "Chrome";
  else if (/Firefox\/|FxiOS\//i.test(s)) browser = "Firefox";
  else if (/Safari\//i.test(s)) browser = "Safari";

  return { deviceType, os, browser };
}

function isPrivateOrLocalIp(ip) {
  if (!ip) return true;
  if (ip === "::1" || ip === "127.0.0.1" || ip === "localhost") return true;
  if (/^(10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.)/.test(ip)) return true;
  return false;
}

async function resolveLocation(ip) {
  if (isPrivateOrLocalIp(ip)) return "Local Network";
  try {
    const res = await axios.get(
      `http://ip-api.com/json/${encodeURIComponent(ip)}?fields=status,city,regionName,country`,
      { timeout: 2000 }
    );
    if (res.data?.status === "success") {
      const parts = [res.data.city, res.data.regionName, res.data.country].filter(Boolean);
      return parts.join(", ") || "Unknown";
    }
  } catch (_) {
    // Ignore geo lookup failures so login is never blocked
  }
  return "Unknown";
}

async function recordLoginAttempt(req, details) {
  try {
    const userAgent = req.headers["user-agent"] || "";
    const ipAddress = getClientIp(req);
    const { deviceType, os, browser } = parseUserAgent(userAgent);
    const location = await resolveLocation(ipAddress);

    await LoginLog.create({
      email: details.email || "",
      name: details.name || "",
      picture: details.picture || "",
      loginMethod: details.loginMethod,
      status: details.status,
      reason: details.reason || "",
      role: details.role || "",
      empId: details.empId || "",
      ipAddress,
      location,
      deviceType,
      browser,
      os,
      userAgent,
    });
  } catch (err) {
    console.error("Failed to record login attempt:", err.message);
  }
}

module.exports = {
  recordLoginAttempt,
};