import React, { useState, useEffect } from "react";
import "./FacultyDashboard.css";
import "./FacultyWorkspace.css";
import ajietLogo from "../assets/ajiet-logo.png";
import Header from "../common/Header";
import Toast from "../common/Toast";
import ProfileAvatar from "../common/ProfileAvatar";
import Footer from "../common/Footer";
import FacultyProfileTab, {
  getProfileImageSource,
} from "./faculty/tabs/FacultyProfileTab";
import FacultyAchievementsTab from "./faculty/tabs/FacultyAchievementsTab";
import FacultyTimetableTab from "./faculty/tabs/FacultyTimetableTab";
import FacultyMessageTab from "./faculty/tabs/FacultyMessageTab";
import FacultyLeaveTab from "./faculty/tabs/FacultyLeaveTab";
import FacultyEventsTab from "./faculty/tabs/FacultyEventsTab";
import FacultySubjectDetailsTab from "./faculty/tabs/FacultySubjectDetailsTab";
import FacultyReportsTab from "./faculty/tabs/FacultyReportsTab";
import FacultySettingsTab from "./faculty/tabs/FacultySettingsTab";
import {
  getFacultyProfileApi,
  getLessonPlanNotificationsApi,
  readLessonPlanNotificationApi,
} from "../services/apiService";
import {
  User,
  Users,
  Award,
  Calendar,
  BookOpen,
  FileSpreadsheet,
  GraduationCap,
  ShieldCheck,
  ChevronRight,
  FileText,
  Mail,
  Settings,
  X,
} from "lucide-react";

