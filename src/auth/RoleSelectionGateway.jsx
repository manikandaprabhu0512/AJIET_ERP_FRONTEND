import InstitutionalHeader from "../common/InstitutionalHeader";
import React from "react";
import "./RoleSelectionGateway.css";
import Footer from "../common/Footer";
import {
  GraduationCap,
  Award,
  Building2,
  Landmark,
  ArrowRight,
} from "lucide-react";

export default function RoleSelectionGateway({ onSelectRole }) {


  // Direct Handlers to Navigate to Respective Login Portals
  const handleStudentSelect = () => {
    onSelectRole({
      category: "student",
      subRole: "Student",
      title: "Student Login",
      identifierType: "USN",
      exampleId: "4JK26AB123",
    });
  };

  const handleFacultySelect = () => {
    onSelectRole({
      category: "faculty",
      subRole: "Faculty",
      title: "Faculty Login",
      identifierType: "Staff ID",
      exampleId: "ABCDE12345",
    });
  };

  const handleDeptSelect = () => {
    onSelectRole({
      category: "department",
      subRole: "Department",
      title: "Department Login",
      identifierType: "Staff ID",
      exampleId: "HODCS12345",
    });
  };

  const handleInstSelect = () => {
    onSelectRole({
      category: "institution",
      subRole: "Institutional Staff",
      title: "Institutional Login",
      identifierType: "Staff ID",
      exampleId: "PRIN012345",
    });
  };

  return (
    <div className="erp-gateway-page">
      {/* Subtle ambient lighting for depth */}
      <div className="gateway-ambient-orb orb-top" />
      <div className="gateway-ambient-orb orb-bottom" />

      {/* 1. Official Institutional Masthead Banner */}
      <InstitutionalHeader />

      {/* 3. Central Working Area: 4 Themed 2-Liner Portal Cards */}
      <main className="erp-gateway-main">
        <div className="erp-portals-grid">
          {/* Card 1: Student Portal */}
          <button
            type="button"
            className="portal-nav-btn btn-portal-student"
            onClick={handleStudentSelect}
          >
            <div className="btn-icon-wrapper">
              <GraduationCap size={26} />
            </div>
            <div className="btn-text-content">
              <span className="btn-primary-title">Student</span>
              <span className="btn-action-line">
                Portal <ArrowRight size={18} className="btn-arrow" />
              </span>
            </div>
          </button>

          {/* Card 2: Faculty Portal */}
          <button
            type="button"
            className="portal-nav-btn btn-portal-faculty"
            onClick={handleFacultySelect}
          >
            <div className="btn-icon-wrapper">
              <Award size={26} />
            </div>
            <div className="btn-text-content">
              <span className="btn-primary-title">Faculty</span>
              <span className="btn-action-line">
                Portal <ArrowRight size={18} className="btn-arrow" />
              </span>
            </div>
          </button>

          {/* Card 3: Departmental Portal */}
          <button
            type="button"
            className="portal-nav-btn btn-portal-dept"
            onClick={handleDeptSelect}
          >
            <div className="btn-icon-wrapper">
              <Building2 size={26} />
            </div>
            <div className="btn-text-content">
              <span className="btn-primary-title">Department</span>
              <span className="btn-action-line">
                Portal <ArrowRight size={18} className="btn-arrow" />
              </span>
            </div>
          </button>

          {/* Card 4: Institutional Portal */}
          <button
            type="button"
            className="portal-nav-btn btn-portal-inst"
            onClick={handleInstSelect}
          >
            <div className="btn-icon-wrapper">
              <Landmark size={26} />
            </div>
            <div className="btn-text-content">
              <span className="btn-primary-title">Institutional</span>
              <span className="btn-action-line">
                Portal <ArrowRight size={18} className="btn-arrow" />
              </span>
            </div>
          </button>
        </div>
      </main>

      {/* 4. Official Institutional Universal System Footer */}
      <Footer />
    </div>
  );
}
