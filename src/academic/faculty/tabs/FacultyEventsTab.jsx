import React, { useState } from "react";
import { Eye, Plus, ShieldCheck, X } from "lucide-react";
import { DEPARTMENTS } from "../../../data/departments";

const ACADEMIC_YEAR_OPTIONS = ["2026-27", "2025-26", "2024-25", "2023-24"];

const EVENT_TYPE_OPTIONS = [
  "Workshop",
  "Tech Talk",
  "Conference",
  "FDP",
  "Technical Activity",
  "Cultural Activity",
  "Sports",
  "NSS",
  "Club Activity",
  "Others",
];

export default function FacultyEventsTab({
  eventsList,
  setEventsList,
  showToast,
}) {
  const [eventAcademicYearFilter, setEventAcademicYearFilter] = useState("All");
  const [eventFilter, setEventFilter] = useState("All");
  const [showAddEventForm, setShowAddEventForm] = useState(false);
  const [eventViewRecord, setEventViewRecord] = useState(null);
  const [newEvent, setNewEvent] = useState({
    academicYear: "2026-27",
    title: "",
    category: "Others",
    programDate: "",
    resourcePersonDetails: "",
    organizingDepartment: "",
    associatedDepartment: "",
    studentCount: "",
    facultyCount: "",
    externalParticipantCount: "",
    poMapping: "",
    coordinators: "",
    expenditure: "",
    socialMediaLink: "",
    reportFile: null,
    status: "Completed",
  });

  const handleViewEventReport = () => {
    if (!eventViewRecord?.reportFile) return;

    const fileUrl = URL.createObjectURL(eventViewRecord.reportFile);
    const previewLink = document.createElement("a");
    previewLink.href = fileUrl;
    previewLink.target = "_blank";
    previewLink.rel = "noopener noreferrer";
    previewLink.click();
    window.setTimeout(() => URL.revokeObjectURL(fileUrl), 60000);
  };

  const handleCreateEvent = (e) => {
    e.preventDefault();
    if (!newEvent.title.trim()) return;
    const participants =
      Number(newEvent.studentCount || 0) +
      Number(newEvent.facultyCount || 0) +
      Number(newEvent.externalParticipantCount || 0);
    const item = {
      id: Date.now(),
      academicYear: newEvent.academicYear,
      title: newEvent.title,
      category: newEvent.category,
      role: newEvent.coordinators,
      sponsor: newEvent.organizingDepartment,
      grant: newEvent.expenditure || "N/A",
      dates: newEvent.programDate,
      participants,
      resourcePersonDetails: newEvent.resourcePersonDetails,
      organizingDepartment: newEvent.organizingDepartment,
      associatedDepartment: newEvent.associatedDepartment,
      studentCount: Number(newEvent.studentCount || 0),
      facultyCount: Number(newEvent.facultyCount || 0),
      externalParticipantCount: Number(newEvent.externalParticipantCount || 0),
      poMapping: newEvent.poMapping,
      coordinators: newEvent.coordinators,
      expenditure: newEvent.expenditure,
      socialMediaLink: newEvent.socialMediaLink,
      reportFile: newEvent.reportFile,
      reportFileName: newEvent.reportFile?.name || "",
      status: newEvent.status,
    };
    setEventsList((prev) => [item, ...prev]);
    setShowAddEventForm(false);
    setNewEvent({
      academicYear: "2026-27",
      title: "",
      category: "Others",
      programDate: "",
      resourcePersonDetails: "",
      organizingDepartment: "",
      associatedDepartment: "",
      studentCount: "",
      facultyCount: "",
      externalParticipantCount: "",
      poMapping: "",
      coordinators: "",
      expenditure: "",
      socialMediaLink: "",
      reportFile: null,
      status: "Completed",
    });
    showToast("Event registered successfully in institutional records!");
  };

  const filteredEvents = eventsList.filter((ev) => {
    const matchesYear =
      eventAcademicYearFilter === "All" ||
      ev.academicYear === eventAcademicYearFilter;
    const matchesCategory =
      eventFilter === "All" || ev.category === eventFilter;
    return matchesYear && matchesCategory;
  });

  return (
    <div className="erp-tab-content">
      <div className="erp-card-container">
        <div className="erp-card-toolbar">
          <div>
            <h2 className="toolbar-heading">Other Responsibilities</h2>
            <p className="toolbar-subheading">
              Academic, technical, cultural and extracurricular activities
            </p>
          </div>
          <button
            type="button"
            className="btn-primary-action"
            onClick={() => setShowAddEventForm((previous) => !previous)}
          >
            {showAddEventForm ? <X size={15} /> : <Plus size={15} />}
            <span>
              {showAddEventForm ? "Close Form" : "Register New Event"}
            </span>
          </button>
        </div>

        {showAddEventForm && (
          <div className="pub-form-card">
            <div className="pub-form-header">
              <div className="pub-form-title-group">
                <Plus size={16} className="text-primary" />
                <div>
                  <h3 className="pub-form-title">Register New Event</h3>
                  <p className="pub-form-desc">
                    Add program, department, attendance and reporting details.
                  </p>
                </div>
              </div>
              <button
                type="button"
                className="pub-form-close-btn"
                onClick={() => setShowAddEventForm(false)}
                aria-label="Close form"
              >
                <X size={16} />
              </button>
            </div>

            <form onSubmit={handleCreateEvent} className="pub-form-body">
              <section className="event-form-section">
                <h4 className="event-form-section-title">Program Details</h4>
                <div className="event-form-grid">
                  <div className="event-form-field">
                    <label className="pub-field-label">
                      Name of Program <span className="req-star">*</span>
                    </label>
                    <input
                      type="text"
                      className="pub-form-input"
                      placeholder="Enter program name"
                      value={newEvent.title}
                      onChange={(e) =>
                        setNewEvent({
                          ...newEvent,
                          title: e.target.value,
                        })
                      }
                      required
                    />
                  </div>

                  <div className="event-form-field">
                    <label className="pub-field-label">
                      Date <span className="req-star">*</span>
                    </label>
                    <input
                      type="date"
                      className="pub-form-input"
                      value={newEvent.programDate}
                      onChange={(e) =>
                        setNewEvent({
                          ...newEvent,
                          programDate: e.target.value,
                        })
                      }
                      required
                    />
                  </div>

                  <div className="event-form-field event-form-span-2">
                    <label className="pub-field-label">
                      Details of the Resource Person
                    </label>
                    <textarea
                      className="pub-form-input"
                      rows={3}
                      placeholder="Name, designation, organization and contact details"
                      value={newEvent.resourcePersonDetails}
                      onChange={(e) =>
                        setNewEvent({
                          ...newEvent,
                          resourcePersonDetails: e.target.value,
                        })
                      }
                    />
                  </div>
                </div>
              </section>

              <section className="event-form-section">
                <h4 className="event-form-section-title">Departments</h4>
                <div className="event-form-grid">
                  <div className="event-form-field">
                    <label className="pub-field-label">
                      Organizing Department <span className="req-star">*</span>
                    </label>
                    <select
                      className="pub-form-input pub-form-select"
                      value={newEvent.organizingDepartment}
                      onChange={(e) =>
                        setNewEvent({
                          ...newEvent,
                          organizingDepartment: e.target.value,
                        })
                      }
                      required
                    >
                      <option value="">Select department</option>
                      {DEPARTMENTS.map((department) => (
                        <option key={department} value={department}>
                          {department}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="event-form-field">
                    <label className="pub-field-label">
                      Associated Department <span className="req-star">*</span>
                    </label>
                    <select
                      className="pub-form-input pub-form-select"
                      value={newEvent.associatedDepartment}
                      onChange={(e) =>
                        setNewEvent({
                          ...newEvent,
                          associatedDepartment: e.target.value,
                        })
                      }
                      required
                    >
                      <option value="">Select department</option>
                      {DEPARTMENTS.map((department) => (
                        <option key={department} value={department}>
                          {department}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
              </section>

              <section className="event-form-section">
                <h4 className="event-form-section-title">
                  Number of Participants
                </h4>
                <div className="event-participants-grid">
                  <div className="event-form-field">
                    <label className="pub-field-label">Student Count</label>
                    <input
                      type="number"
                      min="0"
                      step="1"
                      className="pub-form-input"
                      value={newEvent.studentCount}
                      onChange={(e) =>
                        setNewEvent({
                          ...newEvent,
                          studentCount: e.target.value,
                        })
                      }
                    />
                  </div>

                  <div className="event-form-field">
                    <label className="pub-field-label">Faculty Count</label>
                    <input
                      type="number"
                      min="0"
                      step="1"
                      className="pub-form-input"
                      value={newEvent.facultyCount}
                      onChange={(e) =>
                        setNewEvent({
                          ...newEvent,
                          facultyCount: e.target.value,
                        })
                      }
                    />
                  </div>

                  <div className="event-form-field">
                    <label className="pub-field-label">
                      External Participant Count
                    </label>
                    <input
                      type="number"
                      min="0"
                      step="1"
                      className="pub-form-input"
                      value={newEvent.externalParticipantCount}
                      onChange={(e) =>
                        setNewEvent({
                          ...newEvent,
                          externalParticipantCount: e.target.value,
                        })
                      }
                    />
                  </div>
                </div>
              </section>

              <section className="event-form-section">
                <h4 className="event-form-section-title">
                  Program Outcomes &amp; Follow-up
                </h4>
                <div className="event-form-grid">
                  <div className="event-form-field">
                    <label className="pub-field-label">PO Mapping</label>
                    <input
                      type="text"
                      className="pub-form-input"
                      placeholder="e.g. PO1, PO3, PO5"
                      value={newEvent.poMapping}
                      onChange={(e) =>
                        setNewEvent({
                          ...newEvent,
                          poMapping: e.target.value,
                        })
                      }
                    />
                  </div>

                  <div className="event-form-field">
                    <label className="pub-field-label">Coordinators</label>
                    <input
                      type="text"
                      className="pub-form-input"
                      placeholder="Coordinator names"
                      value={newEvent.coordinators}
                      onChange={(e) =>
                        setNewEvent({
                          ...newEvent,
                          coordinators: e.target.value,
                        })
                      }
                    />
                  </div>

                  <div className="event-form-field">
                    <label className="pub-field-label">Expenditure</label>
                    <input
                      type="number"
                      min="0"
                      step="0.01"
                      className="pub-form-input"
                      value={newEvent.expenditure}
                      onChange={(e) =>
                        setNewEvent({
                          ...newEvent,
                          expenditure: e.target.value,
                        })
                      }
                    />
                  </div>

                  <div className="event-form-field">
                    <label className="pub-field-label">Social Media Link</label>
                    <input
                      type="url"
                      className="pub-form-input"
                      placeholder="https://..."
                      value={newEvent.socialMediaLink}
                      onChange={(e) =>
                        setNewEvent({
                          ...newEvent,
                          socialMediaLink: e.target.value,
                        })
                      }
                    />
                  </div>

                  <div className="event-form-field event-form-span-2">
                    <label className="pub-field-label">Upload Report</label>
                    <input
                      type="file"
                      className="pub-form-input"
                      accept=".pdf,.doc,.docx,.png,.jpg,.jpeg"
                      onChange={(e) =>
                        setNewEvent({
                          ...newEvent,
                          reportFile: e.target.files?.[0] || null,
                        })
                      }
                    />
                    {newEvent.reportFile && <span>{newEvent.reportFile.name}</span>}
                  </div>
                </div>
              </section>

              <div className="pub-form-actions">
                <button
                  type="button"
                  className="btn-secondary-action"
                  onClick={() => setShowAddEventForm(false)}
                >
                  Cancel
                </button>
                <button type="submit" className="btn-primary-action">
                  Save Event Record
                </button>
              </div>
            </form>
          </div>
        )}

        {/* Filters */}
        <div className="filter-search-toolbar">
          <div className="toolbar-filter-group">
            <label className="event-filter-field">
              Academic Year
              <select
                className="event-filter-select"
                aria-label="Filter by academic year"
                value={eventAcademicYearFilter}
                onChange={(e) => setEventAcademicYearFilter(e.target.value)}
              >
                <option value="All">All Academic Years</option>
                {ACADEMIC_YEAR_OPTIONS.map((year) => (
                  <option key={year} value={year}>
                    {year}
                  </option>
                ))}
              </select>
            </label>

            <label className="event-filter-field">
              Type of Event
              <select
                className="event-filter-select"
                aria-label="Filter by event type"
                value={eventFilter}
                onChange={(e) => setEventFilter(e.target.value)}
              >
                <option value="All">All Event Types</option>
                {EVENT_TYPE_OPTIONS.map((type) => (
                  <option key={type} value={type}>
                    {type}
                  </option>
                ))}
              </select>
            </label>
          </div>
        </div>

        {/* Responsive Events Table */}
        <div className="erp-table-responsive">
          <table className="erp-data-table">
            <thead>
              <tr>
                <th style={{ width: "50px" }}>#</th>
                <th>Program Name</th>
                <th style={{ width: "150px" }}>Type of Event</th>
                <th style={{ width: "110px" }}>Academic Year</th>
                <th style={{ width: "120px" }}>Program Date</th>
                <th style={{ width: "120px" }}>Participants</th>
                <th style={{ width: "90px" }}>Details</th>
              </tr>
            </thead>
            <tbody>
              {filteredEvents.length ? (
                filteredEvents.map((ev, idx) => (
                  <tr key={ev.id}>
                    <td className="cell-idx">{idx + 1}</td>
                    <td>
                      <strong
                        style={{
                          color: "var(--faculty-text-main)",
                          fontSize: "0.88rem",
                        }}
                      >
                        {ev.title}
                      </strong>
                    </td>
                    <td>
                      <span className="erp-code-pill">{ev.category}</span>
                    </td>
                    <td>
                      <span style={{ fontWeight: 600, color: "#334155" }}>
                        {ev.academicYear}
                      </span>
                    </td>
                    <td>
                      <span
                        style={{
                          fontSize: "0.8rem",
                          color: "#475569",
                          fontWeight: 600,
                        }}
                      >
                        {ev.dates}
                      </span>
                    </td>
                    <td>
                      <span className="erp-credit-badge">
                        {ev.participants}
                      </span>
                    </td>
                    <td>
                      <button
                        type="button"
                        className="btn-secondary-action"
                        aria-label={`View ${ev.title} details`}
                        onClick={() => setEventViewRecord(ev)}
                      >
                        <Eye size={14} />
                        <span>View</span>
                      </button>
                    </td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td
                    colSpan="7"
                    style={{
                      textAlign: "center",
                      color: "#64748b",
                      padding: "1.25rem",
                    }}
                  >
                    No events match the selected filters.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        <div className="erp-card-footer">
          <div className="footer-info-strip">
            <ShieldCheck size={16} />
            <span>
              Program records support institutional reporting and accreditation
              documentation.
            </span>
          </div>
        </div>
      </div>

      {eventViewRecord && (
        <div className="faculty-modal-overlay" role="dialog" aria-modal="true">
          <div className="faculty-modal-card achievement-details-modal">
            <div className="modal-header-bar">
              <h3>Program Details</h3>
              <button
                type="button"
                className="modal-close-btn"
                onClick={() => setEventViewRecord(null)}
                aria-label="Close program details"
              >
                <X size={18} />
              </button>
            </div>
            <div className="achievement-details-grid">
              {[
                ["Name of Program", eventViewRecord.title],
                ["Academic Year", eventViewRecord.academicYear],
                ["Type of Event", eventViewRecord.category],
                ["Program Date", eventViewRecord.dates],
                [
                  "Details of the Resource Person",
                  eventViewRecord.resourcePersonDetails,
                ],
                [
                  "Organizing Department",
                  eventViewRecord.organizingDepartment ||
                    eventViewRecord.sponsor,
                ],
                ["Associated Department", eventViewRecord.associatedDepartment],
                ["Student Count", eventViewRecord.studentCount],
                ["Faculty Count", eventViewRecord.facultyCount],
                [
                  "External Participant Count",
                  eventViewRecord.externalParticipantCount,
                ],
                ["Total Participants", eventViewRecord.participants],
                ["PO Mapping", eventViewRecord.poMapping],
                [
                  "Coordinators",
                  eventViewRecord.coordinators || eventViewRecord.role,
                ],
                [
                  "Expenditure",
                  eventViewRecord.expenditure || eventViewRecord.grant,
                ],
                ["Social Media Link", eventViewRecord.socialMediaLink],
                ["Uploaded Report", eventViewRecord.reportFileName],
                ["Status", eventViewRecord.status],
              ].map(([label, value]) => (
                <div className="achievement-detail-item" key={label}>
                  <span>{label}</span>
                  {label === "Uploaded Report" && eventViewRecord.reportFile ? (
                    <button
                      type="button"
                      className="btn-secondary-action"
                      onClick={handleViewEventReport}
                    >
                      <Eye size={14} />
                      <span>View Report</span>
                    </button>
                  ) : label === "Social Media Link" && value ? (
                    <a href={value} target="_blank" rel="noopener noreferrer">
                      {value}
                    </a>
                  ) : (
                    <strong>
                      {value === undefined || value === null || value === ""
                        ? "-"
                        : value}
                    </strong>
                  )}
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
