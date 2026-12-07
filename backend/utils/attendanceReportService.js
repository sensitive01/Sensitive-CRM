const mongoose = require("mongoose");
const AttendanceModel = require("../models/attendanceModel");
const Employee = require("../models/employeeSchema");
const sendEmail = require("./sendEmail");

const DEFAULT_TIMEZONE = process.env.REPORT_TIMEZONE || "Asia/Kolkata";

let reportSchedulerStarted = false;
let lastReportSentForToday = "";

function getZonedDateParts(date = new Date(), timeZone = DEFAULT_TIMEZONE) {
  const formatter = new Intl.DateTimeFormat("en-CA", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: false,
  });
  const parts = {};
  for (const part of formatter.formatToParts(date)) {
    if (part.type !== "literal") parts[part.type] = part.value;
  }
  const hour = Number(parts.hour === "24" ? 0 : parts.hour);
  return {
    dateStr: `${parts.year}-${parts.month}-${parts.day}`,
    hour,
    minute: Number(parts.minute),
  };
}

function getYesterdayDateStr(todayStr) {
  const [y, m, d] = todayStr.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  dt.setUTCDate(dt.getUTCDate() - 1);
  return dt.toISOString().slice(0, 10);
}

function getDayBoundsUtcForIst(dateStr) {
  // Asia/Kolkata is UTC+05:30; anchor day bounds to IST midnight
  const start = new Date(`${dateStr}T00:00:00.000+05:30`);
  const end = new Date(`${dateStr}T23:59:59.999+05:30`);
  return { start, end };
}

