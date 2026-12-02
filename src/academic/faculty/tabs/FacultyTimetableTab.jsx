import React, { useState } from "react";
import { Check, Eye } from "lucide-react";

export default function FacultyTimetableTab({
  timetableUploads,
  setTimetableUploads,
  timetableSubmissions,
  setTimetableSubmissions,
  showToast,
}) {
  const [timetableAcademicYear, setTimetableAcademicYear] = useState("2026-27");
  const [timetableSemester, setTimetableSemester] = useState("Odd");

  const timetableKey = `${timetableAcademicYear}-${timetableSemester}`;
  const selectedTimetableFile = timetableUploads[timetableKey];
  const isTimetableSubmitted = Boolean(timetableSubmissions[timetableKey]);

  const handleTimetableUpload = (event) => {
    const file = event.target.files?.[0];
    if (!file) return;

    setTimetableUploads((prev) => ({
      ...prev,
      [timetableKey]: file,
    }));
    setTimetableSubmissions((prev) => ({
      ...prev,
      [timetableKey]: false,
    }));
    event.target.value = "";
    showToast(
      `Time table uploaded for ${timetableAcademicYear} (${timetableSemester} Semester).`,
    );
  };

  const handleSubmitTimetable = () => {
    if (!selectedTimetableFile) {
      showToast("Upload a timetable before submitting.");
      return;
    }

    setTimetableSubmissions((prev) => ({
      ...prev,
      [timetableKey]: true,
    }));
    showToast(
      `Time table submitted for ${timetableAcademicYear} (${timetableSemester} Semester).`,
    );
  };

  const handleViewTimetable = () => {
    if (!selectedTimetableFile) return;

    const fileUrl = URL.createObjectURL(selectedTimetableFile);
    const previewLink = document.createElement("a");
    previewLink.href = fileUrl;
    previewLink.target = "_blank";
    previewLink.rel = "noopener noreferrer";
    previewLink.click();
    window.setTimeout(() => URL.revokeObjectURL(fileUrl), 60000);
  };

  return (
    <section className="erp-card-container timetable-card">
      <div className="erp-card-toolbar">
        <div>
          <h2 className="toolbar-heading">Time Table</h2>
          <p className="toolbar-subheading">
            Select an academic year and semester to upload or view its timetable.
          </p>
        </div>
      </div>

      <div className="timetable-form">
        <div className="timetable-controls">
          <div className="pub-form-field">
            <label
              className="pub-field-label"
              htmlFor="timetable-academic-year"
            >
              Academic Year
            </label>
            <select
              id="timetable-academic-year"
              className="pub-form-input pub-form-select"
              value={timetableAcademicYear}
              onChange={(event) => setTimetableAcademicYear(event.target.value)}
            >
              <option value="2026-27">2026-27</option>
              <option value="2025-26">2025-26</option>
              <option value="2024-25">2024-25</option>
              <option value="2023-24">2023-24</option>
            </select>
          </div>

          <div className="pub-form-field">
            <label className="pub-field-label" htmlFor="timetable-semester">
              Semester
            </label>
            <select
              id="timetable-semester"
              className="pub-form-input pub-form-select"
              value={timetableSemester}
              onChange={(event) => setTimetableSemester(event.target.value)}
            >
              <option value="Odd">Odd</option>
              <option value="Even">Even</option>
            </select>
          </div>

          <div className="pub-form-field timetable-upload-field">
            <label className="pub-field-label" htmlFor="timetable-file">
              Upload Time Table
            </label>
            <input
              id="timetable-file"
              className="pub-form-input"
              type="file"
              accept=".pdf,.png,.jpg,.jpeg"
              onChange={handleTimetableUpload}
            />
          </div>
        </div>

        <div className="timetable-actions">
          <p className="timetable-file-status" aria-live="polite">
            {selectedTimetableFile
              ? `Uploaded: ${selectedTimetableFile.name}`
              : "No timetable uploaded for this academic year and semester."}
            {isTimetableSubmitted && (
              <span className="timetable-submitted-status">Submitted</span>
            )}
          </p>
          <div className="timetable-action-buttons">
            <button
              type="button"
              className="btn-secondary-action"
              onClick={handleViewTimetable}
              disabled={!selectedTimetableFile}
            >
              <Eye size={14} />
              <span>View</span>
            </button>
            <button
              type="button"
              className="btn-primary-action"
              onClick={handleSubmitTimetable}
              disabled={!selectedTimetableFile || isTimetableSubmitted}
            >
              <Check size={14} />
              <span>{isTimetableSubmitted ? "Submitted" : "Submit"}</span>
            </button>
          </div>
        </div>
      </div>
    </section>
  );
}
