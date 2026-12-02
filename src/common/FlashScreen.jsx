import React, { useEffect, useRef, useState } from "react";
import "./FlashScreen.css";
import ajietLogo from "../assets/ajiet-logo.png";

/**
 * FlashScreen - Animated loading screen before entering Dashboard
 * @param {function} onComplete - Callback invoked when animation finishes
 */
export default function FlashScreen({
  currentUser = null,
  onComplete = () => {},
}) {
  const [progress, setProgress] = useState(15);
  const completionRef = useRef(onComplete);
  useEffect(() => {
    completionRef.current = onComplete;
  }, [onComplete]);

  const roleLabels = {
    student: "student",
    faculty: "faculty",
    hod: "HOD",
    mentor: "mentor",
    class_advisor: "class advisor",
    class_adviser: "class advisor",
    admin: "administrator",
    administrator: "administrator",
  };
  const roleKey = String(currentUser?.role || "")
    .trim()
    .toLowerCase()
    .replace(/[\s-]+/g, "_");
  const role =
    roleLabels[roleKey] ||
    String(currentUser?.subRole || currentUser?.role || "user")
      .replace(/_/g, " ")
      .toLowerCase();
  const name = String(
    currentUser?.name || currentUser?.fullName || currentUser?.username || "",
  ).trim();
  const title = String(currentUser?.title || "").trim();
  const displayName =
    title && name && !/^(?:prof|dr|mr|mrs|ms)\.?\s/i.test(name)
      ? `${title} ${name}`
      : name;
  const statusText =
    progress === 15
      ? `Verifying ${role} credentials...`
      : progress === 45
        ? "Loading institute modules and security policies..."
        : progress === 85
          ? "Initializing AJIET ERP Workspace..."
          : displayName
            ? `Welcome, ${displayName}!`
            : "Welcome!";

  useEffect(() => {
    const timer1 = setTimeout(() => {
      setProgress(45);
    }, 500);

    const timer2 = setTimeout(() => {
      setProgress(85);
    }, 1100);

    const timer3 = setTimeout(() => {
      setProgress(100);
    }, 1700);

    const timer4 = setTimeout(() => {
      completionRef.current();
    }, 2200);

    return () => {
      clearTimeout(timer1);
      clearTimeout(timer2);
      clearTimeout(timer3);
      clearTimeout(timer4);
    };
  }, []);

  return (
    <div className="flash-screen-container">
      <div className="flash-screen-content">
        {/* Pulsing Logo with Glow */}
        <div className="flash-logo-wrapper">
          <div className="glow-ring glow-ring-1"></div>
          <div className="glow-ring glow-ring-2"></div>
          <img src={ajietLogo} alt="AJIET Logo" className="flash-logo-img" />
        </div>

        <h1 className="flash-title">AJIET</h1>
        <p className="flash-subtitle">ERP Software</p>

        {/* Progress Bar */}
        <div className="flash-progress-bar-track">
          <div
            className="flash-progress-bar-fill"
            style={{ width: `${progress}%` }}
          ></div>
        </div>

        {/* Animated Loading Text */}
        <div className="flash-status-row">
          <div className="spinner-dots">
            <span></span>
            <span></span>
            <span></span>
          </div>
          <span className="flash-status-text">{statusText}</span>
        </div>
      </div>
    </div>
  );
}
