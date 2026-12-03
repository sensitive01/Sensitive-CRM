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
  Settings,
  CheckCircle2,
  AlertCircle,
  Loader2,
  X,
  ChevronDown,
  Check,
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

const DailyLeads = () => {
  const [items, setItems] = useState([]);
  const [summary, setSummary] = useState({
    total: 0,
    domainCount: 0,
    mcaCount: 0,
    gstCount: 0,
    withPhoneCount: 0,
    convertedCount: 0,
    todayCount: 0,
  });
  const [providerStatus, setProviderStatus] = useState(null);
  const [loading, setLoading] = useState(true);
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
  const [crmStatusFilter, setCrmStatusFilter] = useState("ALL");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [totalPages, setTotalPages] = useState(1);
  const [totalFiltered, setTotalFiltered] = useState(0);

  // Modals / Panels
  const [showSetup, setShowSetup] = useState(false);
  const [showImport, setShowImport] = useState(false);
  const [importSource, setImportSource] = useState("DOMAIN");
  const [importText, setImportText] = useState("");
  const [importing, setImporting] = useState(false);
  const [busyRowId, setBusyRowId] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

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

  const fetchFeeds = useCallback(async () => {
    try {
      setLoading(true);
      const res = await axios.get(`${BASE_URL}/api/daily-feeds`, {
        params: {
          source: activeTab,
          search: debouncedSearch,
          hasPhone: hasPhoneOnly,
          todayOnly,
          crmStatus: crmStatusFilter,
          page,
          limit: pageSize,
        },
      });
      setItems(res.data.items || []);
      setSummary(res.data.summary || {});
      setProviderStatus(res.data.providerStatus || null);
      if (!mcaStateLoaded && res.data.settings?.mcaState) {
        setMcaState(res.data.settings.mcaState);
        setMcaStateLoaded(true);
      }
      setTotalPages(res.data.totalPages || 1);
      setTotalFiltered(res.data.totalFiltered || 0);
    } catch (err) {
      console.error("Failed to fetch daily feeds:", err);
      setBannerMessage({
        type: "error",
        text: "Failed to load daily leads. Check that the backend server is running.",
      });
    } finally {
      setLoading(false);
    }
  }, [activeTab, debouncedSearch, hasPhoneOnly, todayOnly, crmStatusFilter, page, pageSize, mcaStateLoaded]);

  useEffect(() => {
    fetchFeeds();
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

  const handleConvertToEnquiry = async (id) => {
    try {
      setBusyRowId(id);
      const res = await axios.post(`${BASE_URL}/api/daily-feeds/convert/${id}`);
      const updated = res.data.data;
      setItems((prev) => prev.map((row) => (row._id === id ? updated : row)));
      setBannerMessage({
        type: "success",
        text: "Added to CRM Enquiries! Visible under Enquiries & Total Leads.",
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
      await axios.patch(`${BASE_URL}/api/daily-feeds/${id}/status`, { crmStatus });
      setItems((prev) =>
        prev.map((row) => (row._id === id ? { ...row, crmStatus } : row))
      );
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

  const exportToExcel = () => {
    const exportRows = items.map((row, index) => ({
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
      "Fetched Date": row.fetchedDate,
      Provider: row.feedProvider,
    }));

    const ws = XLSX.utils.json_to_sheet(exportRows);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "Daily Leads");
    XLSX.writeFile(
      wb,
      `Daily_Leads_${activeTab}_${new Date().toISOString().slice(0, 10)}.xlsx`
    );
  };

  return (
    <div className="mx-auto max-w-7xl px-4 pb-12 pt-24">
      {/* Page Title */}
      <div className="mb-6">
        <h1 className="text-3xl font-bold text-slate-800">
          Daily Leads (Domain · MCA · GST)
        </h1>
        <p className="text-sm text-slate-500 mt-1">
          Automated daily feed sync (06:00 AM daily) with RDAP &amp; Phone enrichment
        </p>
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

      {/* Collapsible API Configuration Status */}
      {showSetup && providerStatus && (
        <div className="mb-6 bg-white border border-slate-200 rounded-lg p-5 shadow-sm">
          <h3 className="font-semibold text-slate-800 mb-3">
            Feed &amp; Enrichment Configuration Status
          </h3>
          <div className="grid grid-cols-1 md:grid-cols-4 gap-4 text-sm">
            <div className="p-3 rounded-md bg-slate-50 border">
              <div className="flex items-center justify-between font-medium">
                <span>Domain Feed</span>
                <CheckCircle2 className="h-4 w-4 text-emerald-600" />
              </div>
              <p className="text-xs text-slate-600 mt-1">{providerStatus.domain?.mode}</p>
            </div>

            <div className="p-3 rounded-md bg-slate-50 border">
              <div className="flex items-center justify-between font-medium">
                <span>MCA Feed</span>
                {providerStatus.mca?.configured ? (
                  <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                ) : (
                  <AlertCircle className="h-4 w-4 text-amber-500" />
                )}
              </div>
              <p className="text-xs text-slate-600 mt-1">{providerStatus.mca?.mode}</p>
            </div>

            <div className="p-3 rounded-md bg-slate-50 border">
              <div className="flex items-center justify-between font-medium">
                <span>GST Feed</span>
                {providerStatus.gst?.configured ? (
                  <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                ) : (
                  <AlertCircle className="h-4 w-4 text-amber-500" />
                )}
              </div>
              <p className="text-xs text-slate-600 mt-1">{providerStatus.gst?.mode}</p>
            </div>

            <div className="p-3 rounded-md bg-slate-50 border">
              <div className="flex items-center justify-between font-medium">
                <span>Phone Enrichment</span>
                <CheckCircle2 className="h-4 w-4 text-emerald-600" />
              </div>
              <p className="text-xs text-slate-600 mt-1">
                Website Scraper: Active · Google Places:{" "}
                {providerStatus.phoneEnrichment?.googlePlaces ? "Active" : "No Key"}
              </p>
            </div>
          </div>
          <p className="text-xs text-slate-500 mt-3">
            Supported <code>backend/.env</code> keys:{" "}
            <code>WHOISEXTRACTOR_FEED_URL</code>, <code>APIFY_TOKEN</code> +{" "}
            <code>APIFY_MCA_ACTOR_ID</code>, <code>DATA_GOV_API_KEY</code> +{" "}
            <code>DATA_GOV_MCA_RESOURCE_ID</code>, <code>REGISTRYFEED_MCA_URL</code>,{" "}
            <code>REGISTRYFEED_GST_URL</code>, <code>NEWCOMPANYALERT_MCA_URL</code>,{" "}
            <code>NEWCOMPANYALERT_GST_URL</code>.
          </p>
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
              <span className="text-xs font-normal text-slate-500 ml-2">
                ({summary.convertedCount || 0} converted)
              </span>
            </p>
          </div>
          <div className="h-11 w-11 rounded-full bg-amber-100 text-amber-600 flex items-center justify-center">
            <Phone className="h-5 w-5" />
          </div>
        </button>
      </div>

      {/* Action Buttons Toolbar (Single Line) */}
      <div className="bg-white border rounded-lg p-3 mb-6 shadow-sm flex flex-wrap lg:flex-nowrap items-center justify-between gap-2 whitespace-nowrap">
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

        <div className="flex items-center gap-2 shrink-0">
          <button
            onClick={() => setShowImport(true)}
            className="flex items-center gap-1.5 bg-slate-700 hover:bg-slate-800 text-white px-3.5 py-2 rounded-md text-sm font-medium"
          >
            <Upload className="h-4 w-4" /> Import CSV
          </button>

          <button
            onClick={exportToExcel}
            className="flex items-center gap-1.5 bg-green-600 hover:bg-green-700 text-white px-3.5 py-2 rounded-md text-sm font-medium"
          >
            <Download className="h-4 w-4" /> Export
          </button>

          <button
            onClick={() => setShowSetup((v) => !v)}
            className="flex items-center gap-1.5 border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 px-3 py-2 rounded-md text-sm font-medium"
          >
            <Settings className="h-4 w-4" /> API Status
          </button>
        </div>
      </div>

      {/* Search & Filters */}
      <div className="bg-white rounded-t-lg border border-b-0 p-4 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div className="relative w-64">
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

        <div className="flex flex-wrap items-center gap-3">
          <select
            value={activeTab}
            onChange={(e) => {
              setActiveTab(e.target.value);
              setPage(1);
            }}
            className="border border-slate-300 rounded-md px-3 py-1.5 text-sm bg-white"
          >
            <option value="ALL">All Sources ({summary.total || 0})</option>
            <option value="DOMAIN">Domain ({summary.domainCount || 0})</option>
            <option value="MCA">MCA ({summary.mcaCount || 0})</option>
            <option value="GST">GST ({summary.gstCount || 0})</option>
          </select>

          <select
            value={crmStatusFilter}
            onChange={(e) => {
              setCrmStatusFilter(e.target.value);
              setPage(1);
            }}
            className="border border-slate-300 rounded-md px-3 py-1.5 text-sm bg-white"
          >
            <option value="ALL">All Status</option>
            <option value="New">New</option>
            <option value="Contacted">Contacted</option>
            <option value="Converted">Converted</option>
            <option value="Ignored">Ignored</option>
          </select>

          <label className="flex items-center gap-1.5 text-sm text-slate-700 cursor-pointer">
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

          <label className="flex items-center gap-1.5 text-sm text-slate-700 cursor-pointer">
            <input
              type="checkbox"
              checked={todayOnly}
              onChange={(e) => {
                setTodayOnly(e.target.checked);
                setPage(1);
              }}
            />
            Today Only
          </label>

          {(activeTab !== "ALL" ||
            search !== "" ||
            hasPhoneOnly ||
            todayOnly ||
            crmStatusFilter !== "ALL") && (
            <button
              type="button"
              onClick={() => {
                setActiveTab("ALL");
                setSearch("");
                setDebouncedSearch("");
                setHasPhoneOnly(false);
                setTodayOnly(false);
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
            <p className="text-slate-600 font-medium">No daily feed records found yet.</p>
            <p className="text-sm text-slate-400 mt-1">
              Click <strong>Sync Now</strong> above to pull today&apos;s fresh .in domains automatically, or use <strong>Import CSV</strong> for MCA/GST files.
            </p>
          </div>
        ) : (
          <table className="w-full text-sm">
            <thead className="bg-[#2563eb] text-white">
              <tr>
                <th className="p-3 text-left">S.no</th>
                <th className="p-3 text-left">Source</th>
                <th className="p-3 text-left">Domain / CIN / GSTIN</th>
                <th className="p-3 text-left">Company / Org</th>
                <th className="p-3 text-left min-w-[220px]">Phone Number</th>
                <th className="p-3 text-left min-w-[200px]">Email</th>
                <th className="p-3 text-left min-w-[220px]">Registrar / State</th>
                <th className="p-3 text-left">Reg Date</th>
                <th className="p-3 text-left">Status</th>
                <th className="p-3 text-center">Actions</th>
              </tr>
            </thead>
            <tbody>
              {items.map((row, idx) => (
                <tr key={row._id} className="border-b hover:bg-slate-50">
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
                    {row.domain ? (
                      <a
                        href={`https://${row.domain}`}
                        target="_blank"
                        rel="noreferrer"
                        className="text-blue-600 hover:underline"
                      >
                        {row.domain}
                      </a>
                    ) : (
                      row.cin || row.gstin || "—"
                    )}
                  </td>
                  <td className="p-3 text-slate-700 max-w-[200px] truncate" title={row.companyName}>
                    {row.companyName || row.tradeName || row.legalName || "—"}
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
              <span className="text-sm text-slate-600">
                Page <strong>{page}</strong> of <strong>{totalPages}</strong>
              </span>
              <div className="flex gap-2">
                <button
                  onClick={() => setPage((p) => Math.max(p - 1, 1))}
                  disabled={page <= 1}
                  className="px-3 py-1.5 bg-blue-600 hover:bg-blue-700 text-white rounded text-sm disabled:opacity-50"
                >
                  Previous
                </button>
                <button
                  onClick={() => setPage((p) => Math.min(p + 1, totalPages))}
                  disabled={page >= totalPages}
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
    </div>
  );
};

export default DailyLeads;
