import React, { useEffect, useState, useCallback } from "react";
import {
  ShieldCheck,
  Search,
  RefreshCw,
  Trash2,
  MapPin,
  Monitor,
  Smartphone,
  Tablet,
  Globe,
} from "lucide-react";
import {
  getLoginLogs,
  deleteLoginLog,
} from "../../api/services/projectServices";

const STATUS_BADGE = {
  Success: "bg-emerald-100 text-emerald-800 border-emerald-200",
  Unregistered: "bg-amber-100 text-amber-800 border-amber-200",
  Inactive: "bg-orange-100 text-orange-800 border-orange-200",
  Failed: "bg-red-100 text-red-800 border-red-200",
};

const METHOD_BADGE = {
  Google: "bg-blue-100 text-blue-800",
  "Email OTP": "bg-purple-100 text-purple-800",
};

const DeviceIcon = ({ type }) => {
  if (type === "Mobile") return <Smartphone className="h-4 w-4 text-slate-500" />;
  if (type === "Tablet") return <Tablet className="h-4 w-4 text-slate-500" />;
  return <Monitor className="h-4 w-4 text-slate-500" />;
};

const PersonAvatar = ({ picture, name, email }) => {
  const [imgFailed, setImgFailed] = useState(false);
  const initial = (name || email || "?").charAt(0).toUpperCase();

  if (picture && !imgFailed) {
    return (
      <img
        src={picture}
        alt={name || email}
        referrerPolicy="no-referrer"
        onError={() => setImgFailed(true)}
        className="h-8 w-8 rounded-full object-cover shrink-0 border border-slate-200"
      />
    );
  }

  return (
    <div className="h-8 w-8 rounded-full bg-blue-100 text-blue-700 font-bold flex items-center justify-center text-xs shrink-0">
      {initial}
    </div>
  );
};

const formatDateTime = (iso) => {
  if (!iso) return "—";
  return new Date(iso).toLocaleString("en-IN", {
    timeZone: "Asia/Kolkata",
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hour12: true,
  });
};

