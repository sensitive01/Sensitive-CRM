import React, { useEffect, useState, useMemo } from "react";
import {
  Calendar,
  Plus,
  Search,
  Eye,
  Edit2,
  Trash2,
  CheckCircle2,
  Clock,
  XCircle,
  Video,
  MapPin,
  Paperclip,
  X,
  FileText,
  Download,
  RefreshCw,
} from "lucide-react";
import { projectServices as axiosInstance } from "../../api/axios/axiosInstance";

const STATUS_OPTIONS = ["Scheduled", "Completed", "Postponed", "Cancelled"];

const STATUS_BADGE = {
  Scheduled: "bg-blue-100 text-blue-700 border-blue-200",
  Completed: "bg-emerald-100 text-emerald-700 border-emerald-200",
  Postponed: "bg-amber-100 text-amber-700 border-amber-200",
  Cancelled: "bg-rose-100 text-rose-700 border-rose-200",
};

const EMPTY_FORM = {
  client: "",
  status: "Scheduled",
  project: "",
  date: "",
  time: "",
  mode: "Online",
  location: "",
  additionalParticipants: "",
  title: "",
  highlights: "",
  description: "",
  attachments: [],
  minutesOfMeeting: "",
};

const formatDateOnly = (val) => {
  if (!val) return "—";
  const d = new Date(val);
  if (isNaN(d.getTime())) return "—";
  return d.toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
};

const formatTime12 = (timeStr) => {
  if (!timeStr) return "";
  const [hStr, mStr] = timeStr.split(":");
  const h = Number(hStr);
  const m = Number(mStr);
  if (isNaN(h) || isNaN(m)) return timeStr;
  const ampm = h >= 12 ? "pm" : "am";
  const h12 = h % 12 || 12;
  return `${String(h12).padStart(2, "0")}:${String(m).padStart(2, "0")} ${ampm}`;
};

const formatDateTime = (val, timeStr) => {
  if (!val) return "—";
  const datePart = formatDateOnly(val);
  if (timeStr) return `${datePart}, ${formatTime12(timeStr)}`;
  const d = new Date(val);
  if (!isNaN(d.getTime()) && (d.getHours() !== 0 || d.getMinutes() !== 0)) {
    const timePart = d.toLocaleTimeString("en-IN", {
      hour: "2-digit",
      minute: "2-digit",
      hour12: true,
    });
    return `${datePart}, ${timePart}`;
  }
  return datePart;
};

const toDateInput = (val) => {
  if (!val) return "";
  const d = new Date(val);
  if (isNaN(d.getTime())) return "";
  const pad = (n) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
};

