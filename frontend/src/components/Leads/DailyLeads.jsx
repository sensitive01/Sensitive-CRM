import React, { useState, useEffect, useCallback, useRef } from "react";
import axios from "axios";
import * as XLSX from "xlsx";
import {
  RefreshCw,
  Phone,
  Upload,
  Download,
  Globe,
  Building2,
  FileSpreadsheet,
  Search,
  UserPlus,
  Trash2,
  Loader2,
  X,
  ChevronDown,
  Check,
  ExternalLink,
} from "lucide-react";

const BASE_URL = import.meta.env.VITE_BASE_URL;

const SOURCE_BADGES = {
  DOMAIN: "bg-blue-100 text-blue-800 border border-blue-200",
  MCA: "bg-purple-100 text-purple-800 border border-purple-200",
  GST: "bg-emerald-100 text-emerald-800 border border-emerald-200",
};

const MCA_STATES = [
  { value: "ALL", label: "MCA: All States" },
  { value: "andhra pradesh", label: "MCA: Andhra Pradesh" },
  { value: "assam", label: "MCA: Assam" },
  { value: "bihar", label: "MCA: Bihar" },
  { value: "chandigarh", label: "MCA: Chandigarh" },
  { value: "chhattisgarh", label: "MCA: Chhattisgarh" },
  { value: "delhi", label: "MCA: Delhi" },
  { value: "goa", label: "MCA: Goa" },
  { value: "gujarat", label: "MCA: Gujarat" },
  { value: "haryana", label: "MCA: Haryana" },
  { value: "himachal pradesh", label: "MCA: Himachal Pradesh" },
  { value: "jammu & kashmir", label: "MCA: Jammu & Kashmir" },
  { value: "jharkhand", label: "MCA: Jharkhand" },
  { value: "karnataka", label: "MCA: Karnataka" },
  { value: "kerala", label: "MCA: Kerala" },
  { value: "madhya pradesh", label: "MCA: Madhya Pradesh" },
  { value: "maharashtra", label: "MCA: Maharashtra" },
  { value: "manipur", label: "MCA: Manipur" },
  { value: "orissa", label: "MCA: Odisha" },
  { value: "puducherry", label: "MCA: Puducherry" },
  { value: "punjab", label: "MCA: Punjab" },
  { value: "rajasthan", label: "MCA: Rajasthan" },
  { value: "tamil nadu", label: "MCA: Tamil Nadu" },
  { value: "telangana", label: "MCA: Telangana" },
  { value: "uttar pradesh", label: "MCA: Uttar Pradesh" },
  { value: "uttarakhand", label: "MCA: Uttarakhand" },
  { value: "west bengal", label: "MCA: West Bengal" },
];