function escapeHtml(value) {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function parseTimeToDate(timeString, baseDateValue, timeZone = DEFAULT_TIMEZONE) {
  if (!timeString) return null;
  const directDate = new Date(timeString);
  if (!isNaN(directDate)) return directDate;

  if (typeof timeString !== "string") return null;
  const match = timeString.trim().match(/^(\d{1,2}):(\d{2})(?::(\d{2}))?(?:\s*(AM|PM))?$/i);
  if (!match) return null;

  const base = baseDateValue ? new Date(baseDateValue) : new Date();
  const baseDateStr = getZonedDateParts(isNaN(base) ? new Date() : base, timeZone).dateStr;
  let hrs = parseInt(match[1], 10);
  const meridiem = match[4] ? match[4].toUpperCase() : "";
  if (meridiem === "PM" && hrs < 12) hrs += 12;
  if (meridiem === "AM" && hrs === 12) hrs = 0;
  const mins = String(parseInt(match[2], 10)).padStart(2, "0");
  const secs = String(parseInt(match[3] || 0, 10)).padStart(2, "0");
  const hh = String(hrs).padStart(2, "0");
  return new Date(`${baseDateStr}T${hh}:${mins}:${secs}+05:30`);
}

function formatTimeDisplay(timeString, baseDateValue, timeZone = DEFAULT_TIMEZONE) {
  if (!timeString) return "—";
  const parsed = parseTimeToDate(timeString, baseDateValue, timeZone);
  if (!parsed || isNaN(parsed)) return String(timeString);
  return parsed.toLocaleTimeString("en-US", {
    timeZone,
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: true,
  });
}

function formatWorkingHours(record) {
  if (!record || !record.logouttime) return "—";
  const loginDate = parseTimeToDate(record.logintime || record.createdAt, record.createdAt);
  const logoutDate = parseTimeToDate(record.logouttime, record.createdAt);
  if (!loginDate || !logoutDate) return "—";

  let diffMs = logoutDate.getTime() - loginDate.getTime();
  if (diffMs < 0 && typeof record.logouttime === "string" && !record.logouttime.includes("T")) {
    diffMs += 24 * 60 * 60 * 1000;
  }
  if (diffMs < 0) return "—";
  const totalMinutes = Math.floor(diffMs / 60000);
  const hrs = Math.floor(totalMinutes / 60);
  const mins = totalMinutes % 60;
  return `${hrs}h ${String(mins).padStart(2, "0")}m`;
}

function buildReportHtml({ reportDate, rows, stats }) {
  const employeeCardsHtml = rows
    .map((row, idx) => {
      const statusBadge = row.present
        ? `<span style="display:inline-block;padding:3px 10px;border-radius:999px;background:#dcfce7;color:#166534;font-weight:700;font-size:11px;">Present</span>`
        : `<span style="display:inline-block;padding:3px 10px;border-radius:999px;background:#fee2e2;color:#991b1b;font-weight:700;font-size:11px;">Absent</span>`;

      const reportBody = row.workReport
        ? `<span style="white-space:pre-wrap;word-break:break-word;color:#1e293b;">${escapeHtml(row.workReport)}</span>`
        : `<span style="color:#c2410c;font-weight:600;">Not Submitted</span>`;

      const attachmentHtml = row.attachment
        ? `<div style="margin-top:6px;"><a href="${escapeHtml(row.attachment)}" target="_blank" style="color:#2563eb;text-decoration:underline;font-weight:600;">View Attachment</a></div>`
        : "";

      const presentDetailsHtml = row.present
        ? `
          <table style="width:100%;border-collapse:collapse;table-layout:fixed;border-top:1px solid #e2e8f0;background:#f8fafc;">
            <tr>
              <td style="width:33.33%;padding:8px 6px;border-right:1px solid #e2e8f0;vertical-align:top;">
                <div style="font-size:10px;color:#64748b;text-transform:uppercase;">Login</div>
                <div style="font-size:12px;font-weight:600;color:#15803d;margin-top:2px;">${escapeHtml(row.loginTime)}</div>
              </td>
              <td style="width:33.33%;padding:8px 6px;border-right:1px solid #e2e8f0;vertical-align:top;">
                <div style="font-size:10px;color:#64748b;text-transform:uppercase;">Logout</div>
                <div style="font-size:12px;font-weight:600;color:${row.loggedOut ? "#15803d" : "#dc2626"};margin-top:2px;">${escapeHtml(row.logoutTime)}</div>
              </td>
              <td style="width:33.34%;padding:8px 6px;vertical-align:top;">
                <div style="font-size:10px;color:#64748b;text-transform:uppercase;">Hours</div>
                <div style="font-size:12px;font-weight:700;color:#1d4ed8;margin-top:2px;">${escapeHtml(row.workingHours)}</div>
              </td>
            </tr>
          </table>
          <div style="padding:10px;border-top:1px solid #e2e8f0;background:#ffffff;font-size:12px;line-height:1.5;word-break:break-word;">
            <div style="font-weight:700;color:#1e40af;margin-bottom:3px;">Work Report</div>
            ${reportBody}${attachmentHtml}
          </div>`
        : "";

      return `
        <table style="width:100%;border-collapse:collapse;margin-bottom:10px;border:1px solid #cbd5e1;background:#ffffff;">
          <tr>
            <td style="padding:10px;">
              <table style="width:100%;border-collapse:collapse;">
                <tr>
                  <td style="vertical-align:top;">
                    <div style="font-weight:700;color:#0f172a;font-size:13px;">${idx + 1}. ${escapeHtml(row.name)}</div>
                    <div style="font-size:11px;color:#2563eb;font-weight:600;margin-top:2px;">${escapeHtml(row.empId)}${row.department ? ` · ${escapeHtml(row.department)}` : ""}</div>
                  </td>
                  <td style="text-align:right;vertical-align:top;white-space:nowrap;">${statusBadge}</td>
                </tr>
              </table>
            </td>
          </tr>
          ${
            presentDetailsHtml
              ? `<tr><td style="padding:0;">${presentDetailsHtml}</td></tr>`
              : ""
          }
        </table>`;
    })
    .join("");

  return `
    <div style="font-family:Arial,Helvetica,sans-serif;background:#f1f5f9;padding:10px;color:#0f172a;">
      <div style="width:100%;max-width:680px;margin:0 auto;background:#ffffff;border:1px solid #e2e8f0;">
        <div style="background:#2563eb;color:#ffffff;padding:16px;">
          <h2 style="margin:0;font-size:17px;">Daily Employee Attendance &amp; Work Report</h2>
          <p style="margin:6px 0 0;font-size:12px;opacity:0.95;">Report Date: <strong>${escapeHtml(reportDate)}</strong> (Sensitive Technologies CRM)</p>
        </div>

        <div style="padding:12px;">
          <table style="width:100%;border-collapse:collapse;margin-bottom:14px;table-layout:fixed;">
            <tr>
              <td style="width:25%;padding:8px 2px;background:#f8fafc;border:1px solid #e2e8f0;text-align:center;">
                <div style="font-size:10px;color:#64748b;text-transform:uppercase;">Employees</div>
                <div style="font-size:18px;font-weight:700;color:#0f172a;margin-top:2px;">${stats.totalEmployees}</div>
              </td>
              <td style="width:25%;padding:8px 2px;background:#f0fdf4;border:1px solid #bbf7d0;text-align:center;">
                <div style="font-size:10px;color:#166534;text-transform:uppercase;">Present</div>
                <div style="font-size:18px;font-weight:700;color:#15803d;margin-top:2px;">${stats.presentCount}</div>
              </td>
              <td style="width:25%;padding:8px 2px;background:#fef2f2;border:1px solid #fecaca;text-align:center;">
                <div style="font-size:10px;color:#991b1b;text-transform:uppercase;">Absent</div>
                <div style="font-size:18px;font-weight:700;color:#dc2626;margin-top:2px;">${stats.absentCount}</div>
              </td>
              <td style="width:25%;padding:8px 2px;background:#eff6ff;border:1px solid #bfdbfe;text-align:center;">
                <div style="font-size:10px;color:#1e40af;text-transform:uppercase;">Reports</div>
                <div style="font-size:18px;font-weight:700;color:#2563eb;margin-top:2px;">${stats.submittedReports}</div>
              </td>
            </tr>
          </table>

          ${
            employeeCardsHtml ||
            `<div style="padding:20px;text-align:center;color:#64748b;border:1px solid #e2e8f0;">No active employees or attendance records found for this date.</div>`
          }
        </div>
      </div>
    </div>`;
}

/**
 * Generates and emails the previous day's (or specified date's) attendance & work report.
 */
async function generateAndSendAttendanceReport({ targetDate, recipientEmail } = {}) {
  const todayStr = getZonedDateParts(new Date()).dateStr;
  const reportDate = targetDate || getYesterdayDateStr(todayStr);
  const { start, end } = getDayBoundsUtcForIst(reportDate);

  const [employees, attendanceDocs] = await Promise.all([
    Employee.find(
      { status: { $regex: /^active$/i } },
      { _id: 1, empId: 1, name: 1, department: 1, role: 1 }
    )
      .sort({ empId: 1, name: 1 })
      .lean(),
    AttendanceModel.find({ createdAt: { $gte: start, $lte: end } })
      .sort({ createdAt: 1 })
      .lean(),
  ]);

  const empByObjectId = new Map();
  const empByEmpId = new Map();
  for (const emp of employees) {
    empByObjectId.set(String(emp._id), emp);
    if (emp.empId) empByEmpId.set(String(emp.empId), emp);
  }

  const attendanceByEmpKey = new Map();
  const extraRecords = [];

  for (const rec of attendanceDocs) {
    let matchedEmp = null;
    if (rec.employeeId && mongoose.Types.ObjectId.isValid(rec.employeeId)) {
      matchedEmp = empByObjectId.get(String(rec.employeeId)) || null;
    }
    if (!matchedEmp && rec.employeeId) {
      matchedEmp = empByEmpId.get(String(rec.employeeId)) || null;
    }
    if (matchedEmp) {
      attendanceByEmpKey.set(String(matchedEmp._id), rec);
    } else {
      extraRecords.push(rec);
    }
  }

  const rows = [];
  for (const emp of employees) {
    const rec = attendanceByEmpKey.get(String(emp._id));
    if (rec) {
      rows.push({
        empId: emp.empId || "N/A",
        name: emp.name || rec.employeeName || "N/A",
        department: emp.department || "",
        present: true,
        loginTime: formatTimeDisplay(rec.logintime || rec.createdAt, rec.createdAt),
        logoutTime: rec.logouttime
          ? formatTimeDisplay(rec.logouttime, rec.createdAt)
          : "Not Logged Out",
        loggedOut: Boolean(rec.logouttime),
        workingHours: formatWorkingHours(rec),
        workReport: rec.workReport || "",
        attachment: rec.attachment || "",
      });
    } else {
      rows.push({
        empId: emp.empId || "N/A",
        name: emp.name || "N/A",
        department: emp.department || "",
        present: false,
        loginTime: "—",
        logoutTime: "—",
        loggedOut: false,
        workingHours: "—",
        workReport: "",
        attachment: "",
      });
    }
  }

  for (const rec of extraRecords) {
    rows.push({
      empId: rec.employeeId || "N/A",
      name: rec.employeeName || "N/A",
      department: "",
      present: true,
      loginTime: formatTimeDisplay(rec.logintime || rec.createdAt, rec.createdAt),
      logoutTime: rec.logouttime
        ? formatTimeDisplay(rec.logouttime, rec.createdAt)
        : "Not Logged Out",
      loggedOut: Boolean(rec.logouttime),
      workingHours: formatWorkingHours(rec),
      workReport: rec.workReport || "",
      attachment: rec.attachment || "",
    });
  }

  const presentCount = rows.filter((r) => r.present).length;
  const submittedReports = rows.filter((r) => r.present && r.workReport.trim()).length;
  const stats = {
    totalEmployees: employees.length,
    presentCount,
    absentCount: Math.max(employees.length - presentCount, 0),
    submittedReports,
  };

  const toList = (
    recipientEmail ||
    process.env.ATTENDANCE_REPORT_EMAIL ||
    process.env.OFFICE_EMAIL ||
    process.env.EMAIL_USER_CRM ||
    ""
  )
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);

  if (toList.length === 0) {
    throw new Error(
      "No recipient configured. Set ATTENDANCE_REPORT_EMAIL or OFFICE_EMAIL in backend/.env"
    );
  }

  const html = buildReportHtml({ reportDate, rows, stats });
  const subject = `Daily Attendance & Work Report - ${reportDate} (${stats.presentCount}/${stats.totalEmployees} Present)`;

  for (const to of toList) {
    await sendEmail({ to, subject, html });
  }

  return { reportDate, recipients: toList, stats };
}

function startAttendanceReportScheduler() {
  if (reportSchedulerStarted) return;
  reportSchedulerStarted = true;

  setInterval(async () => {
    const { dateStr, hour, minute } = getZonedDateParts(new Date());
    if (hour === 6 && minute === 0 && lastReportSentForToday !== dateStr) {
      lastReportSentForToday = dateStr;
      console.log(`[AttendanceReportScheduler] Sending 06:00 AM report for yesterday...`);
      try {
        const result = await generateAndSendAttendanceReport();
        console.log(
          `[AttendanceReportScheduler] Report sent for ${result.reportDate} to ${result.recipients.join(", ")}`
        );
      } catch (err) {
        console.error("[AttendanceReportScheduler] Failed to send report:", err.message);
      }
    }
  }, 60 * 1000);
}

module.exports = {
  generateAndSendAttendanceReport,
  startAttendanceReportScheduler,
};
