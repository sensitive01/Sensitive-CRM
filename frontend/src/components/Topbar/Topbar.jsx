import React, { useState, useEffect, useRef } from "react";
import axios from "axios";
import { Link, useNavigate } from "react-router-dom";
import {
  Menu,
  X,
  User,
  Search,
  ChevronDown,
  LayoutDashboard,
  Calendar,
  Briefcase,
  Users,
  Clipboard,
  MessageCircleQuestion,
  CreditCard,
  FileText,
  Settings,
  LogOut,
  Download,
  ShieldCheck,
} from "lucide-react";
import { FaPowerOff } from "react-icons/fa";
import logo from "../../assets/logo_white_ST.png";

const Topbar = () => {
  const [showProfile, setShowProfile] = useState(false);
  const [role, setRole] = useState("");
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [openSubMenu, setOpenSubMenu] = useState(null);
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const [showSearch, setShowSearch] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const mobileMenuRef = useRef(null);
  const navMenuRef = useRef(null);
  const searchInputRef = useRef(null);
  const profileMenuRef = useRef(null);
  const [userProfile, setUserProfile] = useState(null);
  const [isEditingProfile, setIsEditingProfile] = useState(false);
  const [editProfileData, setEditProfileData] = useState({
    name: "",
    email: "",
    profileImage: null,
  });
  const [editProfilePreview, setEditProfilePreview] = useState(null);
  const [savingProfile, setSavingProfile] = useState(false);
  const [showProfileMenu, setShowProfileMenu] = useState(false);
  const [showSettings, setShowSettings] = useState(false);
  const [installPrompt, setInstallPrompt] = useState(null);

  useEffect(() => {
    const handleBeforeInstallPrompt = (e) => {
      e.preventDefault();
      setInstallPrompt(e);
    };
    const handleAppInstalled = () => setInstallPrompt(null);

    window.addEventListener("beforeinstallprompt", handleBeforeInstallPrompt);
    window.addEventListener("appinstalled", handleAppInstalled);
    return () => {
      window.removeEventListener("beforeinstallprompt", handleBeforeInstallPrompt);
      window.removeEventListener("appinstalled", handleAppInstalled);
    };
  }, []);

  const handleInstallApp = async () => {
    if (!installPrompt) return;
    installPrompt.prompt();
    await installPrompt.userChoice;
    setInstallPrompt(null);
  };

  // Password Change State
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [passwordError, setPasswordError] = useState("");
  const [passwordSuccess, setPasswordSuccess] = useState("");
  const [isChangingPassword, setIsChangingPassword] = useState(false);
  const navigate = useNavigate();

  const menuItems = [
    { label: "Dashboard", path: "/dashboard", icon: LayoutDashboard },
    { label: "Schedules", path: "/schedules", icon: Calendar },
    {
      label: "Employee",
      icon: Users,
      subMenu: [
        {
          label: "Employee",
          path: "/employee-table",
          roles: ["Superadmin"],
        },
        {
          label: "Attendance",
          path: "/attendance-table",
          roles: ["Superadmin", "employee", "Lead"],
        },
        {
          label: "Leaves",
          path: "/leave-table",
          roles: ["Superadmin", "employee", "Lead"],
        },
        { label: "Payroll", path: "/payroll-table", roles: ["Superadmin"] },
      ],
    },
    {
      label: "Clients",
      icon: Briefcase,
      subMenu: [
        {
          label: "Clients",
          path: "/client-table",
          roles: ["Superadmin"],
        },
        {
          label: "Projects",
          path: "/project",
          roles: ["Superadmin", "employee"],
        },
        {
          label: "Payments",
          path: "/payments-table",
          roles: ["Superadmin"],
        },
        {
          label: "MoM",
          path: "/momdetails",
        },
      ],
    },
    {
      label: "Leads",
      icon: MessageCircleQuestion,
      subMenu: [
        {
          label: "Enquiries",
          path: "/lead-table",
          roles: ["Superadmin", "Lead"],
        },
        {
          label: "GMB",
          path: "/search-leads",
          roles: ["Superadmin"],
        },
        {
          label: "Registrations",
          path: "/daily-leads",
          roles: ["Superadmin", "Lead"],
        },
        {
          label: "Quotations",
          path: "/quotation-table",
          roles: ["Superadmin"],
        },
      ],
    },
    { label: "Tasks", path: "/task", icon: Clipboard },
    {
      label: "Expenses",
      path: "/expense-table",
      icon: CreditCard,
      roles: ["Superadmin"],
    },
  ];

  useEffect(() => {
    const storedRole = localStorage.getItem("role") || "Superadmin";
    setRole(storedRole);
    const empId = localStorage.getItem("empId");
    if (empId) {
      axios
        .get(`${import.meta.env.VITE_BASE_URL}/employeedetails/${empId}`)
        .then((res) => setUserProfile(res.data))
        .catch(() => {});
    }
    const handleClickOutside = (event) => {
      if (mobileMenuRef.current && !mobileMenuRef.current.contains(event.target)) {
        setIsMobileMenuOpen(false);
      }
      if (profileMenuRef.current && !profileMenuRef.current.contains(event.target)) {
        setShowProfileMenu(false);
      }
      if (navMenuRef.current && !navMenuRef.current.contains(event.target)) {
        setOpenSubMenu(null);
      }
    };

    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);
  useEffect(() => {
    if (showSearch && searchInputRef.current) {
      searchInputRef.current.focus();
    }
  }, [showSearch]);

  const handleLogout = () => {
    localStorage.clear();
    navigate("/");
  };

  const toggleProfile = async () => {
    setShowProfile(!showProfile);
    if (!userProfile) {
      try {
        const response = await axios.get(
          `${import.meta.env.VITE_BASE_URL}/employeedetails/${localStorage.getItem("empId")}`,
        );
        setUserProfile(response.data);
      } catch (error) {
        console.error("Error fetching profile data:", error);
      }
    }
  };
  const toggleMobileMenu = () => setIsMobileMenuOpen(!isMobileMenuOpen);
  const toggleSubMenu = (label) =>
    setOpenSubMenu(openSubMenu === label ? null : label);
  const toggleSearch = () => setShowSearch(!showSearch);

  const handleSearch = (e) => {
    e.preventDefault();
    console.log("Searching for:", searchQuery);
    setShowSearch(false);
    setSearchQuery("");
  };
  const handleOverlayClick = (e) => {
    if (e.target === e.currentTarget) {
      setIsMobileMenuOpen(false);
    }
  };

  const handleChangePassword = async (e) => {
    e.preventDefault();
    setPasswordError("");
    setPasswordSuccess("");

    if (newPassword !== confirmPassword) {
      setPasswordError("New passwords do not match.");
      return;
    }

    setIsChangingPassword(true);
    try {
      const empId = localStorage.getItem("empId");
      const role = localStorage.getItem("role");

      const response = await axios.put(`${import.meta.env.VITE_BASE_URL}/employee-login/change-password`, {
        empId,
        role,
        currentPassword,
        newPassword
      });

      setPasswordSuccess(response.data.message || "Password updated successfully");
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
    } catch (error) {
      console.error("Error changing password:", error);
      setPasswordError(error.response?.data?.message || "Failed to change password.");
    } finally {
      setIsChangingPassword(false);
    }
  };

  const isAdminRole = (userRole) => {
    const normalized = String(userRole || "").trim().toLowerCase();
    return ["superadmin", "super admin", "admin", "hr admin"].includes(normalized);
  };

  const hasRoleAccess = (allowedRoles) => {
    if (!allowedRoles || allowedRoles.length === 0) return true;
    const normalized = String(role || "").trim().toLowerCase();
    if (
      isAdminRole(normalized) &&
      allowedRoles.some((allowed) => allowed.toLowerCase() === "superadmin")
    ) {
      return true;
    }
    return allowedRoles.some((allowed) => allowed.toLowerCase() === normalized);
  };

  const renderMenuItem = (item, isMobile = false) => {
    const ItemIcon = item.icon;

    if (item.subMenu) {
      const visibleSubItems = item.subMenu.filter((subItem) =>
        hasRoleAccess(subItem.roles),
      );
      if (visibleSubItems.length === 0) return null;

      return (
        <div
          key={item.label}
          className={`relative ${isMobile ? "w-full" : ""}`}
        >
          <div
            onClick={() => toggleSubMenu(item.label)}
            className={`
              flex items-center justify-between cursor-pointer
              ${
                isMobile
                  ? "px-4 py-3 text-slate-700 hover:bg-slate-50 w-full"
                  : "text-slate-700 hover:text-blue-600 px-3 py-2 rounded-md text-sm font-medium"
              }
            `}
          >
            <div className="flex items-center">
              {ItemIcon && <ItemIcon className="mr-2 h-5 w-5" />}
              {item.label}
            </div>
            <ChevronDown
              className={`h-4 w-4 transform transition-transform ${openSubMenu === item.label ? "rotate-180" : ""}`}
            />
          </div>

          {openSubMenu === item.label && (
            <div
              className={`
              ${
                isMobile
                  ? "bg-slate-50 w-full"
                  : "absolute top-full left-0 mt-1 bg-white shadow-lg rounded-md min-w-[200px]"
              }
            `}
            >
              {visibleSubItems.map((subItem) => (
                <Link
                  key={subItem.path}
                  to={subItem.path}
                  onClick={() => {
                    setOpenSubMenu(null);
                    if (isMobile) setIsMobileMenuOpen(false);
                  }}
                  className={`
                    block px-4 py-2
                    ${
                      isMobile
                        ? "text-slate-700 hover:bg-slate-200"
                        : "text-slate-700 hover:bg-slate-100"
                    }
                  `}
                >
                  {subItem.label}
                </Link>
              ))}
            </div>
          )}
        </div>
      );
    }

    if (!hasRoleAccess(item.roles)) return null;

    return (
      <Link
        key={item.path}
        to={item.path}
        onClick={() => isMobile && setIsMobileMenuOpen(false)}
        className={`
          flex items-center
          ${
            isMobile
              ? "px-4 py-3 text-slate-700 hover:bg-slate-50 w-full"
              : "text-slate-700 hover:text-blue-600 px-3 py-2 rounded-md text-sm font-medium"
          }
        `}
      >
        {ItemIcon && <ItemIcon className="mr-2 h-5 w-5" />}
        {item.label}
      </Link>
    );
  };

  return (
    <>
      <nav ref={navMenuRef} className="fixed top-0 left-0 right-0 z-50 bg-white text-slate-800 shadow-md">
        <div className="max-w-8xl mx-auto px-8">
          <div className="flex justify-between items-center h-20">
            <div className="flex items-center">
              <Link to="/dashboard">
                <img src={logo} alt="Logo" className="h-16 w-auto" />
              </Link>
            </div>
            <div className="hidden md:flex items-center space-x-4">
              {menuItems.map((item) => renderMenuItem(item))}
            </div>
            <div className="flex items-center space-x-3 sm:space-x-4">
              {role === "Superadmin" && (
                <Link
                  to="/login-logs"
                  className="flex items-center gap-1.5 bg-slate-100 hover:bg-blue-50 text-slate-700 hover:text-blue-600 text-xs sm:text-sm font-medium px-2.5 sm:px-3 py-1.5 rounded-md border border-slate-200 transition-colors"
                  title="Login Activity & Attempts"
                >
                  <ShieldCheck className="h-4 w-4 text-blue-600" />
                  <span className="hidden sm:inline">Login Activity</span>
                </Link>
              )}
              {/* {installPrompt && (
                <button
                  onClick={handleInstallApp}
                  className="flex items-center gap-1.5 bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold px-3 py-1.5 rounded-md shadow-sm transition-colors"
                  title="Install Sensitive CRM App"
                >
                  <Download className="h-4 w-4" />
                  <span>Install App</span>
                </button>
              )} */}
              {/* <button
                onClick={toggleSearch}
                className="p-2 hover:bg-blue-700 rounded-md"
              >
                <Search className="h-5 w-5" />
              </button> */}

              <div className="relative" ref={profileMenuRef}>
                <button
                  type="button"
                  onClick={() => setShowProfileMenu(!showProfileMenu)}
                  className="hidden md:flex items-center gap-2 text-slate-700 hover:text-blue-600 text-sm font-medium px-2 py-1 mr-3 lg:mr-9 rounded-md hover:bg-slate-100 transition-colors"
                >
                  {userProfile?.profileImage ? (
                    <img
                      src={userProfile.profileImage}
                      alt={userProfile.name || "User"}
                      onError={(e) => {
                        e.currentTarget.style.display = "none";
                        if (e.currentTarget.nextSibling) {
                          e.currentTarget.nextSibling.style.display = "flex";
                        }
                      }}
                      className="h-7 w-7 rounded-full object-cover border border-slate-200"
                    />
                  ) : null}
                  <div
                    style={{ display: userProfile?.profileImage ? "none" : "flex" }}
                    className="h-7 w-7 rounded-full bg-blue-100 text-blue-600 font-bold text-xs items-center justify-center border border-blue-200"
                  >
                    {(userProfile?.name ||
                      localStorage.getItem("empName") ||
                      localStorage.getItem("name") ||
                      localStorage.getItem("role") ||
                      "U")
                      .charAt(0)
                      .toUpperCase()}
                  </div>
                  <span>
                    {userProfile?.name ||
                      localStorage.getItem("empName") ||
                      localStorage.getItem("name") ||
                      "User"}
                  </span>
                </button>
                {showProfileMenu && (
                  <div className="absolute right-0 mt-2 w-48 bg-white border border-gray-200 rounded-md shadow-lg py-1 z-50">
                    <button
                      onClick={() => {
                        setShowProfileMenu(false);
                        toggleProfile();
                      }}
                      className="flex items-center w-full text-left px-4 py-2 text-sm text-gray-700 hover:bg-gray-100"
                    >
                      <User className="mr-2 h-4 w-4" />
                      Profile
                    </button>
                    <button
                      onClick={() => {
                        setShowProfileMenu(false);
                        setShowSettings(true);
                      }}
                      className="flex items-center w-full text-left px-4 py-2 text-sm text-gray-700 hover:bg-gray-100"
                    >
                      <Settings className="mr-2 h-4 w-4" />
                      Settings
                    </button>
                    <button
                      onClick={handleLogout}
                      className="flex items-center w-full text-left px-4 py-2 text-sm text-red-600 hover:bg-gray-100"
                    >
                      <LogOut className="mr-2 h-4 w-4" />
                      Log Out
                    </button>
                  </div>
                )}
              </div>
              <button
                className="md:hidden p-2 rounded-md hover:bg-blue-700 focus:outline-none"
                onClick={toggleMobileMenu}
              >
                {isMobileMenuOpen ? (
                  <X className="h-6 w-6" />
                ) : (
                  <Menu className="h-6 w-6" />
                )}
              </button>
            </div>
          </div>
        </div>
        {showSearch && (
          <div className="absolute inset-0 bg-blue-600 z-50">
            <div className="max-w-8xl mx-auto px-4 h-20 flex items-center">
              <form
                onSubmit={handleSearch}
                className="flex-1 flex items-center"
              >
                <input
                  ref={searchInputRef}
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search..."
                  className="flex-1 bg-blue-500 text-white placeholder-blue-200 border-none rounded-l-md py-2 px-4 focus:outline-none focus:ring-2 focus:ring-white"
                />
                <button
                  type="submit"
                  className="bg-blue-700 text-white px-4 py-2 rounded-r-md hover:bg-blue-800"
                >
                  <Search className="h-5 w-5" />
                </button>
              </form>
              <button
                onClick={toggleSearch}
                className="ml-4 p-2 hover:bg-blue-700 rounded-md"
              >
                <X className="h-6 w-6" />
              </button>
            </div>
          </div>
        )}
        {isMobileMenuOpen && (
          <div
            className="fixed inset-0 bg-black bg-opacity-50 z-40"
            onClick={handleOverlayClick}
          >
            <div
              ref={mobileMenuRef}
              className="fixed inset-y-0 right-0 w-64 bg-white shadow-xl transform transition-transform duration-300 ease-in-out overflow-y-auto"
            >
              <div className="flex flex-col h-full pt-20 pb-6">
                {menuItems.map((item) => renderMenuItem(item, true))}
                <div className="mt-4 border-t border-slate-200 pt-2">
                  {role === "Superadmin" && (
                    <Link
                      to="/login-logs"
                      onClick={() => setIsMobileMenuOpen(false)}
                      className="flex items-center w-full px-4 py-3 text-slate-700 hover:bg-slate-100"
                    >
                      <ShieldCheck className="mr-2 h-5 w-5 text-blue-600" />
                      Login Activity
                    </Link>
                  )}
                  <button
                    type="button"
                    className="flex items-center w-full px-4 py-3 text-slate-700 hover:bg-slate-100 text-left"
                    onClick={() => {
                      setIsMobileMenuOpen(false);
                      toggleProfile();
                    }}
                  >
                    <User className="mr-2 h-5 w-5" />
                    Profile
                  </button>
                  <button
                    type="button"
                    className="flex items-center w-full px-4 py-3 text-red-600 hover:bg-red-50 text-left"
                    onClick={() => {
                      setIsMobileMenuOpen(false);
                      handleLogout();
                    }}
                  >
                    <LogOut className="mr-2 h-5 w-5" />
                    Logout
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}
      </nav>
      {showProfile && userProfile && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
          <div className="bg-white w-full max-w-md rounded-xl shadow-2xl overflow-hidden">
            {/* Header */}
            <div className="bg-blue-600 px-6 py-4 flex justify-between items-center">
              <h2 className="text-white text-lg font-semibold">
                Profile Details
              </h2>
              <button
                onClick={toggleProfile}
                className="text-white hover:text-gray-200"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {/* Body */}
            <div className="p-6">
              {/* Avatar */}
              <div className="flex items-center gap-4 mb-6">
                {userProfile.profileImage ? (
                  <img
                    src={userProfile.profileImage}
                    alt={userProfile.name}
                    onError={(e) => {
                      e.currentTarget.style.display = "none";
                      if (e.currentTarget.nextSibling) {
                        e.currentTarget.nextSibling.style.display = "flex";
                      }
                    }}
                    className="w-16 h-16 rounded-full object-cover border border-slate-200"
                  />
                ) : null}
                <div
                  style={{ display: userProfile.profileImage ? "none" : "flex" }}
                  className="w-16 h-16 rounded-full bg-blue-100 items-center justify-center text-blue-600 text-2xl font-bold"
                >
                  {userProfile.name?.charAt(0).toUpperCase()}
                </div>
                <div>
                  <h3 className="text-lg font-semibold text-gray-800">
                    {userProfile.name}
                  </h3>
                  <p className="text-sm text-gray-500">{role}</p>
                </div>
              </div>

              {/* Info */}
              <div className="space-y-3 text-sm">
                <div className="flex justify-between border-b pb-2">
                  <span className="text-gray-500">Employee ID</span>
                  <span className="font-medium text-gray-800">
                    {userProfile.empId}
                  </span>
                </div>

                <div className="flex justify-between border-b pb-2">
                  <span className="text-gray-500">Email</span>
                  <span className="font-medium text-gray-800 break-all">
                    {userProfile.email}
                  </span>
                </div>

                <div className="flex justify-between">
                  <span className="text-gray-500">Role</span>
                  <span className="font-medium text-gray-800">{role}</span>
                </div>
              </div>

              {isEditingProfile && (
                <div className="mt-5 pt-4 border-t border-gray-200 flex items-center gap-4">
                  {editProfilePreview ? (
                    <img
                      src={editProfilePreview}
                      alt="New Profile Preview"
                      className="w-12 h-12 rounded-full object-cover border border-blue-200 shrink-0"
                    />
                  ) : null}
                  <div className="flex-1">
                    <label className="block text-xs font-semibold text-gray-700 mb-1">
                      Upload New Profile Image
                    </label>
                    <input
                      type="file"
                      accept="image/*"
                      onChange={(e) => {
                        const file = e.target.files?.[0];
                        if (file) {
                          setEditProfileData((prev) => ({ ...prev, profileImage: file }));
                          const reader = new FileReader();
                          reader.onloadend = () => setEditProfilePreview(reader.result);
                          reader.readAsDataURL(file);
                        }
                      }}
                      className="w-full text-xs text-gray-600 file:mr-2 file:py-1.5 file:px-3 file:rounded file:border-0 file:bg-blue-50 file:text-blue-700 file:font-medium"
                    />
                  </div>
                </div>
              )}
            </div>

            {/* Footer */}
            <div className="bg-gray-50 px-6 py-4 flex justify-end gap-2">
              {!isEditingProfile ? (
                <>
                  <button
                    onClick={() => {
                      setEditProfileData({
                        name: userProfile.name || "",
                        email: userProfile.email || "",
                        profileImage: null,
                      });
                      setEditProfilePreview(null);
                      setIsEditingProfile(true);
                    }}
                    className="px-4 py-2 border border-blue-600 text-blue-600 rounded-lg hover:bg-blue-50 transition text-sm font-medium"
                  >
                    Edit Profile
                  </button>
                  <button
                    onClick={toggleProfile}
                    className="px-5 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition text-sm font-medium"
                  >
                    Close
                  </button>
                </>
              ) : (
                <>
                  <button
                    onClick={() => setIsEditingProfile(false)}
                    className="px-4 py-2 border border-gray-300 text-gray-700 rounded-lg hover:bg-gray-100 transition text-sm font-medium"
                  >
                    Cancel
                  </button>
                  <button
                    disabled={savingProfile || !editProfileData.profileImage}
                    onClick={async () => {
                      const empId = localStorage.getItem("empId");
                      if (!empId || !editProfileData.profileImage) return;
                      try {
                        setSavingProfile(true);
                        const fd = new FormData();
                        fd.append("profileImage", editProfileData.profileImage);
                        await axios.put(
                          `${import.meta.env.VITE_BASE_URL}/updateemployee/${empId}`,
                          fd,
                          { headers: { "Content-Type": "multipart/form-data" } }
                        );
                        setUserProfile((prev) => ({
                          ...prev,
                          profileImage: editProfilePreview || prev?.profileImage,
                        }));
                        setIsEditingProfile(false);
                      } catch (err) {
                        console.error("Failed to update profile image:", err);
                        alert("Failed to update profile image");
                      } finally {
                        setSavingProfile(false);
                      }
                    }}
                    className="px-5 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition text-sm font-medium disabled:opacity-50"
                  >
                    {savingProfile ? "Saving..." : "Save"}
                  </button>
                </>
              )}
            </div>
          </div>
        </div>
      )}
      {showSettings && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
          <div className="bg-white w-full max-w-md rounded-xl shadow-2xl overflow-hidden">
            {/* Header */}
            <div className="bg-blue-600 px-6 py-4 flex justify-between items-center">
              <h2 className="text-white text-lg font-semibold">Settings</h2>
              <button onClick={() => setShowSettings(false)} className="text-white hover:text-gray-200">
                <X className="h-5 w-5" />
              </button>
            </div>

            {/* Body */}
            <div className="p-6">
              <h3 className="text-lg font-medium text-gray-900 mb-4">Change Password</h3>
              <form onSubmit={handleChangePassword} className="space-y-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Current Password</label>
                  <input
                    type="password"
                    value={currentPassword}
                    onChange={(e) => setCurrentPassword(e.target.value)}
                    className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 text-gray-800"
                    required
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">New Password</label>
                  <input
                    type="password"
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 text-gray-800"
                    required
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Confirm New Password</label>
                  <input
                    type="password"
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 text-gray-800"
                    required
                  />
                </div>
                {passwordError && <div className="text-red-500 text-sm mt-2">{passwordError}</div>}
                {passwordSuccess && <div className="text-green-500 text-sm mt-2">{passwordSuccess}</div>}
                
                <div className="pt-4 flex justify-end">
                  <button
                    type="button"
                    onClick={() => setShowSettings(false)}
                    className="mr-3 px-4 py-2 text-sm font-medium text-gray-700 bg-gray-100 hover:bg-gray-200 rounded-md"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={isChangingPassword}
                    className="px-4 py-2 text-sm font-medium text-white bg-blue-600 hover:bg-blue-700 rounded-md disabled:bg-blue-400"
                  >
                    {isChangingPassword ? "Saving..." : "Save Password"}
                  </button>
                </div>
              </form>
            </div>
          </div>
        </div>
      )}
    </>
  );
};

export default Topbar;
