import React, { useState, useEffect } from "react";
import "./FacultyDashboard.css";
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
import { getFacultyProfileApi } from "../services/apiService";
import {
  User,
  Users,
  Award,
  Calendar,
  BookOpen,
  GraduationCap,
  ShieldCheck,
  ChevronRight,
  FileText,
  Mail,
} from "lucide-react";

export default function FacultyDashboard({
  onLogout = () => {},
  currentUser = null,
}) {
  const [currentTime, setCurrentTime] = useState("");
  const [currentDate, setCurrentDate] = useState("");

  // Sidebar toggle state (Expanded on desktop, collapsed on mobile)
  const [isSidebarOpen, setIsSidebarOpen] = useState(
    () => window.innerWidth >= 768,
  );

  // Active navigation tab for the seven Faculty Operations links.
  const [activeTab, setActiveTab] = useState("profile");
  const [timetableUploads, setTimetableUploads] = useState({});
  const [timetableSubmissions, setTimetableSubmissions] = useState({});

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
    `${profileData.title} ${profileData.fullName}`.trim();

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

  const showToast = (msg) => {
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
  const profileImage = registeredData?.profilePhotoUrl || getProfileImageSource(registeredData?.photograph);
  const facultySubtitle = [
    profileData.designation,
    profileData.department && `Department of ${profileData.department}`,
    profileData.facultyId && `Faculty ID: ${profileData.facultyId}`,
  ]
    .filter(Boolean)
    .join(" • ");

  return (
    <div className="erp-portal-container">
      {/* 1. Global Institutional Header */}
      <Header
        onLogout={onLogout}
        currentUser={currentUser}
        onToggleSidebar={() => setIsSidebarOpen((prev) => !prev)}
        isSidebarOpen={isSidebarOpen}
        displayName={facultyDisplayName || "Faculty"}
        displaySubtitle={facultySubtitle}
        profilePhotoUrl={profileImage}
        currentDate={currentDate}
        currentTime={currentTime}
      />

      {/* Toast Notification */}
      {notification && (
        <Toast message={notification} type="success" onClose={() => setNotification("")} />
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
          {isSidebarOpen ? (
            <>
              {/* Mini Faculty Badge Card */}
              <div className="sidebar-profile-card">
                <div className="profile-avatar-wrap">
                  <div className="profile-initials-badge">
                    <ProfileAvatar src={profileImage} alt={`${facultyDisplayName || "Faculty"} profile photo`}>
                    {teacherInitials}
                    </ProfileAvatar>
                  </div>
                </div>
                <div className="sidebar-profile-meta">
                  <h3 className="sidebar-profile-name">
                    {facultyDisplayName || "Faculty"}
                  </h3>
                  <span className="sidebar-profile-id">
                    {profileData.facultyId || "ID unavailable"}
                  </span>
                  <span className="sidebar-profile-dept">
                    {profileData.designation ||
                      profileData.department ||
                      "Faculty member"}
                  </span>
                  <span className="sidebar-role-pill">Faculty Member</span>
                </div>
              </div>

              {/* Navigation Menu */}
              <nav className="sidebar-nav-menu">
                <div className="sidebar-menu-heading">Faculty Operations</div>

                {/* 1. Profile */}
                <button
                  type="button"
                  className={`sidebar-nav-item ${activeTab === "profile" ? "active" : ""}`}
                  onClick={() => setActiveTab("profile")}
                >
                  <div className="nav-item-icon-box">
                    <User size={18} />
                  </div>
                  <div className="nav-item-text">
                    <span className="nav-title">Profile</span>
                    <span className="nav-subtitle">
                      Personal &amp; academic profile
                    </span>
                  </div>
                  <ChevronRight size={16} className="nav-item-arrow" />
                </button>

                {/* 2. Achievements */}
                <button
                  type="button"
                  className={`sidebar-nav-item ${activeTab === "achievements" ? "active" : ""}`}
                  onClick={() => setActiveTab("achievements")}
                >
                  <div className="nav-item-icon-box">
                    <Award size={18} />
                  </div>
                  <div className="nav-item-text">
                    <span className="nav-title">Achievements</span>
                    <span className="nav-subtitle">
                      Publications, patents &amp; grants
                    </span>
                  </div>
                  <ChevronRight size={16} className="nav-item-arrow" />
                </button>

                {/* 3. Time Table */}
                <button
                  type="button"
                  className={`sidebar-nav-item ${activeTab === "timetable" ? "active" : ""}`}
                  onClick={() => setActiveTab("timetable")}
                >
                  <div className="nav-item-icon-box">
                    <Calendar size={18} />
                  </div>
                  <div className="nav-item-text">
                    <span className="nav-title">Time Table</span>
                    <span className="nav-subtitle">
                      Upload and view schedules
                    </span>
                  </div>
                  <ChevronRight size={16} className="nav-item-arrow" />
                </button>

                {/* 4. Subject Details */}
                <button
                  type="button"
                  className={`sidebar-nav-item ${activeTab === "courses" ? "active" : ""}`}
                  onClick={() => setActiveTab("courses")}
                >
                  <div className="nav-item-icon-box">
                    <BookOpen size={18} />
                  </div>
                  <div className="nav-item-text">
                    <span className="nav-title">Subject Details</span>
                    <span className="nav-subtitle">
                      Attendance &amp; IA marks
                    </span>
                  </div>
                  <ChevronRight size={16} className="nav-item-arrow" />
                </button>

                {/* 5. Other Responsibilities */}
                <button
                  type="button"
                  className={`sidebar-nav-item ${activeTab === "events" ? "active" : ""}`}
                  onClick={() => setActiveTab("events")}
                >
                  <div className="nav-item-icon-box">
                    <Users size={18} />
                  </div>
                  <div className="nav-item-text">
                    <span className="nav-title">Other Responsibilities</span>
                    <span className="nav-subtitle">
                      Events &amp; student activities
                    </span>
                  </div>
                  <ChevronRight size={16} className="nav-item-arrow" />
                </button>

                {/* 6. Message */}
                <button
                  type="button"
                  className={`sidebar-nav-item ${activeTab === "message" ? "active" : ""}`}
                  onClick={() => setActiveTab("message")}
                >
                  <div className="nav-item-icon-box">
                    <Mail size={18} />
                  </div>
                  <div className="nav-item-text">
                    <span className="nav-title">Message</span>
                    <span className="nav-subtitle">
                      Broadcast to students
                    </span>
                  </div>
                  <ChevronRight size={16} className="nav-item-arrow" />
                </button>

                {/* 7. Leave apply */}
                <button
                  type="button"
                  className={`sidebar-nav-item ${activeTab === "leave" ? "active" : ""}`}
                  onClick={() => setActiveTab("leave")}
                >
                  <div className="nav-item-icon-box">
                    <FileText size={18} />
                  </div>
                  <div className="nav-item-text">
                    <span className="nav-title">Leave apply</span>
                    <span className="nav-subtitle">
                      Submit request for approval
                    </span>
                  </div>
                  <ChevronRight size={16} className="nav-item-arrow" />
                </button>
              </nav>

              {/* Sidebar Footer Note */}
              <div className="sidebar-institutional-note">
                <ShieldCheck size={14} />
                <span>AJIET Faculty Gateway</span>
              </div>
            </>
          ) : (
            /* Collapsed Mini Sidebar */
            <nav className="sidebar-mini-menu">
              <button
                type="button"
                className={`sidebar-mini-item ${activeTab === "profile" ? "active" : ""}`}
                onClick={() => setActiveTab("profile")}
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
                onClick={() => setActiveTab("achievements")}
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
                onClick={() => setActiveTab("timetable")}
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
                onClick={() => setActiveTab("courses")}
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
                onClick={() => setActiveTab("events")}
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
                onClick={() => setActiveTab("message")}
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
                onClick={() => setActiveTab("leave")}
                title="Leave apply"
              >
                <div className="mini-icon-wrap">
                  <FileText size={19} />
                </div>
                <span className="mini-item-label">Leave</span>
              </button>
            </nav>
          )}
        </aside>

        {/* 3. Main Fullscreen Content Panel */}
        <main
          className="erp-portal-main-panel"
          style={{
            padding: activeTab === "profile" ? "1.25rem" : "1.5rem",
          }}
        >
          {/* Top Banner — only rendered on non-profile tabs to keep Faculty Profile clean and single-card focused */}
          {activeTab !== "profile" && (
            <section className="erp-institutional-banner">
              <div className="banner-primary-block">
                <div className="banner-badge-icon">
                  <GraduationCap size={26} />
                </div>
                <div className="banner-details">
                  <div className="banner-tagline">
                    <span>Faculty Academic Portal • 2026-27</span>
                    <span className="banner-tag-sep">•</span>
                    <span>
                      {profileData.department
                        ? `Dept. of ${profileData.department}`
                        : "Faculty Academic Portal"}
                    </span>
                  </div>
                  <h1 className="banner-title">
                    {facultyDisplayName || "Faculty"}
                  </h1>
                  <p className="banner-subtitle">
                    {facultySubtitle || "Faculty academic dashboard"}
                  </p>
                </div>
              </div>

            </section>
          )}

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
              timetableSubmissions={timetableSubmissions}
              setTimetableSubmissions={setTimetableSubmissions}
              showToast={showToast}
            />
          )}

          {activeTab === "message" && (
            <FacultyMessageTab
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
        </main>
      </div>

      {/* 4. Global Institutional Footer */}
      <Footer />
    </div>
  );
}