export default function LoginLogs() {
  const [logs, setLogs] = useState([]);
  const [stats, setStats] = useState({
    total: 0,
    successCount: 0,
    unregisteredCount: 0,
    inactiveCount: 0,
    failedCount: 0,
  });
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("ALL");
  const [loginMethod, setLoginMethod] = useState("ALL");
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(25);
  const [totalPages, setTotalPages] = useState(1);

  const fetchLogs = useCallback(async () => {
    try {
      setLoading(true);
      const res = await getLoginLogs({
        page,
        limit,
        search,
        status,
        loginMethod,
      });
      if (res.status === 200) {
        setLogs(res.data.logs || []);
        setStats(
          res.data.stats || {
            total: 0,
            successCount: 0,
            unregisteredCount: 0,
            inactiveCount: 0,
            failedCount: 0,
          }
        );
        setTotalPages(res.data.totalPages || 1);
      }
    } catch (err) {
      console.error("Failed to fetch login logs:", err);
    } finally {
      setLoading(false);
    }
  }, [page, limit, search, status, loginMethod]);

  useEffect(() => {
    fetchLogs();
  }, [fetchLogs]);

  const handleDelete = async (id) => {
    if (!window.confirm("Delete this login log entry?")) return;
    try {
      await deleteLoginLog(id);
      fetchLogs();
    } catch (err) {
      console.error("Failed to delete login log:", err);
    }
  };

  return (
    <div className="w-full max-w-full mx-auto p-3 sm:p-6 mt-20 sm:mt-24 overflow-x-hidden">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 mb-6">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-slate-800 flex items-center gap-2">
            <ShieldCheck className="h-7 w-7 text-blue-600 shrink-0" />
            Login Activity &amp; Attempts
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 mt-1">
            All Google &amp; Email OTP login attempts with location, device, browser, and OS details
          </p>
        </div>
        <button
          onClick={fetchLogs}
          className="self-start sm:self-auto flex items-center gap-2 bg-blue-600 hover:bg-blue-700 text-white px-4 py-2 rounded-lg text-sm font-medium shadow-sm whitespace-nowrap"
        >
          <RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} />
          Refresh
        </button>
      </div>

      {/* Summary Cards */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3 sm:gap-4 mb-6">
        <button
          type="button"
          onClick={() => {
            setStatus("ALL");
            setPage(1);
          }}
          className={`text-left bg-white rounded-lg border p-3 sm:p-4 shadow-sm transition cursor-pointer hover:shadow-md ${
            status === "ALL" ? "ring-2 ring-blue-500 border-blue-500 bg-blue-50/30" : ""
          }`}
        >
          <p className="text-[11px] uppercase text-slate-500 font-medium">Total Attempts</p>
          <p className="text-xl sm:text-2xl font-bold text-slate-800 mt-1">{stats.total}</p>
        </button>
        <button
          type="button"
          onClick={() => {
            setStatus((prev) => (prev === "Success" ? "ALL" : "Success"));
            setPage(1);
          }}
          className={`text-left bg-white rounded-lg border p-3 sm:p-4 shadow-sm transition cursor-pointer hover:shadow-md ${
            status === "Success" ? "ring-2 ring-emerald-500 border-emerald-500 bg-emerald-50/30" : ""
          }`}
        >
          <p className="text-[11px] uppercase text-emerald-700 font-medium">Successful</p>
          <p className="text-xl sm:text-2xl font-bold text-emerald-700 mt-1">{stats.successCount}</p>
        </button>
        <button
          type="button"
          onClick={() => {
            setStatus((prev) => (prev === "Unregistered" ? "ALL" : "Unregistered"));
            setPage(1);
          }}
          className={`text-left bg-white rounded-lg border p-3 sm:p-4 shadow-sm transition cursor-pointer hover:shadow-md ${
            status === "Unregistered" ? "ring-2 ring-amber-500 border-amber-500 bg-amber-50/30" : ""
          }`}
        >
          <p className="text-[11px] uppercase text-amber-700 font-medium">Unregistered</p>
          <p className="text-xl sm:text-2xl font-bold text-amber-700 mt-1">{stats.unregisteredCount}</p>
        </button>
        <button
          type="button"
          onClick={() => {
            setStatus((prev) =>
              prev === "FAILED_OR_INACTIVE" ? "ALL" : "FAILED_OR_INACTIVE"
            );
            setPage(1);
          }}
          className={`text-left bg-white rounded-lg border p-3 sm:p-4 shadow-sm transition cursor-pointer hover:shadow-md ${
            status === "FAILED_OR_INACTIVE" ? "ring-2 ring-red-500 border-red-500 bg-red-50/30" : ""
          }`}
        >
          <p className="text-[11px] uppercase text-red-700 font-medium">Failed / Inactive</p>
          <p className="text-xl sm:text-2xl font-bold text-red-700 mt-1">
            {(stats.failedCount || 0) + (stats.inactiveCount || 0)}
          </p>
        </button>
      </div>

      {/* Filters */}
      <div className="bg-white rounded-t-lg border border-b-0 p-3 sm:p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="relative w-full lg:w-72">
          <Search className="h-4 w-4 text-slate-400 absolute left-3 top-2.5" />
          <input
            type="text"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
            placeholder="Search email, name, IP, location..."
            className="border border-slate-300 rounded-md pl-9 pr-3 py-1.5 text-sm w-full"
          />
        </div>

        <div className="grid grid-cols-2 sm:flex gap-2.5">
          <select
            value={status}
            onChange={(e) => {
              setStatus(e.target.value);
              setPage(1);
            }}
            className="border border-slate-300 rounded-md px-3 py-1.5 text-sm bg-white"
          >
            <option value="ALL">All Status</option>
            <option value="Success">Success</option>
            <option value="Unregistered">Unregistered</option>
            <option value="FAILED_OR_INACTIVE">Failed / Inactive</option>
            <option value="Inactive">Inactive</option>
            <option value="Failed">Failed</option>
          </select>

          <select
            value={loginMethod}
            onChange={(e) => {
              setLoginMethod(e.target.value);
              setPage(1);
            }}
            className="border border-slate-300 rounded-md px-3 py-1.5 text-sm bg-white"
          >
            <option value="ALL">All Methods</option>
            <option value="Google">Google</option>
            <option value="Email OTP">Email OTP</option>
          </select>
        </div>
      </div>

      {/* Table */}
      <div className="bg-white border rounded-b-lg shadow-sm overflow-hidden">
        {loading ? (
          <p className="text-center p-8 text-slate-500">Loading login attempts...</p>
        ) : logs.length === 0 ? (
          <p className="text-center p-8 text-slate-500">No login attempts recorded yet.</p>
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full text-sm text-left">
                <thead className="bg-[#2563eb] text-white">
                  <tr>
                    <th className="p-3 whitespace-nowrap">S.No</th>
                    <th className="p-3 whitespace-nowrap">Date &amp; Time</th>
                    <th className="p-3 whitespace-nowrap">Person</th>
                    <th className="p-3 whitespace-nowrap">Method</th>
                    <th className="p-3 whitespace-nowrap">Status</th>
                    <th className="p-3 whitespace-nowrap">Location &amp; IP</th>
                    <th className="p-3 whitespace-nowrap">Device</th>
                    <th className="p-3 whitespace-nowrap">Browser</th>
                    <th className="p-3 whitespace-nowrap">OS</th>
                    <th className="p-3 text-center whitespace-nowrap">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {logs.map((log, idx) => (
                    <tr key={log._id} className="hover:bg-slate-50">
                      <td className="p-3 whitespace-nowrap text-xs font-semibold text-slate-600">
                        {(page - 1) * limit + idx + 1}
                      </td>
                      <td className="p-3 whitespace-nowrap text-xs text-slate-600">
                        {formatDateTime(log.createdAt)}
                      </td>
                      <td className="p-3">
                        <div className="flex items-center gap-2.5 min-w-[180px]">
                          <PersonAvatar
                            picture={log.picture}
                            name={log.name}
                            email={log.email}
                          />
                          <div className="min-w-0">
                            <div className="font-semibold text-slate-800 truncate">
                              {log.name || "Unknown User"}
                            </div>
                            <div className="text-xs text-slate-500 truncate">
                              {log.email || "—"}
                            </div>
                            {log.role && (
                              <span className="text-[10px] font-medium text-blue-600">
                                {log.role} {log.empId ? `· ${log.empId}` : ""}
                              </span>
                            )}
                          </div>
                        </div>
                      </td>
                      <td className="p-3 whitespace-nowrap">
                        <span
                          className={`inline-block px-2 py-0.5 rounded-full text-xs font-semibold ${
                            METHOD_BADGE[log.loginMethod] || "bg-slate-100 text-slate-700"
                          }`}
                        >
                          {log.loginMethod}
                        </span>
                      </td>
                      <td className="p-3 whitespace-nowrap">
                        <span
                          className={`inline-block px-2 py-0.5 rounded-full text-xs font-semibold border ${
                            STATUS_BADGE[log.status] || "bg-slate-100 text-slate-700"
                          }`}
                        >
                          {log.status}
                        </span>
                        {log.reason && (
                          <div className="text-[11px] text-slate-500 mt-0.5">
                            {log.reason}
                          </div>
                        )}
                      </td>
                      <td className="p-3 whitespace-nowrap">
                        <div className="flex items-center gap-1 text-slate-700 text-xs font-medium">
                          <MapPin className="h-3.5 w-3.5 text-rose-500 shrink-0" />
                          {log.location || "Unknown"}
                        </div>
                        <div className="text-[11px] text-slate-400">
                          IP: {log.ipAddress || "—"}
                        </div>
                      </td>
                      <td className="p-3 whitespace-nowrap">
                        <div className="flex items-center gap-1.5 text-slate-700 text-xs">
                          <DeviceIcon type={log.deviceType} />
                          {log.deviceType || "Desktop"}
                        </div>
                      </td>
                      <td className="p-3 whitespace-nowrap text-xs text-slate-700">
                        <div className="flex items-center gap-1">
                          <Globe className="h-3.5 w-3.5 text-blue-500" />
                          {log.browser || "Unknown"}
                        </div>
                      </td>
                      <td className="p-3 whitespace-nowrap text-xs text-slate-700">
                        {log.os || "Unknown"}
                      </td>
                      <td className="p-3 text-center whitespace-nowrap">
                        <button
                          onClick={() => handleDelete(log._id)}
                          className="text-red-500 hover:bg-red-50 p-1.5 rounded-full"
                          title="Delete Log"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="flex flex-wrap gap-2 justify-between items-center p-4 border-t border-slate-200">
              <div className="flex items-center gap-3">
                <span className="text-sm text-slate-600">
                  Page <strong>{page}</strong> of <strong>{totalPages}</strong>
                </span>
                <select
                  value={limit}
                  onChange={(e) => {
                    setLimit(Number(e.target.value));
                    setPage(1);
                  }}
                  className="border border-slate-300 rounded px-2 py-1 text-xs bg-white text-slate-700"
                >
                  {[10, 25, 50, 100].map((ps) => (
                    <option key={ps} value={ps}>
                      Show {ps}
                    </option>
                  ))}
                </select>
              </div>
              <div className="space-x-2">
                <button
                  onClick={() => setPage((p) => Math.max(p - 1, 1))}
                  disabled={page <= 1}
                  className="px-4 py-1.5 bg-blue-600 text-white rounded text-sm disabled:opacity-50"
                >
                  Previous
                </button>
                <button
                  onClick={() => setPage((p) => Math.min(p + 1, totalPages))}
                  disabled={page >= totalPages}
                  className="px-4 py-1.5 bg-blue-600 text-white rounded text-sm disabled:opacity-50"
                >
                  Next
                </button>
              </div>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