const Schedules = () => {
  const [schedules, setSchedules] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("All");
  const [modeFilter, setModeFilter] = useState("All");
  const [currentPage, setCurrentPage] = useState(1);
  const ITEMS_PER_PAGE = 10;

  // Modals
  const [showFormModal, setShowFormModal] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [formData, setFormData] = useState(EMPTY_FORM);
  const [saving, setSaving] = useState(false);

  const [viewItem, setViewItem] = useState(null);
  const [previewAttachment, setPreviewAttachment] = useState(null);

  const [statusModalItem, setStatusModalItem] = useState(null);
  const [newStatus, setNewStatus] = useState("Completed");
  const [momText, setMomText] = useState("");
  const [postponedDate, setPostponedDate] = useState("");
  const [postponedTime, setPostponedTime] = useState("");
  const [updatingStatus, setUpdatingStatus] = useState(false);

  const fetchSchedules = async () => {
    try {
      setLoading(true);
      const res = await axiosInstance.get("/api/schedules");
      setSchedules(res.data?.data || []);
    } catch (err) {
      console.error("Failed to fetch schedules:", err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchSchedules();
  }, []);

  const stats = useMemo(() => {
    const total = schedules.length;
    const scheduled = schedules.filter((s) => s.status === "Scheduled").length;
    const completed = schedules.filter((s) => s.status === "Completed").length;
    const postponedOrCancelled = schedules.filter(
      (s) => s.status === "Postponed" || s.status === "Cancelled"
    ).length;
    return { total, scheduled, completed, postponedOrCancelled };
  }, [schedules]);

  const filteredSchedules = useMemo(() => {
    return schedules.filter((item) => {
      if (statusFilter !== "All") {
        if (statusFilter === "Postponed/Cancelled") {
          if (item.status !== "Postponed" && item.status !== "Cancelled") return false;
        } else if (item.status !== statusFilter) {
          return false;
        }
      }
      if (modeFilter !== "All" && item.mode !== modeFilter) return false;
      if (search.trim()) {
        const q = search.trim().toLowerCase();
        const hay = [
          item.client,
          item.project,
          item.title,
          item.location,
          item.additionalParticipants,
        ]
          .filter(Boolean)
          .join(" ")
          .toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [schedules, statusFilter, modeFilter, search]);

  useEffect(() => {
    setCurrentPage(1);
  }, [search, statusFilter, modeFilter]);

  const totalPages = Math.max(1, Math.ceil(filteredSchedules.length / ITEMS_PER_PAGE));
  const paginatedSchedules = useMemo(() => {
    const start = (currentPage - 1) * ITEMS_PER_PAGE;
    return filteredSchedules.slice(start, start + ITEMS_PER_PAGE);
  }, [filteredSchedules, currentPage]);

  const openAddModal = () => {
    setEditingId(null);
    setFormData(EMPTY_FORM);
    setShowFormModal(true);
  };

  const openEditModal = (item) => {
    setEditingId(item._id);
    setFormData({
      client: item.client || "",
      status: item.status || "Scheduled",
      project: item.project || "",
      date: toDateInput(item.dateTime),
      time: item.time || "",
      mode: item.mode || "Online",
      location: item.location || "",
      additionalParticipants: item.additionalParticipants || "",
      title: item.title || "",
      highlights: item.highlights || "",
      description: item.description || "",
      attachments: item.attachments || [],
      minutesOfMeeting: item.minutesOfMeeting || "",
    });
    setShowFormModal(true);
  };

  const handleFileChange = async (e) => {
    const files = Array.from(e.target.files || []);
    if (!files.length) return;

    const readFile = (file) =>
      new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () =>
          resolve({
            name: file.name,
            type: file.type,
            size: file.size,
            data: reader.result,
          });
        reader.onerror = reject;
        reader.readAsDataURL(file);
      });

    try {
      const encoded = await Promise.all(files.map(readFile));
      setFormData((prev) => ({
        ...prev,
        attachments: [...prev.attachments, ...encoded],
      }));
    } catch (err) {
      console.error("Error reading attachments:", err);
    }
    e.target.value = "";
  };

  const removeAttachment = (idx) => {
    setFormData((prev) => ({
      ...prev,
      attachments: prev.attachments.filter((_, i) => i !== idx),
    }));
  };

  const handleSave = async (e) => {
    e.preventDefault();
    if (!formData.client.trim() || !formData.title.trim() || !formData.date) {
      alert("Please fill Client, Title / Agenda, and Date.");
      return;
    }

    try {
      setSaving(true);
      const isoDate = formData.time
        ? new Date(`${formData.date}T${formData.time}`).toISOString()
        : new Date(`${formData.date}T00:00:00`).toISOString();
      const payload = {
        ...formData,
        dateTime: isoDate,
        time: formData.time || "",
        createdBy: localStorage.getItem("empName") || localStorage.getItem("role") || "",
      };

      if (editingId) {
        await axiosInstance.put(`/api/schedules/${editingId}`, payload);
      } else {
        await axiosInstance.post("/api/schedules", payload);
      }

      setShowFormModal(false);
      await fetchSchedules();
    } catch (err) {
      console.error("Error saving schedule:", err);
      alert(err.response?.data?.message || "Failed to save schedule");
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id) => {
    if (!window.confirm("Are you sure you want to delete this schedule?")) return;
    try {
      await axiosInstance.delete(`/api/schedules/${id}`);
      await fetchSchedules();
    } catch (err) {
      console.error("Error deleting schedule:", err);
      alert("Failed to delete schedule");
    }
  };

  const openStatusModal = (item) => {
    setStatusModalItem(item);
    setNewStatus(item.status === "Scheduled" ? "Completed" : item.status);
    setMomText(item.minutesOfMeeting || "");
    setPostponedDate(toDateInput(item.postponedDate));
    setPostponedTime(item.postponedTime || "");
  };

  const handleStatusSubmit = async (e) => {
    e.preventDefault();
    if (!statusModalItem) return;
    if (newStatus === "Postponed" && !postponedDate) {
      alert("Please select the postponed date.");
      return;
    }
    try {
      setUpdatingStatus(true);
      await axiosInstance.patch(`/api/schedules/${statusModalItem._id}/status`, {
        status: newStatus,
        minutesOfMeeting: newStatus === "Completed" ? momText : statusModalItem.minutesOfMeeting,
        postponedDate: newStatus === "Postponed" ? new Date(`${postponedDate}T${postponedTime || "00:00:00"}`).toISOString() : null,
        postponedTime: newStatus === "Postponed" ? postponedTime : "",
      });
      setStatusModalItem(null);
      await fetchSchedules();
    } catch (err) {
      console.error("Error updating status:", err);
      alert("Failed to update status");
    } finally {
      setUpdatingStatus(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 pt-24 sm:pt-28 px-4 pb-8 md:px-6">
      <div className="max-w-7xl mx-auto space-y-5">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div>
            <h1 className="text-2xl font-bold text-slate-900 flex items-center gap-2">
              <Calendar className="w-6 h-6 text-blue-600" />
              Schedules
            </h1>
            <p className="text-sm text-slate-500 mt-0.5">
              Manage client meetings, online/offline schedules, attachments, and Minutes of Meeting.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={fetchSchedules}
              className="px-3 py-2 rounded-lg border border-slate-200 bg-white text-slate-700 hover:bg-slate-100 text-sm font-medium flex items-center gap-1.5"
            >
              <RefreshCw className="w-4 h-4" />
              Refresh
            </button>
            <button
              onClick={openAddModal}
              className="px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-sm font-medium flex items-center gap-1.5 shadow-sm"
            >
              <Plus className="w-4 h-4" />
              Add Schedule
            </button>
          </div>
        </div>

        {/* Summary Cards */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          <button
            onClick={() => setStatusFilter("All")}
            className={`text-left p-4 rounded-xl border bg-white transition ${
              statusFilter === "All" ? "border-blue-500 ring-2 ring-blue-100" : "border-slate-200"
            }`}
          >
            <div className="text-xs font-semibold text-slate-500 uppercase">Total Schedules</div>
            <div className="text-2xl font-bold text-slate-900 mt-1">{stats.total}</div>
          </button>
          <button
            onClick={() => setStatusFilter("Scheduled")}
            className={`text-left p-4 rounded-xl border bg-white transition ${
              statusFilter === "Scheduled"
                ? "border-blue-500 ring-2 ring-blue-100"
                : "border-slate-200"
            }`}
          >
            <div className="text-xs font-semibold text-blue-600 uppercase">Scheduled</div>
            <div className="text-2xl font-bold text-slate-900 mt-1">{stats.scheduled}</div>
          </button>
          <button
            onClick={() => setStatusFilter("Completed")}
            className={`text-left p-4 rounded-xl border bg-white transition ${
              statusFilter === "Completed"
                ? "border-emerald-500 ring-2 ring-emerald-100"
                : "border-slate-200"
            }`}
          >
            <div className="text-xs font-semibold text-emerald-600 uppercase">Completed</div>
            <div className="text-2xl font-bold text-slate-900 mt-1">{stats.completed}</div>
          </button>
          <button
            onClick={() => setStatusFilter("Postponed/Cancelled")}
            className={`text-left p-4 rounded-xl border bg-white transition ${
              statusFilter === "Postponed/Cancelled"
                ? "border-amber-500 ring-2 ring-amber-100"
                : "border-slate-200"
            }`}
          >
            <div className="text-xs font-semibold text-amber-600 uppercase">
              Postponed / Cancelled
            </div>
            <div className="text-2xl font-bold text-slate-900 mt-1">
              {stats.postponedOrCancelled}
            </div>
          </button>
        </div>

        {/* Filters */}
        <div className="bg-white p-3.5 rounded-xl border border-slate-200 flex flex-col md:flex-row gap-3 items-stretch md:items-center justify-between">
          <div className="relative flex-1 max-w-md">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search client, project, title, location..."
              className="w-full pl-9 pr-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-blue-500"
            >
              <option value="All">All Status</option>
              {STATUS_OPTIONS.map((st) => (
                <option key={st} value={st}>
                  {st}
                </option>
              ))}
              <option value="Postponed/Cancelled">Postponed / Cancelled</option>
            </select>
            <select
              value={modeFilter}
              onChange={(e) => setModeFilter(e.target.value)}
              className="px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-blue-500"
            >
              <option value="All">All Modes</option>
              <option value="Online">Online</option>
              <option value="Offline">Offline</option>
            </select>
          </div>
        </div>

        {/* Table */}
        <div className="bg-white rounded-xl border border-slate-200 overflow-hidden shadow-sm">
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="bg-blue-600 text-white text-xs uppercase">
                <tr>
                  <th className="px-4 py-3">S.No</th>
                  <th className="px-4 py-3">Title / Agenda</th>
                  <th className="px-4 py-3">Client</th>
                  <th className="px-4 py-3">Project</th>
                  <th className="px-4 py-3">Date & Time</th>
                  <th className="px-4 py-3">Mode / Location</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {loading ? (
                  <tr>
                    <td colSpan="8" className="px-4 py-10 text-center text-slate-500">
                      Loading schedules...
                    </td>
                  </tr>
                ) : filteredSchedules.length === 0 ? (
                  <tr>
                    <td colSpan="8" className="px-4 py-10 text-center text-slate-500">
                      No schedules found. Click &quot;Add Schedule&quot; to create one.
                    </td>
                  </tr>
                ) : (
                  paginatedSchedules.map((item, idx) => (
                    <tr key={item._id} className="hover:bg-slate-50">
                      <td className="px-4 py-3 font-medium text-slate-600">
                        {(currentPage - 1) * ITEMS_PER_PAGE + idx + 1}
                      </td>
                      <td className="px-4 py-3">
                        <div className="font-semibold text-slate-900">{item.title}</div>
                        {/* {item.attachments?.length > 0 && (
                          <div className="text-xs text-slate-500 flex items-center gap-1 mt-0.5">
                            <Paperclip className="w-3 h-3" />
                            {item.attachments.length} attachment(s)
                          </div>
                        )} */}
                      </td>
                      <td className="px-4 py-3 text-slate-700 font-medium">{item.client}</td>
                      <td className="px-4 py-3 text-slate-600">{item.project || "—"}</td>
                      <td className="px-4 py-3 text-slate-600 whitespace-nowrap">
                        <div>{formatDateTime(item.dateTime, item.time)}</div>
                        {item.status === "Postponed" && item.postponedDate && (
                          <div className="text-[11px] text-amber-700 font-medium mt-0.5">
                            Postponed: {formatDateTime(item.postponedDate, item.postponedTime)}
                          </div>
                        )}
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-1 text-xs font-medium text-slate-700">
                          {item.mode === "Online" ? (
                            <Video className="w-3.5 h-3.5 text-blue-600" />
                          ) : (
                            <MapPin className="w-3.5 h-3.5 text-rose-600" />
                          )}
                          <span>{item.mode}</span>
                        </div>
                        {item.location && (
                          <div className="text-xs text-slate-500 truncate max-w-[180px]">
                            {item.location}
                          </div>
                        )}
                      </td>
                      <td className="px-4 py-3">
                        <button
                          type="button"
                          onClick={() => openStatusModal(item)}
                          title="Click to update status"
                          className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-medium border cursor-pointer hover:opacity-85 transition ${
                            STATUS_BADGE[item.status] || "bg-slate-100 text-slate-700"
                          }`}
                        >
                          {item.status}
                        </button>
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex items-center justify-end gap-1.5">
                          <button
                            onClick={() => setViewItem(item)}
                            title="View"
                            className="p-1.5 rounded-lg text-slate-600 hover:bg-slate-100"
                          >
                            <Eye className="w-4 h-4" />
                          </button>
                          <button
                            onClick={() => openEditModal(item)}
                            title="Edit"
                            className="p-1.5 rounded-lg text-blue-600 hover:bg-blue-50"
                          >
                            <Edit2 className="w-4 h-4" />
                          </button>
                          <button
                            onClick={() => handleDelete(item._id)}
                            title="Delete"
                            className="p-1.5 rounded-lg text-rose-600 hover:bg-rose-50"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>

          {filteredSchedules.length > 0 && (
            <div className="px-4 py-3 border-t border-slate-200 bg-slate-50 flex items-center justify-between text-sm">
              <span className="text-slate-600">
                Page <span className="font-semibold text-slate-900">{currentPage}</span> of{" "}
                <span className="font-semibold text-slate-900">{totalPages}</span> (
                {filteredSchedules.length} total)
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={currentPage === 1}
                  onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                  className="px-3 py-1.5 rounded-lg border border-slate-300 bg-white text-slate-700 font-medium hover:bg-slate-100 disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  Previous
                </button>
                <button
                  type="button"
                  disabled={currentPage === totalPages}
                  onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                  className="px-3 py-1.5 rounded-lg border border-slate-300 bg-white text-slate-700 font-medium hover:bg-slate-100 disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  Next
                </button>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Add / Edit Modal */}
      {showFormModal && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-white rounded-2xl w-full max-w-2xl shadow-xl overflow-hidden my-8">
            <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
              <h2 className="text-lg font-bold text-slate-900">
                {editingId ? "Edit Schedule" : "Add Schedule"}
              </h2>
              <button
                onClick={() => setShowFormModal(false)}
                className="p-1 rounded-lg text-slate-500 hover:bg-slate-100"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSave} className="p-6 space-y-4 max-h-[80vh] overflow-y-auto">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Client *
                  </label>
                  <input
                    type="text"
                    required
                    value={formData.client}
                    onChange={(e) => setFormData({ ...formData, client: e.target.value })}
                    placeholder="Client name"
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Project
                  </label>
                  <input
                    type="text"
                    value={formData.project}
                    onChange={(e) => setFormData({ ...formData, project: e.target.value })}
                    placeholder="Project name"
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Date *
                  </label>
                  <input
                    type="date"
                    required
                    value={formData.date}
                    onChange={(e) => setFormData({ ...formData, date: e.target.value })}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Time (Optional)
                  </label>
                  <input
                    type="time"
                    value={formData.time}
                    onChange={(e) => setFormData({ ...formData, time: e.target.value })}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Online / Offline
                  </label>
                  <select
                    value={formData.mode}
                    onChange={(e) => setFormData({ ...formData, mode: e.target.value })}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-blue-500"
                  >
                    <option value="Online">Online</option>
                    <option value="Offline">Offline</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    {formData.mode === "Online"
                      ? "Location if Online (Meeting Link / Platform)"
                      : "Location (Address / Venue)"}
                  </label>
                  <input
                    type="text"
                    value={formData.location}
                    onChange={(e) => setFormData({ ...formData, location: e.target.value })}
                    placeholder={
                      formData.mode === "Online"
                        ? "e.g., Google Meet / Zoom link"
                        : "e.g., Client Office, Bengaluru"
                    }
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Status
                  </label>
                  <select
                    value={formData.status}
                    onChange={(e) => setFormData({ ...formData, status: e.target.value })}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-blue-500"
                  >
                    {STATUS_OPTIONS.map((st) => (
                      <option key={st} value={st}>
                        {st}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Additional Participants
                  </label>
                  <input
                    type="text"
                    value={formData.additionalParticipants}
                    onChange={(e) =>
                      setFormData({ ...formData, additionalParticipants: e.target.value })
                    }
                    placeholder="e.g., John, Priya, Rahul"
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Title / Agenda *
                </label>
                <input
                  type="text"
                  required
                  value={formData.title}
                  onChange={(e) => setFormData({ ...formData, title: e.target.value })}
                  placeholder="Meeting title or agenda"
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Highlights
                </label>
                <textarea
                  rows="2"
                  value={formData.highlights}
                  onChange={(e) => setFormData({ ...formData, highlights: e.target.value })}
                  placeholder="Key highlights or talking points..."
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Description
                </label>
                <textarea
                  rows="3"
                  value={formData.description}
                  onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                  placeholder="Detailed description..."
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>

              {formData.status === "Completed" && (
                <div>
                  <label className="block text-xs font-semibold text-emerald-700 mb-1">
                    Minutes of Meeting
                  </label>
                  <textarea
                    rows="3"
                    value={formData.minutesOfMeeting}
                    onChange={(e) =>
                      setFormData({ ...formData, minutesOfMeeting: e.target.value })
                    }
                    placeholder="Enter Minutes of Meeting..."
                    className="w-full px-3 py-2 text-sm border border-emerald-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-500"
                  />
                </div>
              )}

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Attachments
                </label>
                <input
                  type="file"
                  multiple
                  onChange={handleFileChange}
                  className="block w-full text-sm text-slate-600 file:mr-3 file:py-1.5 file:px-3 file:rounded-lg file:border-0 file:text-xs file:font-semibold file:bg-blue-50 file:text-blue-700 hover:file:bg-blue-100"
                />
                {formData.attachments.length > 0 && (
                  <div className="mt-2 space-y-1.5">
                    {formData.attachments.map((att, idx) => (
                      <div
                        key={idx}
                        className="flex items-center justify-between px-3 py-1.5 bg-slate-50 border border-slate-200 rounded-lg text-xs"
                      >
                        <span className="truncate text-slate-700">{att.name}</span>
                        <button
                          type="button"
                          onClick={() => removeAttachment(idx)}
                          className="text-rose-600 hover:text-rose-700 ml-2"
                        >
                          Remove
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="flex justify-end gap-2 pt-3 border-t border-slate-200">
                <button
                  type="button"
                  onClick={() => setShowFormModal(false)}
                  className="px-4 py-2 rounded-lg border border-slate-300 text-slate-700 text-sm font-medium hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-5 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-sm font-medium disabled:opacity-50"
                >
                  {saving ? "Saving..." : "Submit"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* View Modal */}
      {viewItem && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-white rounded-2xl w-full max-w-2xl shadow-xl overflow-hidden my-8">
            <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
              <div>
                <h2 className="text-lg font-bold text-slate-900">{viewItem.title}</h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  {viewItem.client} {viewItem.project ? `• ${viewItem.project}` : ""}
                </p>
              </div>
              <button
                onClick={() => setViewItem(null)}
                className="p-1 rounded-lg text-slate-500 hover:bg-slate-100"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-6 space-y-4 max-h-[75vh] overflow-y-auto text-sm">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 bg-slate-50 p-4 rounded-xl border border-slate-200">
                <div>
                  <span className="text-[11px] font-semibold text-slate-500 uppercase tracking-wide block">
                    Client
                  </span>
                  <span className="text-slate-900 font-semibold mt-0.5 block">
                    {viewItem.client || "—"}
                  </span>
                </div>
                <div>
                  <span className="text-[11px] font-semibold text-slate-500 uppercase tracking-wide block">
                    Status
                  </span>
                  <span
                    className={`inline-flex mt-1 px-2.5 py-0.5 rounded-full text-xs font-medium border ${
                      STATUS_BADGE[viewItem.status] || "bg-slate-100 text-slate-700"
                    }`}
                  >
                    {viewItem.status}
                  </span>
                </div>
                <div>
                  <span className="text-[11px] font-semibold text-slate-500 uppercase tracking-wide block">
                    Project
                  </span>
                  <span className="text-slate-900 font-medium mt-0.5 block">
                    {viewItem.project || "—"}
                  </span>
                </div>
                <div>
                  <span className="text-[11px] font-semibold text-slate-500 uppercase tracking-wide block">
                    Date & Time
                  </span>
                  <span className="text-slate-900 font-medium mt-0.5 block">
                    {formatDateTime(viewItem.dateTime, viewItem.time)}
                  </span>
                </div>
                {viewItem.status === "Postponed" && viewItem.postponedDate && (
                  <div>
                    <span className="text-[11px] font-semibold text-amber-600 uppercase tracking-wide block">
                      Postponed To
                    </span>
                    <span className="text-amber-800 font-semibold mt-0.5 block">
                      {formatDateTime(viewItem.postponedDate, viewItem.postponedTime)}
                    </span>
                  </div>
                )}
                <div>
                  <span className="text-[11px] font-semibold text-slate-500 uppercase tracking-wide block">
                    Online / Offline
                  </span>
                  <span className="text-slate-900 font-medium mt-0.5 block">
                    {viewItem.mode || "—"}
                  </span>
                </div>
                <div>
                  <span className="text-[11px] font-semibold text-slate-500 uppercase tracking-wide block">
                    {viewItem.mode === "Online" ? "Location if Online" : "Location"}
                  </span>
                  <span className="text-slate-900 break-all mt-0.5 block">
                    {viewItem.location || "—"}
                  </span>
                </div>
              </div>

              <div className="bg-slate-50 p-4 rounded-xl border border-slate-200 space-y-3">
                <div>
                  <span className="text-[11px] font-semibold text-slate-500 uppercase tracking-wide block">
                    Additional Participants
                  </span>
                  <p className="text-slate-800 mt-0.5">
                    {viewItem.additionalParticipants || "—"}
                  </p>
                </div>

                <div>
                  <span className="text-[11px] font-semibold text-slate-500 uppercase tracking-wide block">
                    Title / Agenda
                  </span>
                  <p className="text-slate-900 font-semibold mt-0.5">
                    {viewItem.title || "—"}
                  </p>
                </div>

                <div>
                  <span className="text-[11px] font-semibold text-slate-500 uppercase tracking-wide block">
                    Highlights
                  </span>
                  <p className="text-slate-800 mt-0.5 whitespace-pre-wrap">
                    {viewItem.highlights || "—"}
                  </p>
                </div>

                <div>
                  <span className="text-[11px] font-semibold text-slate-500 uppercase tracking-wide block">
                    Description
                  </span>
                  <p className="text-slate-800 mt-0.5 whitespace-pre-wrap">
                    {viewItem.description || "—"}
                  </p>
                </div>
              </div>

              {viewItem.status === "Completed" && (
                <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200">
                  <span className="text-xs font-semibold text-emerald-800 flex items-center gap-1.5">
                    <FileText className="w-4 h-4" />
                    Minutes of Meeting
                  </span>
                  <p className="text-slate-800 mt-1 whitespace-pre-wrap">
                    {viewItem.minutesOfMeeting || "No Minutes of Meeting recorded."}
                  </p>
                </div>
              )}

              {viewItem.attachments?.length > 0 && (
                <div>
                  <span className="text-xs font-semibold text-slate-500 uppercase tracking-wide block mb-2">
                    Attachments ({viewItem.attachments.length})
                  </span>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    {viewItem.attachments.map((att, idx) => {
                      const isImage =
                        att.type?.startsWith("image/") || att.data?.startsWith("data:image/");
                      return (
                        <button
                          type="button"
                          key={idx}
                          onClick={() => setPreviewAttachment(att)}
                          className="flex items-center gap-3 p-2.5 rounded-xl border border-slate-200 bg-slate-50 hover:bg-blue-50 hover:border-blue-300 transition text-left group"
                        >
                          {isImage ? (
                            <img
                              src={att.data}
                              alt={att.name}
                              className="w-11 h-11 rounded-lg object-cover border border-slate-200 shrink-0"
                            />
                          ) : (
                            <div className="w-11 h-11 rounded-lg bg-blue-100 text-blue-600 flex items-center justify-center shrink-0">
                              <FileText className="w-5 h-5" />
                            </div>
                          )}
                          <div className="min-w-0 flex-1">
                            <div className="text-xs font-semibold text-slate-800 truncate group-hover:text-blue-700">
                              {att.name}
                            </div>
                            <div className="text-[11px] text-blue-600 flex items-center gap-1 mt-0.5">
                              <Eye className="w-3.5 h-3.5" />
                              Click to view
                            </div>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Attachment Preview Modal */}
      {previewAttachment && (
        <div
          className="fixed inset-0 z-[60] bg-black/75 flex items-center justify-center p-4"
          onClick={() => setPreviewAttachment(null)}
        >
          <div
            className="bg-white rounded-2xl max-w-4xl w-full max-h-[90vh] flex flex-col overflow-hidden shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between">
              <h3 className="text-sm font-bold text-slate-900 truncate pr-4">
                {previewAttachment.name}
              </h3>
              <button
                type="button"
                onClick={() => setPreviewAttachment(null)}
                className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-4 bg-slate-100 flex-1 overflow-auto flex items-center justify-center">
              {previewAttachment.type?.startsWith("image/") ||
              previewAttachment.data?.startsWith("data:image/") ? (
                <img
                  src={previewAttachment.data}
                  alt={previewAttachment.name}
                  className="max-w-full max-h-[75vh] rounded-lg object-contain shadow"
                />
              ) : (
                <iframe
                  src={previewAttachment.data}
                  title={previewAttachment.name}
                  className="w-full h-[75vh] rounded-lg bg-white border border-slate-200"
                />
              )}
            </div>
          </div>
        </div>
      )}

      {/* Update Status Modal */}
      {statusModalItem && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl w-full max-w-md shadow-xl overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
              <h2 className="text-lg font-bold text-slate-900">Update Status</h2>
              <button
                onClick={() => setStatusModalItem(null)}
                className="p-1 rounded-lg text-slate-500 hover:bg-slate-100"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleStatusSubmit} className="p-6 space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Schedule
                </label>
                <div className="text-sm font-medium text-slate-900">{statusModalItem.title}</div>
                <div className="text-xs text-slate-500">{statusModalItem.client}</div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Select Status
                </label>
                <div className="grid grid-cols-3 gap-2">
                  {["Completed", "Postponed", "Cancelled"].map((st) => (
                    <button
                      type="button"
                      key={st}
                      onClick={() => setNewStatus(st)}
                      className={`py-2 px-3 rounded-lg text-xs font-semibold border transition flex items-center justify-center gap-1 ${
                        newStatus === st
                          ? "bg-blue-600 text-white border-blue-600"
                          : "bg-white text-slate-700 border-slate-200 hover:bg-slate-50"
                      }`}
                    >
                      {st === "Completed" && <CheckCircle2 className="w-3.5 h-3.5" />}
                      {st === "Postponed" && <Clock className="w-3.5 h-3.5" />}
                      {st === "Cancelled" && <XCircle className="w-3.5 h-3.5" />}
                      {st}
                    </button>
                  ))}
                </div>
              </div>

              {newStatus === "Postponed" && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-amber-700 mb-1">
                      Postponed Date *
                    </label>
                    <input
                      type="date"
                      required
                      value={postponedDate}
                      onChange={(e) => setPostponedDate(e.target.value)}
                      className="w-full px-3 py-2 text-sm border border-amber-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-amber-500"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-amber-700 mb-1">
                      Postponed Time (Optional)
                    </label>
                    <input
                      type="time"
                      value={postponedTime}
                      onChange={(e) => setPostponedTime(e.target.value)}
                      className="w-full px-3 py-2 text-sm border border-amber-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-amber-500"
                    />
                  </div>
                </div>
              )}

              {newStatus === "Completed" && (
                <div>
                  <label className="block text-xs font-semibold text-emerald-700 mb-1">
                    Minutes of Meeting
                  </label>
                  <textarea
                    rows="4"
                    value={momText}
                    onChange={(e) => setMomText(e.target.value)}
                    placeholder="Write Minutes of Meeting..."
                    className="w-full px-3 py-2 text-sm border border-emerald-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-500"
                  />
                </div>
              )}

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setStatusModalItem(null)}
                  className="px-4 py-2 rounded-lg border border-slate-300 text-slate-700 text-sm font-medium hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={updatingStatus}
                  className="px-5 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-sm font-medium disabled:opacity-50"
                >
                  {updatingStatus ? "Submitting..." : "Submit"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default Schedules;
