import React, { useState, useEffect, useRef } from "react";
import ProfileAvatar from "./ProfileAvatar";
import "./Header.css";
import ajietLogo from "../assets/ajiet-logo.png";
import {
  Search,
  User,
  LogOut,
  Menu,
  Home,
  Bell,
} from "lucide-react";

export default function Header({
  onLogout = () => {},
  currentUser = null,
  onToggleSidebar = null,
  isSidebarOpen = true,
  currentDate = null,
  currentTime = null,
  displayName = null,
  displaySubtitle = null,
  profilePhotoUrl = null,
  workspaceTitle = null,
  workspaceLabel = "STUDENT WORKSPACE",
  showBrand = true,
  showMobileLogo = false,
  onHomeClick = null,
  onNotificationsClick = null,
  notifications = [],
  notificationCount = 0,
  searchItems = [],
  onSearch = null,
  searchPlaceholder = "Search...",
}) {
  const [searchQuery, setSearchQuery] = useState("");
  const [searchOpen, setSearchOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [confirmLogout, setConfirmLogout] = useState(false);
  const searchRef = useRef(null);
  const notifRef = useRef(null);
  const profileRef = useRef(null);
  const profileButtonRef = useRef(null);
  const logoutButtonRef = useRef(null);
  const logoutDialogRef = useRef(null);

  useEffect(() => {
    if (!searchOpen && !notifOpen) return undefined;
    const closeMenus = (event) => {
      if (searchOpen && !searchRef.current?.contains(event.target)) {
        setSearchOpen(false);
      }
      if (notifOpen && !notifRef.current?.contains(event.target)) {
        setNotifOpen(false);
      }
    };
    const handleEsc = (event) => {
      if (event.key === "Escape") {
        setSearchOpen(false);
        setNotifOpen(false);
      }
    };
    document.addEventListener("pointerdown", closeMenus);
    document.addEventListener("keydown", handleEsc);
    return () => {
      document.removeEventListener("pointerdown", closeMenus);
      document.removeEventListener("keydown", handleEsc);
    };
  }, [searchOpen, notifOpen]);

  const normalizedQuery = searchQuery.trim().toLowerCase();
  const filteredSearchItems = normalizedQuery
    ? searchItems.filter(
        (item) =>
          item.label?.toLowerCase().includes(normalizedQuery) ||
          item.category?.toLowerCase().includes(normalizedQuery),
      )
    : [];

  const handleSearchSubmit = (event) => {
    event.preventDefault();
    const trimmed = searchQuery.trim();
    if (!trimmed) return;
    if (onSearch) {
      onSearch(trimmed);
      setSearchOpen(false);
      return;
    }
    if (filteredSearchItems.length > 0) {
      filteredSearchItems[0].onSelect?.();
      setSearchQuery("");
      setSearchOpen(false);
    } else {
      setSearchOpen(true);
    }
  };

  const effectiveNotifCount =
    notificationCount > 0 ? notificationCount : notifications.length;

  useEffect(() => {
    if (!profileOpen) return;
    logoutButtonRef.current?.focus();
    const closeOutside = (event) => {
      if (!profileRef.current?.contains(event.target)) setProfileOpen(false);
    };
    const closeEscape = (event) => {
      if (event.key === "Escape") {
        setProfileOpen(false);
        profileButtonRef.current?.focus();
      }
    };
    document.addEventListener("pointerdown", closeOutside);
    document.addEventListener("keydown", closeEscape);
    return () => {
      document.removeEventListener("pointerdown", closeOutside);
      document.removeEventListener("keydown", closeEscape);
    };
  }, [profileOpen]);

  useEffect(() => {
    if (confirmLogout) logoutDialogRef.current?.showModal();
    else if (logoutDialogRef.current?.open) logoutDialogRef.current.close();
  }, [confirmLogout]);

  const cancelLogout = () => {
    setConfirmLogout(false);
    profileButtonRef.current?.focus();
  };

  // Use passed displayName if provided; otherwise fall back to currentUser
  const headerName =
    displayName ||
    currentUser?.name ||
    currentUser?.username ||
    "Administrator";
  // Use passed subtitle if provided (USN); otherwise fall back to role
  const headerSubtitle =
    displaySubtitle ||
    (currentUser?.role ? currentUser.role.toUpperCase() : "Administrator");

  return (
    <header className="ajiet-main-header">
      {/* 1. Left Section: Logo + Title (600) + Subtitle (500) */}
      <div className="header-brand-section">
        {showMobileLogo && !showBrand && (
          <div className="header-mobile-brand">
            <img src={ajietLogo} alt="AJIET Emblem" />
          </div>
        )}
        {onToggleSidebar && (
          <button
            type="button"
            className="sidebar-hamburger-btn"
            onClick={onToggleSidebar}
            title={isSidebarOpen ? "Collapse sidebar" : "Expand sidebar"}
            aria-label="Toggle Navigation Sidebar"
          >
            <Menu size={20} />
          </button>
        )}
        {showBrand && (
          <>
            <div className="header-logo-container">
              <img
                src={ajietLogo}
                alt="AJIET Emblem"
                className="header-logo-image"
              />
            </div>
            <div className="header-text-group">
              <h1 className="header-institute-title">AJIET </h1>
              <p className="header-erp-subtitle">ERP Software</p>
            </div>
          </>
        )}
      </div>

      {workspaceTitle && (
        <div className="header-workspace-context">
          <span>{workspaceLabel}</span>
          <strong>{workspaceTitle}</strong>
        </div>
      )}

      {/* 2. Center Section: Search Bar before DateTime Pill */}
      <div className="header-search-wrapper" ref={searchRef}>
        <form className="header-search-pill" onSubmit={handleSearchSubmit}>
          <input
            type="text"
            className="search-text-input"
            placeholder={searchPlaceholder}
            value={searchQuery}
            onFocus={() => setSearchOpen(true)}
            onChange={(e) => {
              setSearchQuery(e.target.value);
              setSearchOpen(true);
            }}
            aria-label="Search dashboard sections"
          />
          <button
            type="submit"
            className="search-submit-btn"
            aria-label="Search"
          >
            <Search size={18} />
          </button>
        </form>
        {searchOpen && normalizedQuery && searchItems.length > 0 && (
          <div className="header-search-dropdown" role="listbox" aria-label="Search results">
            {filteredSearchItems.length === 0 ? (
              <div className="header-search-empty">
                No matching sections found.
              </div>
            ) : (
              filteredSearchItems.map((item) => (
                <button
                  key={item.id || item.label}
                  type="button"
                  className="header-search-result-item"
                  onClick={() => {
                    item.onSelect?.();
                    setSearchQuery("");
                    setSearchOpen(false);
                  }}
                >
                  <strong>{item.label}</strong>
                  {item.category && <span>{item.category}</span>}
                </button>
              ))
            )}
          </div>
        )}
      </div>

      {/* 3. Right Section: DateTime | Quick Icons (Home, Notifications) | Vertical Break | Profile */}
      <div className="header-right-cluster">
        {/* DateTime Pill (shown only when date/time props are passed) */}
        {currentDate && currentTime && (
          <div className="header-datetime-pill">
            <span className="header-date-part">{currentDate}</span>
            <span className="header-datetime-sep">|</span>
            <span className="header-time-part">{currentTime}</span>
          </div>
        )}

        {/* Quick Icons: Home (Profile) & Notifications */}
        <div className="header-quick-icons">
          <button
            type="button"
            className="quick-icon-btn"
            onClick={onHomeClick || undefined}
            title="Profile"
            aria-label="Go to Profile"
          >
            <Home size={19} />
          </button>

          <div className="header-notif-container" ref={notifRef}>
            <button
              type="button"
              className="quick-icon-btn"
              onClick={() => {
                if (onNotificationsClick) {
                  onNotificationsClick();
                } else {
                  setNotifOpen((prev) => !prev);
                }
              }}
              title="Notifications"
              aria-label="Notifications"
              aria-expanded={onNotificationsClick ? undefined : notifOpen}
            >
              <Bell size={19} />
              {effectiveNotifCount > 0 && (
                <span className="notif-count-badge">
                  {effectiveNotifCount > 99 ? "99+" : effectiveNotifCount}
                </span>
              )}
            </button>
            {!onNotificationsClick && notifOpen && (
              <div
                className="header-notif-dropdown"
                role="dialog"
                aria-label="Notifications"
              >
                <div className="header-notif-head">
                  <strong>Notifications</strong>
                  <span>
                    {effectiveNotifCount > 0
                      ? `${effectiveNotifCount} unread`
                      : "All caught up"}
                  </span>
                </div>
                <div className="header-notif-list">
                  {notifications.length === 0 ? (
                    <p className="header-notif-empty">No new notifications.</p>
                  ) : (
                    notifications.map((item) => (
                      <button
                        key={item.id}
                        type="button"
                        className="header-notif-item"
                        onClick={() => {
                          setNotifOpen(false);
                          item.onClick?.();
                        }}
                      >
                        <strong>{item.title}</strong>
                        {item.description && <span>{item.description}</span>}
                        {item.time && <small>{item.time}</small>}
                      </button>
                    ))
                  )}
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Vertical Divider Line Break */}
        <div className="header-vertical-divider"></div>

        {/* Rightmost Profile with In-Place Logout Hover Morph */}
        <div className="header-profile-container" ref={profileRef}>
          <button
            type="button"
            ref={profileButtonRef}
            className="header-user-profile"
            onClick={() => setProfileOpen((open) => !open)}
            title="Account options"
            aria-label={`Account options for ${headerName}`}
            aria-expanded={profileOpen}
            aria-controls="header-account-options"
          >
            {/* Avatar Icon: switches from User to red gradient Logout icon on hover */}
            <div className="user-avatar-circle">
              <span className="header-avatar-photo icon-user">
                <ProfileAvatar
                  src={profilePhotoUrl}
                  alt={`${headerName} profile photo`}
                >
                  <User size={19} className="avatar-icon" />
                </ProfileAvatar>
              </span>
            </div>

            {/* Text details: fixed width, switches from user name to Logout on hover */}
            <div className="user-details-column">
              <span
                className="user-display-name text-default"
                title={headerName}
              >
                {headerName}
              </span>
              <span className="user-display-role role-default">
                {headerSubtitle}
              </span>
            </div>
          </button>
          {profileOpen && (
            <div className="header-account-options" id="header-account-options">
              <div className="header-account-actions">
                <button
                  type="button"
                  ref={logoutButtonRef}
                  onClick={() => {
                    setProfileOpen(false);
                    setConfirmLogout(true);
                  }}
                >
                  <span className="header-account-logout-icon">
                    <LogOut size={18} aria-hidden="true" />
                  </span>
                  <span>Logout</span>
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
      <dialog
        className="header-logout-dialog"
        ref={logoutDialogRef}
        aria-labelledby="header-logout-title"
        aria-describedby="header-logout-question"
        onCancel={(event) => {
          event.preventDefault();
          cancelLogout();
        }}
        onClick={(event) => {
          if (event.target === event.currentTarget) cancelLogout();
        }}
      >
        <div className="header-logout-content">
          <h2 id="header-logout-title">Confirm Logout</h2>
          <p id="header-logout-question">Are you sure you want to logout?</p>
          <div className="header-logout-actions">
            <button
              type="button"
              onClick={() => {
                setConfirmLogout(false);
                logoutDialogRef.current?.close();
                onLogout();
              }}
            >
              Yes
            </button>
            <button type="button" autoFocus onClick={cancelLogout}>
              Cancel
            </button>
          </div>
        </div>
      </dialog>
    </header>
  );
}
