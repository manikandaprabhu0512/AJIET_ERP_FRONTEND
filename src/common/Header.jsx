import React, { useState, useEffect, useRef } from "react";
import ProfileAvatar from "./ProfileAvatar";
import "./Header.css";
import ajietLogo from "../assets/ajiet-logo.png";
import {
  Search,
  User,
  LogOut,
  Menu,
  ChevronDown,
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
}) {
  const [searchQuery, setSearchQuery] = useState("");
  const [profileOpen, setProfileOpen] = useState(false);
  const [confirmLogout, setConfirmLogout] = useState(false);
  const profileRef = useRef(null);
  const profileButtonRef = useRef(null);
  const logoutButtonRef = useRef(null);
  const logoutDialogRef = useRef(null);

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

      {/* 2. Center Section: Search Bar matching uploaded UI */}
      {/* <div className="header-search-wrapper">
        <div className="header-search-pill">
          <input
            type="text"
            className="search-text-input"
            placeholder="Search..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
          />
          <button
            type="button"
            className="search-submit-btn"
            aria-label="Search"
          >
            <Search size={18} />
          </button>
        </div>
      </div> */}

      {/* 3. Right Section: Quick Icons | Vertical Break | Profile */}
      <div className="header-right-cluster">
        {/* DateTime Pill (shown only when date/time props are passed) */}
        {currentDate && currentTime && (
          <div className="header-datetime-pill">
            <span className="header-date-part">{currentDate}</span>
            <span className="header-datetime-sep">|</span>
            <span className="header-time-part">{currentTime}</span>
          </div>
        )}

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