export default function FacultyDashboard({
  onLogout = () => {},
  currentUser = null,
}) {
  const [currentTime, setCurrentTime] = useState("");
  const [currentDate, setCurrentDate] = useState("");

  // Sidebar toggle state (Expanded on desktop, collapsed on mobile)
  const [isSidebarOpen, setIsSidebarOpen] = useState(
    () => window.innerWidth > 768,
  );

  const selectFacultyTab = (tab) => {
    setActiveTab(tab);
    if (window.matchMedia("(max-width: 768px)").matches)
      setIsSidebarOpen(false);
  };

  useEffect(() => {
    const media = window.matchMedia("(max-width: 768px)");
    const syncSidebar = () => setIsSidebarOpen(!media.matches);
    media.addEventListener("change", syncSidebar);
    return () => media.removeEventListener("change", syncSidebar);
  }, []);

  useEffect(() => {
    if (!isSidebarOpen) return;
    const closeDrawer = (event) => {
      if (
        event.key === "Escape" &&
        window.matchMedia("(max-width: 768px)").matches
      )
        setIsSidebarOpen(false);
    };
    document.addEventListener("keydown", closeDrawer);
    return () => document.removeEventListener("keydown", closeDrawer);
  }, [isSidebarOpen]);

  // Active navigation tab for the Faculty Operations links.
  const [activeTab, setActiveTab] = useState("profile");
  const [settingsSubTab, setSettingsSubTab] = useState("profile");
  const [timetableUploads, setTimetableUploads] = useState({});

  const openFacultySettings = (subTab = "profile") => {
    setSettingsSubTab(subTab);
    selectFacultyTab("settings");
  };

  const handleFacultyProfileUpdated = (updatedProfile) => {
    if (updatedProfile && typeof updatedProfile === "object") {
      setRegisteredData(updatedProfile);
    }
    selectFacultyTab("profile");
  };

  // Faculty Profile state
  const [registeredData, setRegisteredData] = useState(null);
  const [profileLoading, setProfileLoading] = useState(true);
  const [profileError, setProfileError] = useState("");
  const authToken =
    currentUser?.token || localStorage.getItem("ajiet_auth_token");
  const profileData = {
    title: registeredData?.title || "",
    fullName:
      registeredData?.fullName ||
      currentUser?.name ||
      currentUser?.username ||
      "",
    facultyId: registeredData?.facultyId || currentUser?.username || "",
    department: registeredData?.department || currentUser?.deptName || "",
    designation: registeredData?.designation || currentUser?.designation || "",
  };
  const facultyDisplayName =
    profileData.title &&
    !profileData.fullName
      .toLowerCase()
      .startsWith(profileData.title.toLowerCase())
      ? `${profileData.title} ${profileData.fullName}`.trim()
      : profileData.fullName;

  const [eventsList, setEventsList] = useState([
    {
      id: 1,
      academicYear: "2026-27",
      title:
        "National Conference on Emerging Trends in VLSI & Embedded Systems (NCETVES-26)",
      category: "Conference",
      role: "Convenor",
      sponsor: "VTU & AICTE",
      grant: "₹ 1,50,000",
      dates: "15-16 Oct 2026",
      participants: 140,
      status: "Completed",
    },
    {
      id: 2,
      academicYear: "2026-27",
      title:
        '5-Day National Faculty Development Program on "AI & Machine Learning in Signal Processing"',
      category: "FDP",
      role: "Program Coordinator",
      sponsor: "IEEE Bangalore Section & AJIET",
      grant: "₹ 75,000",
      dates: "22-26 Jul 2026",
      participants: 65,
      status: "Completed",
    },
    {
      id: 3,
      academicYear: "2025-26",
      title: "Hands-on Workshop on ARM Cortex Microcontrollers & RTOS for IoT",
      category: "Workshop",
      role: "Event Lead",
      sponsor: "AJIET Robotics & IoT Club",
      grant: "Institutional",
      dates: "14 Mar 2026",
      participants: 90,
      status: "Completed",
    },
    {
      id: 4,
      academicYear: "2026-27",
      title:
        'State-Level Technical Symposium & Project Exhibition "Technovate 2026"',
      category: "Technical Activity",
      role: "Faculty Co-Convenor",
      sponsor: "Department of ECE",
      grant: "₹ 50,000",
      dates: "28 Nov 2026",
      participants: 220,
      status: "Upcoming",
    },
  ]);

  const [notification, setNotification] = useState("");
  const [notificationType, setNotificationType] = useState("success");

  // Live institutional clock
  useEffect(() => {
    const updateDateTime = () => {
      const now = new Date();
      const day = String(now.getDate()).padStart(2, "0");
      const month = String(now.getMonth() + 1).padStart(2, "0");
      const year = now.getFullYear();
      setCurrentDate(`${day}-${month}-${year}`);

      let hours = now.getHours();
      const minutes = String(now.getMinutes()).padStart(2, "0");
      const seconds = String(now.getSeconds()).padStart(2, "0");
      const ampm = hours >= 12 ? "PM" : "AM";
      hours = hours % 12;
      hours = hours ? hours : 12;
      const formattedHours = String(hours).padStart(2, "0");
      setCurrentTime(`${formattedHours}:${minutes}:${seconds} ${ampm}`);
    };

    updateDateTime();
    const timer = setInterval(updateDateTime, 1000);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    let isCurrent = true;
    if (!authToken) {
      setProfileLoading(false);
      return () => {
        isCurrent = false;
      };
    }

    getFacultyProfileApi(authToken)
      .then((profile) => {
        if (!profile || typeof profile !== "object") {
          throw new Error(
            "Faculty profile data was not returned by the server.",
          );
        }
        if (isCurrent) {
          setRegisteredData(profile);
          setProfileError("");
        }
      })
      .catch((error) => {
        console.error("Faculty profile load failed:", error);
        if (isCurrent)
          setProfileError(error.message || "Unable to load faculty profile.");
      })
      .finally(() => {
        if (isCurrent) setProfileLoading(false);
      });

    return () => {
      isCurrent = false;
    };
  }, [authToken]);

  const [approvalNotifications, setApprovalNotifications] = useState([]);
  const [approvalUnread, setApprovalUnread] = useState(0);
  const [lessonNotificationTarget, setLessonNotificationTarget] =
    useState(null);
  useEffect(() => {
    if (!authToken) return undefined;
    const controller = new AbortController();
    const seen = new Set();
    let fetching = false;
    async function refreshApprovals() {
      if (fetching || controller.signal.aborted) return;
      fetching = true;
      try {
        const data = await getLessonPlanNotificationsApi(
          authToken,
          controller.signal,
        );
        if (controller.signal.aborted) return;
        setApprovalNotifications(data.notifications);
        setApprovalUnread(data.unreadCount);
        const fresh = data.notifications.find(
          (item) => !item.readAt && !seen.has(item.id),
        );
        data.notifications.forEach((item) => seen.add(item.id));
        if (fresh) {
          setNotificationType(
            fresh.decision === "Rejected" ? "error" : "success",
          );
          setNotification(
            `${fresh.context.subjectCode}: ${fresh.context.documentType === "CIS" ? "CIS" : "Lesson plan"} ${fresh.decision.toLowerCase()}. HOD remarks: ${fresh.remarks}`,
          );
        }
      } catch {
        /* Keep the previous notifications available during temporary network failures. */
      } finally {
        fetching = false;
      }
    }
    refreshApprovals();
    const timer = setInterval(refreshApprovals, 20000);
    window.addEventListener("focus", refreshApprovals);
    return () => {
      controller.abort();
      clearInterval(timer);
      window.removeEventListener("focus", refreshApprovals);
    };
  }, [authToken]);
  async function openApprovalNotification(item) {
    setLessonNotificationTarget({ ...item.context, notificationId: item.id });
    selectFacultyTab("courses");
    try {
      await readLessonPlanNotificationApi(authToken, item.id);
      const data = await getLessonPlanNotificationsApi(authToken);
      setApprovalNotifications(data.notifications);
      setApprovalUnread(data.unreadCount);
    } catch (error) {
      setNotificationType("error");
      setNotification(error.message);
    }
  }

  const showToast = (msg) => {
    setNotificationType("success");
    setNotification(msg);
  };

  const teacherInitials =
    (facultyDisplayName || "Faculty")
      .replace("Dr.", "")
      .replace("Prof.", "")
      .trim()
      .split(" ")
      .filter(Boolean)
      .map((n) => n[0])
      .slice(0, 2)
      .join("")
      .toUpperCase() || "FA";
  const profileImage =
    registeredData?.profilePhotoUrl ||
    getProfileImageSource(registeredData?.photograph);
  const facultySubtitle = [
    profileData.designation,
    profileData.department && `Department of ${profileData.department}`,
    profileData.facultyId && `Faculty ID: ${profileData.facultyId}`,
  ]
    .filter(Boolean)
    .join(" • ");

  return (
    <div className="erp-portal-container faculty-workspace-container">
      {/* 1. Global Institutional Header */}
      <Header
        showBrand={false}
        showMobileLogo
        workspaceLabel="FACULTY WORKSPACE"
        workspaceTitle={
          {
            profile: "My Profile",
            achievements: "Achievements",
            timetable: "Time Table",
            courses: "Subject Details",
            events: "Other Responsibilities",
            message: "Messages",
            leave: "Leave Requests",
            reports: "Reports",
            settings: "Settings",
          }[activeTab]
        }
        onLogout={onLogout}
        currentUser={currentUser}
        onToggleSidebar={() => setIsSidebarOpen((prev) => !prev)}
        isSidebarOpen={isSidebarOpen}
        displayName={facultyDisplayName || "Faculty"}
        displaySubtitle={facultySubtitle}
        profilePhotoUrl={profileImage}
        currentDate={currentDate}
        currentTime={currentTime}
        onHomeClick={() => setActiveTab("profile")}
        notificationCount={approvalUnread}
        notifications={approvalNotifications.map((item) => ({
          id: `lesson-${item.id}`,
          title: `${item.context.subjectCode}: ${item.context.documentType === "CIS" ? "CIS" : "Lesson plan"} ${item.decision.toLowerCase()}`,
          description: `${item.context.academicYear} ? ${item.context.section} ? ${item.context.sessionType} ? ${item.remarks}`,
          time: new Date(item.createdAt).toLocaleString("en-IN"),
          onClick: () => openApprovalNotification(item),
        }))}
        searchPlaceholder="Search faculty workspace..."
        searchItems={[
          {
            id: "profile",
            label: "My Profile",
            category: "Profile",
            onSelect: () => setActiveTab("profile"),
          },
          {
            id: "achievements",
            label: "Achievements",
            category: "Portfolio",
            onSelect: () => setActiveTab("achievements"),
          },
          {
            id: "timetable",
            label: "Time Table",
            category: "Schedule",
            onSelect: () => setActiveTab("timetable"),
          },
          {
            id: "courses",
            label: "Subject Details",
            category: "Academics",
            onSelect: () => setActiveTab("courses"),
          },
          {
            id: "events",
            label: "Other Responsibilities",
            category: "Events",
            onSelect: () => setActiveTab("events"),
          },
          {
            id: "message",
            label: "Messages",
            category: "Communication",
            onSelect: () => setActiveTab("message"),
          },
          {
            id: "leave",
            label: "Leave Requests",
            category: "Leave",
            onSelect: () => setActiveTab("leave"),
          },
          {
            id: "reports",
            label: "Report",
            category: "Reports",
            onSelect: () => setActiveTab("reports"),
          },
          {
            id: "settings",
            label: "Settings",
            category: "Account",
            onSelect: () => openFacultySettings("profile"),
          },
        ]}
      />

      {/* Toast Notification */}
      {notification && (
        <Toast
          message={notification}
          type={notificationType}
          onClose={() => setNotification("")}
        />
      )}

      {/* 2. Fullscreen Docked Workspace */}
      <div
        className={`erp-portal-workspace ${isSidebarOpen ? "sidebar-expanded" : "sidebar-collapsed"}`}
      >
        {/* Mobile backdrop */}
        {isSidebarOpen && (
          <div
            className="sidebar-mobile-overlay"
            onClick={() => setIsSidebarOpen(false)}
            aria-hidden="true"
          />
        )}

        {/* Docked YouTube-Style Sidebar */}
        <aside
          className={`erp-portal-sidebar ${isSidebarOpen ? "sidebar-open" : "sidebar-mini"}`}
        >
          <div className="faculty-sidebar-brand">
            <img src={ajietLogo} alt="AJIET Emblem" />
            {isSidebarOpen && (
              <div className="faculty-sidebar-brand-name">
                <strong>AJIET</strong>
                <span>ERP SOFTWARE</span>
              </div>
            )}
            <button
              type="button"
              className="faculty-sidebar-close"
              aria-label="Close navigation"
              onClick={() => setIsSidebarOpen(false)}
            >
              <X size={20} />
            </button>
          </div>
          <div className="faculty-sidebar-scroll">
            {isSidebarOpen ? (
              <>
                {/* Navigation Menu */}
                <nav
                  className="sidebar-nav-menu"
                  aria-label="Faculty navigation"
                >
                  {/* 1. Profile */}
                  <button
                    type="button"
                    className={`sidebar-nav-item ${activeTab === "profile" ? "active" : ""}`}
                    aria-current={activeTab === "profile" ? "page" : undefined}
                    onClick={() => selectFacultyTab("profile")}
                    aria-label="Profile"
                  >
                    <div className="nav-item-icon-box">
                      <User size={18} />
                    </div>
                    <div className="nav-item-text">
                      <span className="nav-title">Profile</span>
                    </div>
                  </button>

                  {/* 2. Achievements */}
                  <button
                    type="button"
                    className={`sidebar-nav-item ${activeTab === "achievements" ? "active" : ""}`}
                    aria-current={
                      activeTab === "achievements" ? "page" : undefined
                    }
                    onClick={() => selectFacultyTab("achievements")}
                    aria-label="Achievements"
                  >
                    <div className="nav-item-icon-box">
                      <Award size={18} />
                    </div>
                    <div className="nav-item-text">
                      <span className="nav-title">Achievements</span>
                    </div>
                  </button>

                  {/* 3. Time Table */}
                  <button
                    type="button"
                    className={`sidebar-nav-item ${activeTab === "timetable" ? "active" : ""}`}
                    aria-current={
                      activeTab === "timetable" ? "page" : undefined
                    }
                    onClick={() => selectFacultyTab("timetable")}
                    aria-label="Time Table"
                  >
                    <div className="nav-item-icon-box">
                      <Calendar size={18} />
                    </div>
                    <div className="nav-item-text">
                      <span className="nav-title">Time Table</span>
                    </div>
                  </button>

                  {/* 4. Subject Details */}
                  <button
                    type="button"
                    className={`sidebar-nav-item ${activeTab === "courses" ? "active" : ""}`}
                    aria-current={activeTab === "courses" ? "page" : undefined}
                    onClick={() => selectFacultyTab("courses")}
                    aria-label="Subject Details"
                  >
                    <div className="nav-item-icon-box">
                      <BookOpen size={18} />
                    </div>
                    <div className="nav-item-text">
                      <span className="nav-title">Subject Details</span>
                    </div>
                  </button>

                  {/* 5. Other Responsibilities */}
                  <button
                    type="button"
                    className={`sidebar-nav-item ${activeTab === "events" ? "active" : ""}`}
                    aria-current={activeTab === "events" ? "page" : undefined}
                    onClick={() => selectFacultyTab("events")}
                    aria-label="Other Responsibilities"
                  >
                    <div className="nav-item-icon-box">
                      <Users size={18} />
                    </div>
                    <div className="nav-item-text">
                      <span className="nav-title">Other Responsibilities</span>
                    </div>
                  </button>

                  {/* 6. Message */}
                  <button
                    type="button"
                    className={`sidebar-nav-item ${activeTab === "message" ? "active" : ""}`}
                    aria-current={activeTab === "message" ? "page" : undefined}
                    onClick={() => selectFacultyTab("message")}
                    aria-label="Messages"
                  >
                    <div className="nav-item-icon-box">
                      <Mail size={18} />
                    </div>
                    <div className="nav-item-text">
                      <span className="nav-title">Message</span>
                    </div>
                  </button>

                  {/* 7. Leave apply */}
                  <button
                    type="button"
                    className={`sidebar-nav-item ${activeTab === "leave" ? "active" : ""}`}
                    aria-current={activeTab === "leave" ? "page" : undefined}
                    onClick={() => selectFacultyTab("leave")}
                    aria-label="Leave Requests"
                  >
                    <div className="nav-item-icon-box">
                      <FileText size={18} />
                    </div>
                    <div className="nav-item-text">
                      <span className="nav-title">Leave apply</span>
                    </div>
                  </button>

                  {/* 8. Report */}
                  <button
                    type="button"
                    className={`sidebar-nav-item ${activeTab === "reports" ? "active" : ""}`}
                    aria-current={activeTab === "reports" ? "page" : undefined}
                    onClick={() => selectFacultyTab("reports")}
                    aria-label="Report"
                  >
                    <div className="nav-item-icon-box">
                      <FileSpreadsheet size={18} />
                    </div>
                    <div className="nav-item-text">
                      <span className="nav-title">Report</span>
                    </div>
                  </button>
                </nav>

                <div className="faculty-sidebar-bottom">
                  <button
                    type="button"
                    className={`sidebar-nav-item ${activeTab === "settings" ? "active" : ""}`}
                    aria-current={activeTab === "settings" ? "page" : undefined}
                    onClick={() => openFacultySettings("profile")}
                    aria-label="Settings"
                  >
                    <div className="nav-item-icon-box">
                      <Settings size={18} />
                    </div>
                    <div className="nav-item-text">
                      <span className="nav-title">Settings</span>
                    </div>
                  </button>
                </div>

                {/* Sidebar Footer Note */}
                {/* <div className="sidebar-institutional-note">
                  <ShieldCheck size={14} />
                  <span>AJIET Faculty Gateway</span>
                </div> */}
              </>
            ) : (
              /* Collapsed Mini Sidebar */
              <nav
                className="sidebar-mini-menu"
                aria-label="Faculty navigation"
              >
                <button
                  type="button"
                  className={`sidebar-mini-item ${activeTab === "profile" ? "active" : ""}`}
                  aria-current={activeTab === "profile" ? "page" : undefined}
                  onClick={() => selectFacultyTab("profile")}
                  aria-label="Profile"
                  title="Profile"
                >
                  <div className="mini-icon-wrap">
                    <User size={19} />
                  </div>
                  <span className="mini-item-label">Profile</span>
                </button>

                <button
                  type="button"
                  className={`sidebar-mini-item ${activeTab === "achievements" ? "active" : ""}`}
                  aria-current={
                    activeTab === "achievements" ? "page" : undefined
                  }
                  onClick={() => selectFacultyTab("achievements")}
                  aria-label="Achievements"
                  title="Achievements"
                >
                  <div className="mini-icon-wrap">
                    <Award size={19} />
                  </div>
                  <span className="mini-item-label">Achievements</span>
                </button>

                <button
                  type="button"
                  className={`sidebar-mini-item ${activeTab === "timetable" ? "active" : ""}`}
                  aria-current={activeTab === "timetable" ? "page" : undefined}
                  onClick={() => selectFacultyTab("timetable")}
                  aria-label="Time Table"
                  title="Time Table"
                >
                  <div className="mini-icon-wrap">
                    <Calendar size={19} />
                  </div>
                  <span className="mini-item-label">Time Table</span>
                </button>

                <button
                  type="button"
                  className={`sidebar-mini-item ${activeTab === "courses" ? "active" : ""}`}
                  aria-current={activeTab === "courses" ? "page" : undefined}
                  onClick={() => selectFacultyTab("courses")}
                  aria-label="Subject Details"
                  title="Subject Details"
                >
                  <div className="mini-icon-wrap">
                    <BookOpen size={19} />
                  </div>
                  <span className="mini-item-label">Subjects</span>
                </button>

                <button
                  type="button"
                  className={`sidebar-mini-item ${activeTab === "events" ? "active" : ""}`}
                  aria-current={activeTab === "events" ? "page" : undefined}
                  onClick={() => selectFacultyTab("events")}
                  aria-label="Other Responsibilities"
                  title="Other Responsibilities"
                >
                  <div className="mini-icon-wrap">
                    <Users size={19} />
                  </div>
                  <span className="mini-item-label">Activities</span>
                </button>

                <button
                  type="button"
                  className={`sidebar-mini-item ${activeTab === "message" ? "active" : ""}`}
                  aria-current={activeTab === "message" ? "page" : undefined}
                  onClick={() => selectFacultyTab("message")}
                  aria-label="Messages"
                  title="Message"
                >
                  <div className="mini-icon-wrap">
                    <Mail size={19} />
                  </div>
                  <span className="mini-item-label">Message</span>
                </button>

                <button
                  type="button"
                  className={`sidebar-mini-item ${activeTab === "leave" ? "active" : ""}`}
                  aria-current={activeTab === "leave" ? "page" : undefined}
                  onClick={() => selectFacultyTab("leave")}
                  aria-label="Leave Requests"
                  title="Leave apply"
                >
                  <div className="mini-icon-wrap">
                    <FileText size={19} />
                  </div>
                  <span className="mini-item-label">Leave</span>
                </button>

                <button
                  type="button"
                  className={`sidebar-mini-item ${activeTab === "reports" ? "active" : ""}`}
                  aria-current={activeTab === "reports" ? "page" : undefined}
                  onClick={() => selectFacultyTab("reports")}
                  aria-label="Report"
                  title="Report"
                >
                  <div className="mini-icon-wrap">
                    <FileSpreadsheet size={19} />
                  </div>
                  <span className="mini-item-label">Report</span>
                </button>
              </nav>
            )}
            {!isSidebarOpen && (
              <div className="faculty-sidebar-bottom is-mini">
                <button
                  type="button"
                  className={`sidebar-mini-item ${activeTab === "settings" ? "active" : ""}`}
                  aria-current={activeTab === "settings" ? "page" : undefined}
                  onClick={() => openFacultySettings("profile")}
                  aria-label="Settings"
                  title="Settings"
                >
                  <div className="mini-icon-wrap">
                    <Settings size={19} />
                  </div>
                  <span className="mini-item-label">Settings</span>
                </button>
              </div>
            )}
          </div>
        </aside>

        {/* 3. Main Fullscreen Content Panel */}
        <main
          className="erp-portal-main-panel"
          style={{
            padding: activeTab === "profile" ? "1.25rem 1.5rem" : "1.5rem",
          }}
        >
          {activeTab === "profile" && (
            <FacultyProfileTab
              authToken={authToken}
              profileLoading={profileLoading}
              profileError={profileError}
              registeredData={registeredData}
              profileData={profileData}
              facultyDisplayName={facultyDisplayName}
              profileImage={profileImage}
              teacherInitials={teacherInitials}
              onEditProfile={() => openFacultySettings("profile")}
              onChangePassword={() => openFacultySettings("password")}
            />
          )}

          {/* ============================================================ */}
          {/* VIEW 2: ACHIEVEMENTS (WITH 8 DROPDOWN SUB-MODULES) */}
          {/* ============================================================ */}
          {activeTab === "achievements" && (
            <FacultyAchievementsTab
              authToken={authToken}
              profileLoading={profileLoading}
              profileData={profileData}
              registeredData={registeredData}
              currentUser={currentUser}
              facultyDisplayName={facultyDisplayName}
              profileImage={profileImage}
              teacherInitials={teacherInitials}
              showToast={showToast}
            />
          )}

          {/* ============================================================ */}
          {/* VIEW 3: OTHER RESPONSIBILITIES (EVENTS) */}
          {/* ============================================================ */}
          {activeTab === "events" && (
            <FacultyEventsTab
              eventsList={eventsList}
              setEventsList={setEventsList}
              showToast={showToast}
            />
          )}

          {/* ============================================================ */}
          {/* VIEW 4: SUBJECT DETAILS */}
          {/* ============================================================ */}
          {activeTab === "courses" && (
            <FacultySubjectDetailsTab
              initialSelection={lessonNotificationTarget}
              authToken={authToken}
              profileLoading={profileLoading}
              facultyId={profileData.facultyId}
              showToast={showToast}
            />
          )}

          {activeTab === "timetable" && (
            <FacultyTimetableTab
              timetableUploads={timetableUploads}
              setTimetableUploads={setTimetableUploads}
              authToken={authToken}
              showToast={showToast}
            />
          )}

          {activeTab === "message" && (
            <FacultyMessageTab
              authToken={authToken}
              profileData={profileData}
              facultyDisplayName={facultyDisplayName}
              showToast={showToast}
            />
          )}

          {activeTab === "leave" && (
            <FacultyLeaveTab
              profileData={profileData}
              facultyDisplayName={facultyDisplayName}
              showToast={showToast}
            />
          )}

          {activeTab === "reports" && (
            <FacultyReportsTab
              authToken={authToken}
              profileLoading={profileLoading}
              profileData={profileData}
              currentUser={currentUser}
              showToast={showToast}
            />
          )}

          {activeTab === "settings" && (
            <FacultySettingsTab
              key={`${registeredData?.facultyId || "fac"}-${settingsSubTab}`}
              authToken={authToken}
              registeredData={registeredData}
              profileData={profileData}
              profileImage={profileImage}
              teacherInitials={teacherInitials}
              initialSubTab={settingsSubTab}
              onProfileUpdated={handleFacultyProfileUpdated}
              onBackToProfile={() => selectFacultyTab("profile")}
              showToast={showToast}
            />
          )}
        </main>
      </div>
      <Footer />
    </div>
  );
}