const DailyLeads = ({ initialLeadView = "daily" }) => {
  const [leadView, setLeadView] = useState(
    initialLeadView === "converted" ? "converted" : "daily"
  );
  const isConvertedTab = leadView === "converted";
  const [items, setItems] = useState([]);
  const [summary, setSummary] = useState({
    total: 0,
    domainCount: 0,
    mcaCount: 0,
    gstCount: 0,
    withPhoneCount: 0,
    activeCount: 0,
    convertedCount: 0,
    todayCount: 0,
  });
  const [loading, setLoading] = useState(true);
  const [fetching, setFetching] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [syncing, setSyncing] = useState(false);
  const [syncSource, setSyncSource] = useState("ALL");
  const [syncLimit, setSyncLimit] = useState(20);
  const [tldFilter, setTldFilter] = useState(".in");
  const [mcaState, setMcaState] = useState("ALL");
  const [mcaStateLoaded, setMcaStateLoaded] = useState(false);
  const [showStateMenu, setShowStateMenu] = useState(false);
  const [stateSearch, setStateSearch] = useState("");
  const stateMenuRef = useRef(null);
  const [bannerMessage, setBannerMessage] = useState(null);

  // Filters
  const [activeTab, setActiveTab] = useState("ALL");
  const [search, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [hasPhoneOnly, setHasPhoneOnly] = useState(false);
  const [todayOnly, setTodayOnly] = useState(false);
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [dateField, setDateField] = useState("fetchedDate");
  const [crmStatusFilter, setCrmStatusFilter] = useState("ALL");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [totalPages, setTotalPages] = useState(1);
  const [totalFiltered, setTotalFiltered] = useState(0);

  // Modals / Panels
  const [showImport, setShowImport] = useState(false);
  const [importSource, setImportSource] = useState("DOMAIN");
  const [importText, setImportText] = useState("");
  const [importing, setImporting] = useState(false);
  const [busyRowId, setBusyRowId] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);
  const [selectedIds, setSelectedIds] = useState([]);
  const [showBulkDeleteModal, setShowBulkDeleteModal] = useState(false);
  const [selectedLead, setSelectedLead] = useState(null);

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(search);
    }, 300);
    return () => clearTimeout(timer);
  }, [search]);

  useEffect(() => {
    const handleClickOutside = (e) => {
      if (stateMenuRef.current && !stateMenuRef.current.contains(e.target)) {
        setShowStateMenu(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const fetchAbortRef = useRef(null);

  const fetchFeeds = useCallback(async () => {
    if (fetchAbortRef.current) {
      fetchAbortRef.current.abort();
    }
    const controller = new AbortController();
    fetchAbortRef.current = controller;

    try {
      setFetching(true);
      const res = await axios.get(`${BASE_URL}/api/daily-feeds`, {
        params: {
          source: activeTab,
          search: debouncedSearch,
          hasPhone: hasPhoneOnly,
          todayOnly,
          startDate: todayOnly ? "" : startDate,
          endDate: todayOnly ? "" : endDate,
          dateField,
          crmStatus: isConvertedTab ? "Converted" : crmStatusFilter,
          convertedOnly: isConvertedTab ? "true" : "false",
          excludeConverted: !isConvertedTab ? "true" : "false",
          page,
          limit: pageSize,
        },
        signal: controller.signal,
      });
      setItems(res.data.items || []);
      setSummary(res.data.summary || {});
      if (!mcaStateLoaded && res.data.settings?.mcaState) {
        setMcaState(res.data.settings.mcaState);
        setMcaStateLoaded(true);
      }
      setTotalPages(res.data.totalPages || 1);
      setTotalFiltered(res.data.totalFiltered || 0);
      setSelectedIds([]);
    } catch (err) {
      if (err.name === "CanceledError" || err.code === "ERR_CANCELED") return;
      console.error("Failed to fetch daily feeds:", err);
      setBannerMessage({
        type: "error",
        text: "Failed to load daily leads. Check that the backend server is running.",
      });
    } finally {
      if (!controller.signal.aborted) {
        setLoading(false);
        setFetching(false);
      }
    }
  }, [activeTab, debouncedSearch, hasPhoneOnly, todayOnly, startDate, endDate, dateField, crmStatusFilter, isConvertedTab, page, pageSize, mcaStateLoaded]);

  const switchLeadView = (nextView) => {
    if (nextView === leadView) return;
    setLeadView(nextView);
    setActiveTab("ALL");
    setCrmStatusFilter("ALL");
    setHasPhoneOnly(false);
    setTodayOnly(false);
    setStartDate("");
    setEndDate("");
    setDateField("fetchedDate");
    setSearch("");
    setDebouncedSearch("");
    setSelectedIds([]);
    setPage(1);
  };

  useEffect(() => {
    fetchFeeds();
    return () => {
      if (fetchAbortRef.current) {
        fetchAbortRef.current.abort();
      }
    };
  }, [fetchFeeds]);

  const handleMcaStateChange = async (newState) => {
    setMcaState(newState);
    setMcaStateLoaded(true);
    try {
      await axios.put(`${BASE_URL}/api/daily-feeds/settings`, { mcaState: newState });
    } catch (err) {
      console.error("Failed to save MCA state:", err);
    }
  };

  const handleSyncNow = async () => {
    try {
      setSyncing(true);
      setBannerMessage(null);
      const res = await axios.post(`${BASE_URL}/api/daily-feeds/sync`, {
        source: syncSource,
        limit: syncLimit,
        tld: tldFilter,
        mcaState,
        enrichPhones: true,
      });

      const results = res.data?.report?.results || {};
      const parts = [];
      if (results.domain) {
        parts.push(
          results.domain.status === "ok"
            ? `Domains: +${results.domain.inserted} new (${results.domain.phonesFound} with phone)`
            : `Domains: ${results.domain.message}`
        );
      }
      if (results.mca) {
        const stateTag = results.mca.state ? ` (${results.mca.state})` : "";
        parts.push(
          results.mca.status === "ok"
            ? `MCA${stateTag}: +${results.mca.inserted} new`
            : `MCA: ${results.mca.message}`
        );
      }
      if (results.gst) {
        parts.push(
          results.gst.status === "ok"
            ? `GST: +${results.gst.inserted} new`
            : `GST: ${results.gst.message}`
        );
      }

      setBannerMessage({
        type: "success",
        text: parts.join(" | ") || "Sync finished.",
      });
      setPage(1);
      await fetchFeeds();
    } catch (err) {
      setBannerMessage({
        type: "error",
        text: err.response?.data?.message || "Sync failed.",
      });
    } finally {
      setSyncing(false);
    }
  };

  const handleImportSubmit = async (e) => {
    e.preventDefault();
    if (!importText.trim()) return;
    try {
      setImporting(true);
      const res = await axios.post(`${BASE_URL}/api/daily-feeds/import`, {
        source: importSource,
        csvText: importText,
        enrichRDAP: true,
        enrichPhones: true,
      });
      const r = res.data.result || {};
      setBannerMessage({
        type: "success",
        text: `Imported ${r.inserted || 0} ${importSource} records (${r.skipped || 0} duplicates skipped).`,
      });
      setShowImport(false);
      setImportText("");
      await fetchFeeds();
    } catch (err) {
      setBannerMessage({
        type: "error",
        text: err.response?.data?.message || "Import failed.",
      });
    } finally {
      setImporting(false);
    }
  };

  const handleFileUpload = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (ev) => {
      setImportText(String(ev.target?.result || ""));
    };
    reader.readAsText(file);
  };

  const handleEnrichPhone = async (id) => {
    try {
      setBusyRowId(id);
      const res = await axios.post(`${BASE_URL}/api/daily-feeds/enrich-phone/${id}`);
      const updated = res.data.data;
      setItems((prev) => prev.map((row) => (row._id === id ? updated : row)));
      setSelectedLead((prev) => (prev && prev._id === id ? updated : prev));
      if (!updated.phone) {
        setBannerMessage({
          type: "info",
          text: "No public phone found on website or Google Places for this record yet.",
        });
      }
    } catch (err) {
      setBannerMessage({ type: "error", text: "Phone lookup failed." });
    } finally {
      setBusyRowId(null);
    }
  };

  const getActorPayload = () => ({
    convertedById: localStorage.getItem("empId") || "",
    convertedByName: localStorage.getItem("name") || "",
    convertedByEmpId: localStorage.getItem("stid") || "",
    convertedByRole: localStorage.getItem("role") || "",
  });

  const handleConvertToEnquiry = async (id) => {
    try {
      setBusyRowId(id);
      const res = await axios.post(
        `${BASE_URL}/api/daily-feeds/convert/${id}`,
        getActorPayload()
      );
      const updated = res.data.data;
      setItems((prev) => prev.map((row) => (row._id === id ? updated : row)));
      setSelectedLead((prev) => (prev && prev._id === id ? updated : prev));
      setBannerMessage({
        type: "success",
        text: "Moved to Converted Leads and added to CRM Enquiries!",
      });
      fetchFeeds();
    } catch (err) {
      setBannerMessage({
        type: "error",
        text: err.response?.data?.message || "Failed to convert lead.",
      });
    } finally {
      setBusyRowId(null);
    }
  };

  const handleStatusChange = async (id, crmStatus) => {
    try {
      const res = await axios.patch(`${BASE_URL}/api/daily-feeds/${id}/status`, {
        crmStatus,
        ...(crmStatus === "Converted" ? getActorPayload() : {}),
      });
      const updated = res.data?.data;
      setItems((prev) =>
        prev.map((row) => (row._id === id ? updated || { ...row, crmStatus } : row))
      );
      if ((!isConvertedTab && crmStatus === "Converted") || (isConvertedTab && crmStatus !== "Converted")) {
        fetchFeeds();
      }
    } catch (err) {
      console.error("Failed to update status:", err);
    }
  };

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    try {
      setDeleting(true);
      await axios.delete(`${BASE_URL}/api/daily-feeds/${deleteTarget._id}`);
      setDeleteTarget(null);
      setBannerMessage({
        type: "success",
        text: "Lead record deleted successfully.",
      });
      await fetchFeeds();
    } catch (err) {
      console.error("Failed to delete record:", err);
      setBannerMessage({
        type: "error",
        text: "Failed to delete lead record.",
      });
    } finally {
      setDeleting(false);
    }
  };

  const isAllPageSelected =
    items.length > 0 && items.every((row) => selectedIds.includes(row._id));

  const toggleSelectAll = () => {
    if (isAllPageSelected) {
      setSelectedIds([]);
    } else {
      setSelectedIds(items.map((row) => row._id));
    }
  };

  const toggleSelectRow = (id) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const confirmBulkDelete = async () => {
    if (selectedIds.length === 0) return;
    try {
      setDeleting(true);
      const res = await axios.post(`${BASE_URL}/api/daily-feeds/bulk-delete`, {
        ids: selectedIds,
      });
      setShowBulkDeleteModal(false);
      setSelectedIds([]);
      setBannerMessage({
        type: "success",
        text: res.data?.message || "Selected lead records deleted successfully.",
      });
      await fetchFeeds();
    } catch (err) {
      console.error("Failed to bulk delete records:", err);
      setBannerMessage({
        type: "error",
        text: "Failed to delete selected lead records.",
      });
    } finally {
      setDeleting(false);
    }
  };

  const exportToExcel = async () => {
    try {
      setExporting(true);
      const res = await axios.get(`${BASE_URL}/api/daily-feeds`, {
        params: {
          source: activeTab,
          search: debouncedSearch,
          hasPhone: hasPhoneOnly,
          todayOnly,
          startDate: todayOnly ? "" : startDate,
          endDate: todayOnly ? "" : endDate,
          dateField,
          crmStatus: isConvertedTab ? "Converted" : crmStatusFilter,
          convertedOnly: isConvertedTab ? "true" : "false",
          excludeConverted: !isConvertedTab ? "true" : "false",
          exportAll: true,
        },
      });
      const allMatching = res.data?.items || items;
      const exportRows = allMatching.map((row, index) => ({
        "S.No": index + 1,
        Source: row.source,
        "Domain / CIN / GSTIN": row.domain || row.cin || row.gstin || "",
        "Company Name": row.companyName,
        "Contact Name": row.contactName,
        Phone: row.phone,
        "Phone Source": row.phoneSource,
        Email: row.email,
        Website: row.website,
        Registrar: row.registrar,
        State: row.state,
        "Registration Date": row.registrationDate,
        "Expiry Date": row.expiryDate,
        "CRM Status": row.crmStatus,
        "Converted By": row.convertedByName || "",
        "Converted Role": row.convertedByRole || "",
        "Converted Emp ID": row.convertedByEmpId || "",
        "Converted Date": row.convertedAt
          ? new Date(row.convertedAt).toLocaleString()
          : "",
        "Fetched Date": row.fetchedDate,
        Provider: row.feedProvider,
      }));

      const ws = XLSX.utils.json_to_sheet(exportRows);
      const wb = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(
        wb,
        ws,
        isConvertedTab ? "Converted Leads" : "Daily Leads"
      );
      XLSX.writeFile(
        wb,
        `${isConvertedTab ? "Converted_Leads" : "Daily_Leads"}_${activeTab}_${new Date()
          .toISOString()
          .slice(0, 10)}.xlsx`
      );
    } catch (err) {
      console.error("Failed to export daily leads:", err);
      setBannerMessage({
        type: "error",
        text: "Failed to export daily leads.",
      });
    } finally {
      setExporting(false);
    }
  };

  return (
    <div className="mx-auto max-w-7xl px-4 pb-12 pt-24">
      {/* Page Title & View Tabs */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-6">
        <div>
          <h1 className="text-3xl font-bold text-slate-800">
            {isConvertedTab
              ? "Converted Leads (Domain · MCA · GST)"
              : "Leads (Domain · MCA · GST)"}
          </h1>
          <p className="text-sm text-slate-500 mt-1">
            {isConvertedTab
              ? "Leads converted into CRM Enquiries"
              : "Automated daily feed sync (06:00 AM daily) with RDAP & Phone enrichment"}
          </p>
        </div>

        <div className="inline-flex rounded-lg border border-slate-200 bg-slate-100 p-1 self-start sm:self-auto shrink-0">
          <button
            type="button"
            onClick={() => switchLeadView("daily")}
            className={`px-4 py-2 rounded-md text-sm font-medium transition ${
              !isConvertedTab
                ? "bg-white text-blue-700 shadow-sm"
                : "text-slate-600 hover:text-slate-800"
            }`}
          >
            Daily Leads ({summary.activeCount ?? (!isConvertedTab ? summary.total || 0 : 0)})
          </button>
          <button
            type="button"
            onClick={() => switchLeadView("converted")}
            className={`px-4 py-2 rounded-md text-sm font-medium transition ${
              isConvertedTab
                ? "bg-white text-emerald-700 shadow-sm"
                : "text-slate-600 hover:text-slate-800"
            }`}
          >
            Converted Leads ({summary.convertedCount || 0})
          </button>
        </div>
      </div>

      {/* Notification Banner */}
      {bannerMessage && (
        <div
          className={`mb-5 px-4 py-3 rounded-lg border flex items-center justify-between text-sm ${
            bannerMessage.type === "error"
              ? "bg-red-50 border-red-200 text-red-800"
              : bannerMessage.type === "info"
              ? "bg-amber-50 border-amber-200 text-amber-800"
              : "bg-emerald-50 border-emerald-200 text-emerald-800"
          }`}
        >
          <span>{bannerMessage.text}</span>
          <button onClick={() => setBannerMessage(null)}>
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {/* Summary Cards (Click to Filter) */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-6">
        <button
          type="button"
          onClick={() => {
            setActiveTab((prev) => (prev === "DOMAIN" ? "ALL" : "DOMAIN"));
            setPage(1);
          }}
          className={`text-left bg-white rounded-lg shadow-sm border p-4 flex items-center justify-between transition cursor-pointer hover:shadow-md ${
            activeTab === "DOMAIN" ? "ring-2 ring-blue-500 border-blue-500 bg-blue-50/30" : ""
          }`}
        >
          <div>
            <p className="text-xs uppercase text-slate-500 font-medium">
              Domain Leads {activeTab === "DOMAIN" && <span className="text-blue-600">(Active)</span>}
            </p>
            <p className="text-2xl font-bold text-slate-800 mt-1">
              {summary.domainCount || 0}
            </p>
          </div>
          <div className="h-11 w-11 rounded-full bg-blue-100 text-blue-600 flex items-center justify-center">
            <Globe className="h-5 w-5" />
          </div>
        </button>

        <button
          type="button"
          onClick={() => {
            setActiveTab((prev) => (prev === "MCA" ? "ALL" : "MCA"));
            setPage(1);
          }}
          className={`text-left bg-white rounded-lg shadow-sm border p-4 flex items-center justify-between transition cursor-pointer hover:shadow-md ${
            activeTab === "MCA" ? "ring-2 ring-purple-500 border-purple-500 bg-purple-50/30" : ""
          }`}
        >
          <div>
            <p className="text-xs uppercase text-slate-500 font-medium">
              MCA Companies {activeTab === "MCA" && <span className="text-purple-600">(Active)</span>}
            </p>
            <p className="text-2xl font-bold text-slate-800 mt-1">
              {summary.mcaCount || 0}
            </p>
          </div>
          <div className="h-11 w-11 rounded-full bg-purple-100 text-purple-600 flex items-center justify-center">
            <Building2 className="h-5 w-5" />
          </div>
        </button>

        <button
          type="button"
          onClick={() => {
            setActiveTab((prev) => (prev === "GST" ? "ALL" : "GST"));
            setPage(1);
          }}
          className={`text-left bg-white rounded-lg shadow-sm border p-4 flex items-center justify-between transition cursor-pointer hover:shadow-md ${
            activeTab === "GST" ? "ring-2 ring-emerald-500 border-emerald-500 bg-emerald-50/30" : ""
          }`}
        >
          <div>
            <p className="text-xs uppercase text-slate-500 font-medium">
              GST Businesses {activeTab === "GST" && <span className="text-emerald-600">(Active)</span>}
            </p>
            <p className="text-2xl font-bold text-slate-800 mt-1">
              {summary.gstCount || 0}
            </p>
          </div>
          <div className="h-11 w-11 rounded-full bg-emerald-100 text-emerald-600 flex items-center justify-center">
            <FileSpreadsheet className="h-5 w-5" />
          </div>
        </button>

        <button
          type="button"
          onClick={() => {
            setHasPhoneOnly((prev) => !prev);
            setPage(1);
          }}
          className={`text-left bg-white rounded-lg shadow-sm border p-4 flex items-center justify-between transition cursor-pointer hover:shadow-md ${
            hasPhoneOnly ? "ring-2 ring-amber-500 border-amber-500 bg-amber-50/30" : ""
          }`}
        >
          <div>
            <p className="text-xs uppercase text-slate-500 font-medium">
              With Phone {hasPhoneOnly && <span className="text-amber-600">(Active)</span>}
            </p>
            <p className="text-2xl font-bold text-slate-800 mt-1">
              {summary.withPhoneCount || 0}
              {!isConvertedTab && (
                <span className="text-xs font-normal text-slate-500 ml-2">
                  ({summary.convertedCount || 0} converted)
                </span>
              )}
            </p>
          </div>
          <div className="h-11 w-11 rounded-full bg-amber-100 text-amber-600 flex items-center justify-center">
            <Phone className="h-5 w-5" />
          </div>
        </button>
      </div>

      {/* Action Buttons Toolbar (Single Line) */}
      <div className="bg-white border rounded-lg p-3 mb-6 shadow-sm flex flex-wrap lg:flex-nowrap items-center justify-between gap-2 whitespace-nowrap">
        {isConvertedTab ? (
          <div className="text-sm font-medium text-slate-600 px-1">
            Total Converted Leads:{" "}
            <span className="font-bold text-slate-800">{summary.total || 0}</span>
          </div>
        ) : (
        <div className="flex flex-wrap lg:flex-nowrap items-center gap-2">
          <select
            value={syncSource}
            onChange={(e) => setSyncSource(e.target.value)}
            className="border border-slate-300 rounded-md px-2.5 py-2 text-sm bg-white"
          >
            <option value="ALL">Sync: All Feeds</option>
            <option value="DOMAIN">Domains Only</option>
            <option value="MCA">MCA Only</option>
            <option value="GST">GST Only</option>
          </select>

          {(syncSource === "ALL" || syncSource === "DOMAIN") && (
            <select
              value={tldFilter}
              onChange={(e) => setTldFilter(e.target.value)}
              className="border border-slate-300 rounded-md px-2.5 py-2 text-sm bg-white"
              title="Domain extension filter"
            >
              <option value=".in">.in Domains</option>
              <option value=".com">.com Domains</option>
              <option value="all">All TLDs</option>
            </select>
          )}

          {(syncSource === "ALL" || syncSource === "MCA") && (
            <div className="relative" ref={stateMenuRef}>
              <button
                type="button"
                onClick={() => {
                  setShowStateMenu((v) => !v);
                  setStateSearch("");
                }}
                className="flex items-center justify-between gap-2 border border-slate-300 rounded-md px-2.5 py-2 text-sm bg-white hover:bg-slate-50 min-w-[155px]"
                title="MCA State filter (saved for auto-sync)"
              >
                <span className="truncate">
                  {MCA_STATES.find((s) => s.value === mcaState)?.label || "MCA: All States"}
                </span>
                <ChevronDown
                  className={`h-4 w-4 text-slate-500 transition-transform ${
                    showStateMenu ? "rotate-180" : ""
                  }`}
                />
              </button>

              {showStateMenu && (
                <div className="absolute top-full left-0 mt-1.5 w-60 bg-white border border-slate-200 rounded-lg shadow-xl z-40 overflow-hidden">
                  <div className="p-2 border-b bg-slate-50">
                    <div className="relative">
                      <Search className="h-3.5 w-3.5 text-slate-400 absolute left-2.5 top-2.5" />
                      <input
                        type="text"
                        value={stateSearch}
                        onChange={(e) => setStateSearch(e.target.value)}
                        placeholder="Search state..."
                        autoFocus
                        className="w-full border border-slate-300 rounded-md pl-8 pr-2.5 py-1.5 text-xs bg-white focus:outline-none focus:border-blue-500"
                      />
                    </div>
                  </div>
                  <div className="max-h-56 overflow-y-auto py-1">
                    {MCA_STATES.filter((st) =>
                      st.label.toLowerCase().includes(stateSearch.trim().toLowerCase())
                    ).map((st) => {
                      const isSelected = st.value === mcaState;
                      return (
                        <button
                          key={st.value}
                          type="button"
                          onClick={() => {
                            handleMcaStateChange(st.value);
                            setShowStateMenu(false);
                          }}
                          className={`w-full text-left px-3 py-2 text-sm flex items-center justify-between hover:bg-blue-50 ${
                            isSelected
                              ? "bg-blue-50 text-blue-700 font-medium"
                              : "text-slate-700"
                          }`}
                        >
                          <span>{st.label}</span>
                          {isSelected && <Check className="h-4 w-4 text-blue-600" />}
                        </button>
                      );
                    })}
                    {MCA_STATES.filter((st) =>
                      st.label.toLowerCase().includes(stateSearch.trim().toLowerCase())
                    ).length === 0 && (
                      <p className="text-xs text-slate-400 text-center py-3">
                        No matching state
                      </p>
                    )}
                  </div>
                </div>
              )}
            </div>
          )}

          <select
            value={syncLimit}
            onChange={(e) => setSyncLimit(Number(e.target.value))}
            className="border border-slate-300 rounded-md px-2.5 py-2 text-sm bg-white"
            title="Batch size per sync"
          >
            <option value={10}>10 / run</option>
            <option value={20}>20 / run</option>
            <option value={25}>25 / run</option>
            <option value={50}>50 / run</option>
          </select>

          <button
            onClick={handleSyncNow}
            disabled={syncing}
            className="flex items-center gap-1.5 bg-blue-600 hover:bg-blue-700 text-white px-3.5 py-2 rounded-md text-sm font-medium disabled:opacity-60"
          >
            {syncing ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <RefreshCw className="h-4 w-4" />
            )}
            {syncing ? "Syncing..." : "Sync Now"}
          </button>
        </div>
        )}

        <div className="flex items-center gap-2 shrink-0">
          {!isConvertedTab && (
            <button
              onClick={() => setShowImport(true)}
              className="flex items-center gap-1.5 bg-slate-700 hover:bg-slate-800 text-white px-3.5 py-2 rounded-md text-sm font-medium"
            >
              <Upload className="h-4 w-4" /> Import CSV
            </button>
          )}

          <button
            onClick={exportToExcel}
            disabled={exporting}
            className="flex items-center gap-1.5 bg-green-600 hover:bg-green-700 text-white px-3.5 py-2 rounded-md text-sm font-medium disabled:opacity-60"
          >
            <Download className="h-4 w-4" /> {exporting ? "Exporting..." : "Export"}
          </button>
        </div>
      </div>

      {/* Search & Filters */}
      <div className="bg-white rounded-t-lg border border-b-0 p-4 flex flex-wrap xl:flex-nowrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5 flex-wrap">
          <div className="relative w-56">
            <Search className="h-4 w-4 text-slate-400 absolute left-3 top-2.5" />
            <input
              type="text"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              placeholder="Search domain, company, phone..."
              className="border border-slate-300 rounded-md pl-9 pr-3 py-1.5 text-sm w-full"
            />
          </div>

          {selectedIds.length > 0 && (
            <button
              type="button"
              onClick={() => setShowBulkDeleteModal(true)}
              className="flex items-center gap-1.5 bg-red-600 hover:bg-red-700 text-white px-3 py-1.5 rounded-md text-sm font-medium shadow-sm"
            >
              <Trash2 className="h-4 w-4" />
              Delete Selected ({selectedIds.length})
            </button>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-1.5 border border-slate-200 rounded-md px-2 py-1 bg-slate-50/70">
          <select
            value={dateField}
            onChange={(e) => {
              setDateField(e.target.value);
              setPage(1);
            }}
            className="border border-slate-300 rounded px-2 py-1 text-xs bg-white text-slate-700"
            title="Date field to filter"
          >
            <option value="fetchedDate">Sync Date</option>
            <option value="registrationDate">Reg Date</option>
            {isConvertedTab && <option value="convertedAt">Converted Date</option>}
          </select>
          <span className="text-xs text-slate-500">From</span>
          <input
            type="date"
            value={startDate}
            max={endDate || undefined}
            onChange={(e) => {
              setStartDate(e.target.value);
              setTodayOnly(false);
              setPage(1);
            }}
            className="border border-slate-300 rounded px-2 py-1 text-xs bg-white"
            aria-label="From date"
          />
          <span className="text-xs text-slate-500">To</span>
          <input
            type="date"
            value={endDate}
            min={startDate || undefined}
            onChange={(e) => {
              setEndDate(e.target.value);
              setTodayOnly(false);
              setPage(1);
            }}
            className="border border-slate-300 rounded px-2 py-1 text-xs bg-white"
            aria-label="To date"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <select
            value={activeTab}
            onChange={(e) => {
              setActiveTab(e.target.value);
              setPage(1);
            }}
            className="border border-slate-300 rounded-md px-2.5 py-1.5 text-sm bg-white"
          >
            <option value="ALL">All Sources ({summary.total || 0})</option>
            <option value="DOMAIN">Domain ({summary.domainCount || 0})</option>
            <option value="MCA">MCA ({summary.mcaCount || 0})</option>
            <option value="GST">GST ({summary.gstCount || 0})</option>
          </select>

          {!isConvertedTab && (
            <select
              value={crmStatusFilter}
              onChange={(e) => {
                setCrmStatusFilter(e.target.value);
                setPage(1);
              }}
              className="border border-slate-300 rounded-md px-2.5 py-1.5 text-sm bg-white"
            >
              <option value="ALL">All Status</option>
              <option value="New">New</option>
              <option value="Contacted">Contacted</option>
              <option value="Ignored">Ignored</option>
            </select>
          )}

          <label className="flex items-center gap-1.5 text-sm text-slate-700 cursor-pointer whitespace-nowrap">
            <input
              type="checkbox"
              checked={hasPhoneOnly}
              onChange={(e) => {
                setHasPhoneOnly(e.target.checked);
                setPage(1);
              }}
            />
            Has Phone
          </label>

          <label className="flex items-center gap-1.5 text-sm text-slate-700 cursor-pointer whitespace-nowrap">
            <input
              type="checkbox"
              checked={todayOnly}
              onChange={(e) => {
                const checked = e.target.checked;
                setTodayOnly(checked);
                if (checked) {
                  setStartDate("");
                  setEndDate("");
                }
                setPage(1);
              }}
            />
            Today Only
          </label>

          {(activeTab !== "ALL" ||
            search !== "" ||
            hasPhoneOnly ||
            todayOnly ||
            startDate !== "" ||
            endDate !== "" ||
            crmStatusFilter !== "ALL") && (
            <button
              type="button"
              onClick={() => {
                setActiveTab("ALL");
                setSearch("");
                setDebouncedSearch("");
                setHasPhoneOnly(false);
                setTodayOnly(false);
                setStartDate("");
                setEndDate("");
                setDateField("fetchedDate");
                setCrmStatusFilter("ALL");
                setPage(1);
              }}
              className="text-xs px-2.5 py-1.5 rounded border border-slate-300 text-slate-600 hover:bg-slate-100"
            >
              Clear
            </button>
          )}
        </div>
      </div>

      {/* Data Table */}
      <div className="overflow-x-auto bg-white border rounded-b-lg shadow-sm">
        {loading ? (
          <div className="flex justify-center items-center py-16">
            <Loader2 className="h-8 w-8 animate-spin text-blue-600" />
          </div>
        ) : items.length === 0 ? (
          <div className="text-center py-14 px-4">
            <p className="text-slate-600 font-medium">
              {isConvertedTab
                ? "No converted leads found yet."
                : "No daily feed records found yet."}
            </p>
            <p className="text-sm text-slate-400 mt-1">
              {isConvertedTab
                ? "Click \"To Enquiry\" on any lead in Daily Leads to move it here."
                : <>Click <strong>Sync Now</strong> above to pull today&apos;s fresh .in domains automatically, or use <strong>Import CSV</strong> for MCA/GST files.</>}
            </p>
          </div>
        ) : (
          <table className="w-full text-sm">
            <thead className="bg-[#2563eb] text-white">
              <tr>
                <th className="p-3 text-center w-10">
                  <input
                    type="checkbox"
                    checked={isAllPageSelected}
                    onChange={toggleSelectAll}
                    title="Select all on this page"
                    className="h-4 w-4 accent-white cursor-pointer rounded"
                  />
                </th>
                <th className="p-3 text-left">S.no</th>
                <th className="p-3 text-left">Source</th>
                <th className="p-3 text-left">Domain / CIN / GSTIN</th>
                <th className="p-3 text-left">Company / Org</th>
                <th className="p-3 text-left min-w-[220px]">Phone Number</th>
                <th className="p-3 text-left min-w-[200px]">Email</th>
                <th className="p-3 text-left min-w-[220px]">Registrar / State</th>
                <th className="p-3 text-left">Reg Date</th>
                <th className="p-3 text-left whitespace-nowrap">Sync Date</th>
                {isConvertedTab && (
                  <th className="p-3 text-left whitespace-nowrap">Converted By</th>
                )}
                <th className="p-3 text-left">Status</th>
                <th className="p-3 text-center">Actions</th>
              </tr>
            </thead>
            <tbody>
              {items.map((row, idx) => (
                <tr
                  key={row._id}
                  className={`border-b hover:bg-slate-50 ${
                    selectedIds.includes(row._id) ? "bg-blue-50/70" : ""
                  }`}
                >
                  <td className="p-3 text-center">
                    <input
                      type="checkbox"
                      checked={selectedIds.includes(row._id)}
                      onChange={() => toggleSelectRow(row._id)}
                      className="h-4 w-4 accent-blue-600 cursor-pointer rounded"
                    />
                  </td>
                  <td className="p-3 text-slate-500">{(page - 1) * pageSize + idx + 1}</td>
                  <td className="p-3">
                    <span
                      className={`px-2 py-0.5 rounded-full text-xs font-semibold ${
                        SOURCE_BADGES[row.source] || "bg-slate-100 text-slate-700"
                      }`}
                    >
                      {row.source}
                    </span>
                  </td>
                  <td className="p-3 font-medium text-slate-800">
                    <button
                      type="button"
                      onClick={() => setSelectedLead(row)}
                      className="text-blue-600 hover:underline text-left font-medium cursor-pointer"
                      title="Click to view full details"
                    >
                      {row.domain || row.cin || row.gstin || "—"}
                    </button>
                  </td>
                  <td className="p-3 text-slate-700 max-w-[200px] truncate" title={row.companyName}>
                    <button
                      type="button"
                      onClick={() => setSelectedLead(row)}
                      className="text-left hover:text-blue-600 hover:underline truncate max-w-full cursor-pointer"
                      title="Click to view full details"
                    >
                      {row.companyName || row.tradeName || row.legalName || "—"}
                    </button>
                  </td>
                  <td className="p-3 min-w-[220px]">
                    {row.phone ? (
                      <div>
                        <span className="font-medium text-slate-800 whitespace-normal break-words">{row.phone}</span>
                        {row.phoneSource && (
                          <span className="block text-[11px] text-slate-500">
                            via {row.phoneSource}
                          </span>
                        )}
                      </div>
                    ) : (
                      <button
                        onClick={() => handleEnrichPhone(row._id)}
                        disabled={busyRowId === row._id}
                        className="text-xs px-2.5 py-1 rounded bg-amber-50 text-amber-700 border border-amber-200 hover:bg-amber-100 whitespace-nowrap"
                      >
                        {busyRowId === row._id ? "Searching..." : "Find Phone"}
                      </button>
                    )}
                  </td>
                  <td className="p-3 text-slate-600 min-w-[200px] break-words">
                    {row.email || "—"}
                  </td>
                  <td className="p-3 text-slate-600 min-w-[220px] whitespace-normal">
                    {[
                      row.registrar || row.roc || row.taxpayerType,
                      row.state
                        ?.split(",")
                        .map((s) => s.trim())
                        .filter(Boolean)
                        .join(", "),
                    ]
                      .filter(Boolean)
                      .join(" · ") || "—"}
                  </td>
                  <td className="p-3 text-slate-600 whitespace-nowrap">
                    {row.registrationDate
                      ? String(row.registrationDate).slice(0, 10)
                      : "—"}
                  </td>
                  <td className="p-3 text-slate-600 whitespace-nowrap">
                    <div>
                      <span>
                        {row.fetchedDate ||
                          (row.createdAt ? String(row.createdAt).slice(0, 10) : "—")}
                      </span>
                      {row.createdAt && (
                        <span className="block text-[11px] text-slate-400">
                          {new Date(row.createdAt).toLocaleTimeString([], {
                            hour: "2-digit",
                            minute: "2-digit",
                          })}
                        </span>
                      )}
                    </div>
                  </td>
                  {isConvertedTab && (
                    <td className="p-3 whitespace-nowrap">
                      {row.convertedByName || row.convertedByRole ? (
                        <div>
                          <span className="font-medium text-slate-800 block">
                            {row.convertedByName || "Unknown"}
                          </span>
                          <span className="inline-flex items-center gap-1 mt-0.5 text-[11px] text-slate-600">
                            {row.convertedByRole && (
                              <span
                                className={`px-1.5 py-0.5 rounded font-medium ${
                                  row.convertedByRole.toLowerCase().includes("superadmin") ||
                                  row.convertedByRole.toLowerCase().includes("admin")
                                    ? "bg-purple-100 text-purple-700"
                                    : "bg-blue-100 text-blue-700"
                                }`}
                              >
                                {row.convertedByRole}
                              </span>
                            )}
                            {row.convertedByEmpId && (
                              <span className="text-slate-500">{row.convertedByEmpId}</span>
                            )}
                          </span>
                          {row.convertedAt && (
                            <span className="block text-[11px] text-slate-400 mt-0.5">
                              {new Date(row.convertedAt).toLocaleDateString()}{" "}
                              {new Date(row.convertedAt).toLocaleTimeString([], {
                                hour: "2-digit",
                                minute: "2-digit",
                              })}
                            </span>
                          )}
                        </div>
                      ) : (
                        <span className="text-xs text-slate-400">—</span>
                      )}
                    </td>
                  )}
                  <td className="p-3">
                    <select
                      value={row.crmStatus || "New"}
                      onChange={(e) => handleStatusChange(row._id, e.target.value)}
                      className="border border-slate-300 rounded px-2 py-1 text-xs bg-white"
                    >
                      <option value="New">New</option>
                      <option value="Contacted">Contacted</option>
                      <option value="Converted">Converted</option>
                      <option value="Ignored">Ignored</option>
                    </select>
                  </td>
                  <td className="p-3">
                    <div className="flex items-center justify-center gap-2">
                      <button
                        onClick={() => handleConvertToEnquiry(row._id)}
                        disabled={row.crmStatus === "Converted" || busyRowId === row._id}
                        title="Add to CRM Enquiries"
                        className={`flex items-center gap-1 px-2.5 py-1 rounded text-xs font-medium ${
                          row.crmStatus === "Converted"
                            ? "bg-emerald-100 text-emerald-700 cursor-default"
                            : "bg-blue-600 hover:bg-blue-700 text-white"
                        }`}
                      >
                        <UserPlus className="h-3.5 w-3.5" />
                        {row.crmStatus === "Converted" ? "Added" : "To Enquiry"}
                      </button>
                      <button
                        onClick={() => setDeleteTarget(row)}
                        className="text-red-500 hover:bg-red-50 p-1.5 rounded"
                        title="Delete"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}

        {/* Pagination & Rows Per Page */}
        {!loading && items.length > 0 && (
          <div className="flex flex-col sm:flex-row justify-between items-center gap-3 p-4 border-t bg-slate-50/50">
            <div className="flex items-center gap-3 text-sm text-slate-600">
              <div className="flex items-center gap-2">
                <span>Show</span>
                <select
                  value={pageSize}
                  onChange={(e) => {
                    setPageSize(Number(e.target.value));
                    setPage(1);
                  }}
                  className="border border-slate-300 rounded px-2 py-1 text-sm bg-white"
                >
                  <option value={10}>10</option>
                  <option value={25}>25</option>
                  <option value={50}>50</option>
                  <option value={100}>100</option>
                </select>
                <span>entries</span>
              </div>
              <span className="text-slate-400">|</span>
              <span>
                Showing{" "}
                <strong>{(page - 1) * pageSize + 1}</strong> to{" "}
                <strong>{Math.min(page * pageSize, totalFiltered)}</strong> of{" "}
                <strong>{totalFiltered}</strong>
              </span>
            </div>

            <div className="flex items-center gap-3">
              {fetching && (
                <span className="inline-flex items-center gap-1 text-xs text-blue-600 font-medium">
                  <Loader2 className="h-3.5 w-3.5 animate-spin" /> Loading...
                </span>
              )}
              <span className="text-sm text-slate-600">
                Page <strong>{page}</strong> of <strong>{totalPages}</strong>
              </span>
              <div className="flex gap-2">
                <button
                  onClick={() => setPage((p) => Math.max(p - 1, 1))}
                  disabled={page <= 1 || fetching}
                  className="px-3 py-1.5 bg-blue-600 hover:bg-blue-700 text-white rounded text-sm disabled:opacity-50"
                >
                  Previous
                </button>
                <button
                  onClick={() => setPage((p) => Math.min(p + 1, totalPages))}
                  disabled={page >= totalPages || fetching}
                  className="px-3 py-1.5 bg-blue-600 hover:bg-blue-700 text-white rounded text-sm disabled:opacity-50"
                >
                  Next
                </button>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Import Modal */}
      {showImport && (
        <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4">
          <div className="bg-white rounded-lg shadow-xl max-w-xl w-full p-6">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-lg font-semibold text-slate-800">
                Import Domain / MCA / GST CSV or List
              </h3>
              <button onClick={() => setShowImport(false)}>
                <X className="h-5 w-5 text-slate-500" />
              </button>
            </div>

            <form onSubmit={handleImportSubmit} className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">
                  Feed Type
                </label>
                <select
                  value={importSource}
                  onChange={(e) => setImportSource(e.target.value)}
                  className="w-full border border-slate-300 rounded-md px-3 py-2 text-sm"
                >
                  <option value="DOMAIN">Domain List (auto-runs RDAP + Phone Finder)</option>
                  <option value="MCA">MCA CSV (CIN, Company Name, State, Phone...)</option>
                  <option value="GST">GST CSV (GSTIN, Legal Name, Trade Name, State...)</option>
                </select>
              </div>

              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">
                  Upload .csv / .txt File (optional)
                </label>
                <input
                  type="file"
                  accept=".csv,.txt"
                  onChange={handleFileUpload}
                  className="text-sm text-slate-600"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">
                  Or Paste Content
                </label>
                <textarea
                  rows={6}
                  value={importText}
                  onChange={(e) => setImportText(e.target.value)}
                  placeholder={
                    importSource === "DOMAIN"
                      ? "example.in\nanothercompany.in"
                      : importSource === "MCA"
                      ? "cin,companyName,state,phone,email\nU12345KA2026PTC000001,Acme Tech Pvt Ltd,Karnataka,+919876543210,info@acme.in"
                      : "gstin,legalName,tradeName,state,phone\n29ABCDE1234F1Z5,Acme Solutions,Acme Tech,Karnataka,+919876543210"
                  }
                  className="w-full border border-slate-300 rounded-md p-2.5 text-sm font-mono"
                />
              </div>

              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowImport(false)}
                  className="px-4 py-2 border border-slate-300 rounded-md text-sm"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={importing}
                  className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-md text-sm font-medium disabled:opacity-60"
                >
                  {importing ? "Importing..." : "Import Records"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Delete Confirmation Popup Modal */}
      {deleteTarget && (
        <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4">
          <div className="bg-white rounded-lg shadow-xl max-w-md w-full p-6">
            <div className="flex items-start justify-between mb-3">
              <div className="flex items-center gap-3">
                <div className="h-10 w-10 rounded-full bg-red-100 text-red-600 flex items-center justify-center shrink-0">
                  <Trash2 className="h-5 w-5" />
                </div>
                <div>
                  <h3 className="text-lg font-semibold text-slate-800">
                    Delete Lead Record
                  </h3>
                  <p className="text-sm text-slate-500">
                    Are you sure you want to delete this record?
                  </p>
                </div>
              </div>
              <button
                onClick={() => !deleting && setDeleteTarget(null)}
                className="text-slate-400 hover:text-slate-600"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="bg-slate-50 border rounded-md p-3 mb-5 text-sm text-slate-700">
              <p className="font-medium">
                {deleteTarget.domain || deleteTarget.cin || deleteTarget.gstin || deleteTarget.companyName}
              </p>
              {deleteTarget.companyName &&
                deleteTarget.companyName !== deleteTarget.domain && (
                  <p className="text-xs text-slate-500 mt-0.5">
                    {deleteTarget.companyName}
                  </p>
                )}
            </div>

            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setDeleteTarget(null)}
                disabled={deleting}
                className="px-4 py-2 border border-slate-300 rounded-md text-sm text-slate-700 hover:bg-slate-50 disabled:opacity-50"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={confirmDelete}
                disabled={deleting}
                className="px-4 py-2 bg-red-600 hover:bg-red-700 text-white rounded-md text-sm font-medium disabled:opacity-60"
              >
                {deleting ? "Deleting..." : "Delete"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Bulk Delete Confirmation Popup Modal */}
      {showBulkDeleteModal && (
        <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4">
          <div className="bg-white rounded-lg shadow-xl max-w-md w-full p-6">
            <div className="flex items-start justify-between mb-3">
              <div className="flex items-center gap-3">
                <div className="h-10 w-10 rounded-full bg-red-100 text-red-600 flex items-center justify-center shrink-0">
                  <Trash2 className="h-5 w-5" />
                </div>
                <div>
                  <h3 className="text-lg font-semibold text-slate-800">
                    Delete Selected Leads
                  </h3>
                  <p className="text-sm text-slate-500">
                    Are you sure you want to delete{" "}
                    <strong>{selectedIds.length}</strong> selected record(s)?
                  </p>
                </div>
              </div>
              <button
                onClick={() => !deleting && setShowBulkDeleteModal(false)}
                className="text-slate-400 hover:text-slate-600"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <p className="text-xs text-slate-500 bg-slate-50 border rounded-md p-3 mb-5">
              This action will permanently remove all {selectedIds.length} selected lead(s) from the Daily Leads table.
            </p>

            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowBulkDeleteModal(false)}
                disabled={deleting}
                className="px-4 py-2 border border-slate-300 rounded-md text-sm text-slate-700 hover:bg-slate-50 disabled:opacity-50"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={confirmBulkDelete}
                disabled={deleting}
                className="px-4 py-2 bg-red-600 hover:bg-red-700 text-white rounded-md text-sm font-medium disabled:opacity-60"
              >
                {deleting ? "Deleting..." : `Delete (${selectedIds.length})`}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Lead Full Details Popup Modal */}
      {selectedLead && (
        <div
          className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4"
          onClick={() => setSelectedLead(null)}
        >
          <div
            className="bg-white rounded-lg shadow-xl max-w-2xl w-full max-h-[90vh] overflow-y-auto p-6"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3 border-b pb-4 mb-4">
              <div>
                <div className="flex items-center gap-2 mb-1">
                  <span
                    className={`px-2.5 py-0.5 rounded-full text-xs font-semibold ${
                      SOURCE_BADGES[selectedLead.source] || "bg-slate-100 text-slate-700"
                    }`}
                  >
                    {selectedLead.source}
                  </span>
                  <span className="text-xs px-2 py-0.5 rounded bg-slate-100 text-slate-700">
                    {selectedLead.crmStatus || "New"}
                  </span>
                  {selectedLead.feedProvider && (
                    <span className="text-xs text-slate-400">
                      {selectedLead.feedProvider}
                    </span>
                  )}
                </div>
                <h3 className="text-xl font-bold text-slate-800 break-words">
                  {selectedLead.companyName ||
                    selectedLead.tradeName ||
                    selectedLead.legalName ||
                    selectedLead.domain ||
                    selectedLead.cin ||
                    selectedLead.gstin}
                </h3>
                {(selectedLead.domain || selectedLead.cin || selectedLead.gstin) && (
                  <p className="text-sm text-blue-600 font-medium mt-0.5 break-all">
                    {selectedLead.domain || selectedLead.cin || selectedLead.gstin}
                  </p>
                )}
              </div>
              <button
                type="button"
                onClick={() => setSelectedLead(null)}
                className="text-slate-400 hover:text-slate-600 p-1"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-2 mb-4 pb-3 border-b border-slate-100">
              {(selectedLead.website || selectedLead.domain) && (
                <a
                  href={selectedLead.website || `https://${selectedLead.domain}`}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-xs font-medium bg-blue-50 text-blue-700 border border-blue-200 hover:bg-blue-100"
                >
                  Open Website <ExternalLink className="h-3 w-3" />
                </a>
              )}
              <a
                href={
                  selectedLead.googleMapsUrl ||
                  `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(
                    [
                      selectedLead.companyName ||
                        selectedLead.tradeName ||
                        selectedLead.domain,
                      selectedLead.city,
                      selectedLead.state,
                    ]
                      .filter(Boolean)
                      .join(" ")
                  )}`
                }
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-xs font-medium bg-amber-50 text-amber-800 border border-amber-200 hover:bg-amber-100"
              >
                {selectedLead.googleMapsUrl ? "Google Maps Profile" : "Search Google Maps"}{" "}
                <ExternalLink className="h-3 w-3" />
              </a>
              <a
                href={`https://www.google.com/search?q=${encodeURIComponent(
                  selectedLead.cin ||
                    selectedLead.gstin ||
                    selectedLead.domain ||
                    selectedLead.companyName ||
                    ""
                )}`}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-xs font-medium bg-slate-100 text-slate-700 border border-slate-200 hover:bg-slate-200"
              >
                Search on Google <ExternalLink className="h-3 w-3" />
              </a>
              {selectedLead.source === "DOMAIN" && selectedLead.domain && (
                <a
                  href={`https://who.is/whois/${encodeURIComponent(selectedLead.domain)}`}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-xs font-medium bg-indigo-50 text-indigo-700 border border-indigo-200 hover:bg-indigo-100"
                >
                  Full WHOIS <ExternalLink className="h-3 w-3" />
                </a>
              )}
              {selectedLead.source === "MCA" && selectedLead.cin && (
                <a
                  href={`https://www.zaubacorp.com/company/${encodeURIComponent(
                    (selectedLead.companyName || "company")
                      .trim()
                      .replace(/[^a-zA-Z0-9]+/g, "-")
                      .replace(/^-|-$/g, "")
                  )}/${encodeURIComponent(selectedLead.cin)}`}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-xs font-medium bg-purple-50 text-purple-700 border border-purple-200 hover:bg-purple-100"
                >
                  Directors / Filing Lookup <ExternalLink className="h-3 w-3" />
                </a>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 text-sm">
              <div className="bg-slate-50 rounded-md p-3 border">
                <p className="text-xs text-slate-500 uppercase font-medium">Phone Number</p>
                <p className="font-medium text-slate-800 mt-1 break-words">
                  {selectedLead.phone || "Not available"}
                </p>
                {selectedLead.phoneSource && (
                  <p className="text-xs text-slate-500 mt-0.5">
                    Source: {selectedLead.phoneSource}
                  </p>
                )}
              </div>

              <div className="bg-slate-50 rounded-md p-3 border">
                <p className="text-xs text-slate-500 uppercase font-medium">Email</p>
                <p className="font-medium text-slate-800 mt-1 break-all">
                  {selectedLead.email || "—"}
                </p>
              </div>

              <div className="bg-slate-50 rounded-md p-3 border">
                <p className="text-xs text-slate-500 uppercase font-medium">Contact Name</p>
                <p className="font-medium text-slate-800 mt-1">
                  {selectedLead.contactName || "—"}
                </p>
              </div>

              <div className="bg-slate-50 rounded-md p-3 border">
                <p className="text-xs text-slate-500 uppercase font-medium">Website</p>
                {selectedLead.website || selectedLead.domain ? (
                  <a
                    href={
                      selectedLead.website ||
                      `https://${selectedLead.domain}`
                    }
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 font-medium text-blue-600 hover:underline mt-1 break-all"
                  >
                    {selectedLead.website || `https://${selectedLead.domain}`}
                    <ExternalLink className="h-3.5 w-3.5 shrink-0" />
                  </a>
                ) : (
                  <p className="font-medium text-slate-800 mt-1">—</p>
                )}
              </div>

              {(selectedLead.siteTitle || selectedLead.industry) && (
                <>
                  {selectedLead.siteTitle && (
                    <div className="bg-slate-50 rounded-md p-3 border">
                      <p className="text-xs text-slate-500 uppercase font-medium">
                        Website Title / Business Summary
                      </p>
                      <p className="font-medium text-slate-800 mt-1 break-words">
                        {selectedLead.siteTitle}
                      </p>
                    </div>
                  )}
                  {selectedLead.industry && (
                    <div className="bg-slate-50 rounded-md p-3 border">
                      <p className="text-xs text-slate-500 uppercase font-medium">
                        Industry / Business Type
                      </p>
                      <p className="font-medium text-slate-800 mt-1 break-words">
                        {selectedLead.industry}
                      </p>
                    </div>
                  )}
                </>
              )}

              {(selectedLead.googleRating || selectedLead.googleMapsUrl) && (
                <div className="bg-slate-50 rounded-md p-3 border">
                  <p className="text-xs text-slate-500 uppercase font-medium">
                    Google Business Profile
                  </p>
                  <p className="font-medium text-slate-800 mt-1">
                    {selectedLead.googleRating || "Verified Listing"}
                  </p>
                  {selectedLead.googleMapsUrl && (
                    <a
                      href={selectedLead.googleMapsUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 text-xs text-blue-600 hover:underline mt-0.5"
                    >
                      Open in Google Maps <ExternalLink className="h-3 w-3" />
                    </a>
                  )}
                </div>
              )}

              <div className="bg-slate-50 rounded-md p-3 border">
                <p className="text-xs text-slate-500 uppercase font-medium">State / City</p>
                <p className="font-medium text-slate-800 mt-1">
                  {[
                    selectedLead.city,
                    selectedLead.state
                      ?.split(",")
                      .map((s) => s.trim())
                      .filter(Boolean)
                      .join(", "),
                  ]
                    .filter(Boolean)
                    .join(", ") || "—"}
                </p>
              </div>

              <div className="bg-slate-50 rounded-md p-3 border">
                <p className="text-xs text-slate-500 uppercase font-medium">
                  Registration / Expiry Date
                </p>
                <p className="font-medium text-slate-800 mt-1">
                  {selectedLead.registrationDate
                    ? String(selectedLead.registrationDate).slice(0, 10)
                    : "—"}
                  {selectedLead.expiryDate
                    ? ` → Exp: ${String(selectedLead.expiryDate).slice(0, 10)}`
                    : ""}
                </p>
              </div>

              <div className="bg-slate-50 rounded-md p-3 border">
                <p className="text-xs text-slate-500 uppercase font-medium">
                  Synced Date &amp; Time
                </p>
                <p className="font-medium text-slate-800 mt-1">
                  {selectedLead.createdAt
                    ? new Date(selectedLead.createdAt).toLocaleString()
                    : selectedLead.fetchedDate || "—"}
                </p>
              </div>

              {(selectedLead.crmStatus === "Converted" ||
                selectedLead.convertedByName ||
                selectedLead.convertedByRole) && (
                <div className="bg-emerald-50/70 rounded-md p-3 border border-emerald-200">
                  <p className="text-xs text-emerald-700 uppercase font-medium">
                    Converted By
                  </p>
                  <p className="font-medium text-slate-800 mt-1">
                    {selectedLead.convertedByName || "Unknown"}
                    {selectedLead.convertedByRole
                      ? ` (${selectedLead.convertedByRole})`
                      : ""}
                    {selectedLead.convertedByEmpId
                      ? ` · ${selectedLead.convertedByEmpId}`
                      : ""}
                  </p>
                  {selectedLead.convertedAt && (
                    <p className="text-xs text-slate-500 mt-0.5">
                      {new Date(selectedLead.convertedAt).toLocaleString()}
                    </p>
                  )}
                </div>
              )}

              {selectedLead.address && (
                <div className="sm:col-span-2 bg-slate-50 rounded-md p-3 border">
                  <p className="text-xs text-slate-500 uppercase font-medium">
                    Registered Office / Address
                  </p>
                  <p className="font-medium text-slate-800 mt-1 break-words">
                    {selectedLead.address}
                  </p>
                </div>
              )}

              {selectedLead.source === "DOMAIN" && (
                <>
                  <div className="bg-blue-50/50 rounded-md p-3 border border-blue-100">
                    <p className="text-xs text-blue-700 uppercase font-medium">Registrar</p>
                    <p className="font-medium text-slate-800 mt-1">
                      {selectedLead.registrar || "—"}
                    </p>
                  </div>
                  <div className="bg-blue-50/50 rounded-md p-3 border border-blue-100">
                    <p className="text-xs text-blue-700 uppercase font-medium">Domain Status</p>
                    <p className="font-medium text-slate-800 mt-1 break-words">
                      {selectedLead.domainStatus || "—"}
                    </p>
                  </div>
                  {(selectedLead.lastUpdated || selectedLead.dnssec) && (
                    <>
                      <div className="bg-blue-50/50 rounded-md p-3 border border-blue-100">
                        <p className="text-xs text-blue-700 uppercase font-medium">
                          RDAP Last Updated
                        </p>
                        <p className="font-medium text-slate-800 mt-1">
                          {selectedLead.lastUpdated
                            ? String(selectedLead.lastUpdated).slice(0, 10)
                            : "—"}
                        </p>
                      </div>
                      <div className="bg-blue-50/50 rounded-md p-3 border border-blue-100">
                        <p className="text-xs text-blue-700 uppercase font-medium">DNSSEC</p>
                        <p className="font-medium text-slate-800 mt-1">
                          {selectedLead.dnssec || "—"}
                        </p>
                      </div>
                    </>
                  )}
                  {selectedLead.nameservers && (
                    <div className="sm:col-span-2 bg-blue-50/50 rounded-md p-3 border border-blue-100">
                      <p className="text-xs text-blue-700 uppercase font-medium">Nameservers</p>
                      <p className="font-medium text-slate-800 mt-1 break-words">
                        {selectedLead.nameservers}
                      </p>
                    </div>
                  )}
                </>
              )}

              {selectedLead.source === "MCA" && (
                <>
                  <div className="bg-purple-50/50 rounded-md p-3 border border-purple-100">
                    <p className="text-xs text-purple-700 uppercase font-medium">CIN</p>
                    <p className="font-medium text-slate-800 mt-1">{selectedLead.cin || "—"}</p>
                  </div>
                  <div className="bg-purple-50/50 rounded-md p-3 border border-purple-100">
                    <p className="text-xs text-purple-700 uppercase font-medium">RoC</p>
                    <p className="font-medium text-slate-800 mt-1">{selectedLead.roc || "—"}</p>
                  </div>
                  <div className="bg-purple-50/50 rounded-md p-3 border border-purple-100">
                    <p className="text-xs text-purple-700 uppercase font-medium">
                      Class / Category
                    </p>
                    <p className="font-medium text-slate-800 mt-1">
                      {[selectedLead.companyClass, selectedLead.companyCategory]
                        .filter(Boolean)
                        .join(" · ") || "—"}
                    </p>
                  </div>
                  <div className="bg-purple-50/50 rounded-md p-3 border border-purple-100">
                    <p className="text-xs text-purple-700 uppercase font-medium">
                      Authorized / Paid-Up Capital
                    </p>
                    <p className="font-medium text-slate-800 mt-1">
                      {selectedLead.authorizedCapital || "—"} /{" "}
                      {selectedLead.paidUpCapital || "—"}
                    </p>
                  </div>
                  {(selectedLead.companyStatus ||
                    selectedLead.companySubCategory ||
                    selectedLead.listingStatus ||
                    selectedLead.nicCode) && (
                    <>
                      <div className="bg-purple-50/50 rounded-md p-3 border border-purple-100">
                        <p className="text-xs text-purple-700 uppercase font-medium">
                          Company Status / Listing
                        </p>
                        <p className="font-medium text-slate-800 mt-1">
                          {[selectedLead.companyStatus, selectedLead.listingStatus]
                            .filter(Boolean)
                            .join(" · ") || "—"}
                        </p>
                      </div>
                      <div className="bg-purple-50/50 rounded-md p-3 border border-purple-100">
                        <p className="text-xs text-purple-700 uppercase font-medium">
                          Sub-Category / NIC Code
                        </p>
                        <p className="font-medium text-slate-800 mt-1">
                          {[
                            selectedLead.companySubCategory,
                            selectedLead.nicCode ? `NIC ${selectedLead.nicCode}` : "",
                          ]
                            .filter(Boolean)
                            .join(" · ") || "—"}
                        </p>
                      </div>
                    </>
                  )}
                  {selectedLead.directors && (
                    <div className="sm:col-span-2 bg-purple-50/50 rounded-md p-3 border border-purple-100">
                      <p className="text-xs text-purple-700 uppercase font-medium">Directors</p>
                      <p className="font-medium text-slate-800 mt-1">
                        {selectedLead.directors}
                      </p>
                    </div>
                  )}
                </>
              )}

              {selectedLead.source === "GST" && (
                <>
                  <div className="bg-emerald-50/50 rounded-md p-3 border border-emerald-100">
                    <p className="text-xs text-emerald-700 uppercase font-medium">GSTIN</p>
                    <p className="font-medium text-slate-800 mt-1">
                      {selectedLead.gstin || "—"}
                    </p>
                  </div>
                  <div className="bg-emerald-50/50 rounded-md p-3 border border-emerald-100">
                    <p className="text-xs text-emerald-700 uppercase font-medium">
                      Taxpayer Type
                    </p>
                    <p className="font-medium text-slate-800 mt-1">
                      {selectedLead.taxpayerType || "—"}
                    </p>
                  </div>
                  <div className="bg-emerald-50/50 rounded-md p-3 border border-emerald-100">
                    <p className="text-xs text-emerald-700 uppercase font-medium">Legal Name</p>
                    <p className="font-medium text-slate-800 mt-1">
                      {selectedLead.legalName || "—"}
                    </p>
                  </div>
                  <div className="bg-emerald-50/50 rounded-md p-3 border border-emerald-100">
                    <p className="text-xs text-emerald-700 uppercase font-medium">Trade Name</p>
                    <p className="font-medium text-slate-800 mt-1">
                      {selectedLead.tradeName || "—"}
                    </p>
                  </div>
                  {selectedLead.jurisdiction && (
                    <div className="sm:col-span-2 bg-emerald-50/50 rounded-md p-3 border border-emerald-100">
                      <p className="text-xs text-emerald-700 uppercase font-medium">
                        Jurisdiction
                      </p>
                      <p className="font-medium text-slate-800 mt-1">
                        {selectedLead.jurisdiction}
                      </p>
                    </div>
                  )}
                </>
              )}
            </div>

            <div className="flex flex-wrap justify-end gap-2 mt-6 pt-4 border-t">
              {(!selectedLead.phone ||
                (!selectedLead.siteTitle && !selectedLead.googleMapsUrl)) && (
                <button
                  type="button"
                  onClick={() => handleEnrichPhone(selectedLead._id)}
                  disabled={busyRowId === selectedLead._id}
                  className="px-4 py-2 bg-amber-50 text-amber-700 border border-amber-200 hover:bg-amber-100 rounded-md text-sm font-medium"
                >
                  {busyRowId === selectedLead._id
                    ? "Enriching..."
                    : !selectedLead.phone
                    ? "Find Phone & Details"
                    : "Enrich Website / Maps"}
                </button>
              )}
              <button
                type="button"
                onClick={() => handleConvertToEnquiry(selectedLead._id)}
                disabled={
                  selectedLead.crmStatus === "Converted" || busyRowId === selectedLead._id
                }
                className={`flex items-center gap-1.5 px-4 py-2 rounded-md text-sm font-medium ${
                  selectedLead.crmStatus === "Converted"
                    ? "bg-emerald-100 text-emerald-700 cursor-default"
                    : "bg-blue-600 hover:bg-blue-700 text-white"
                }`}
              >
                <UserPlus className="h-4 w-4" />
                {selectedLead.crmStatus === "Converted"
                  ? "Added to Enquiries"
                  : "Add to Enquiry"}
              </button>
              <button
                type="button"
                onClick={() => setSelectedLead(null)}
                className="px-4 py-2 border border-slate-300 rounded-md text-sm text-slate-700 hover:bg-slate-50"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default DailyLeads;
