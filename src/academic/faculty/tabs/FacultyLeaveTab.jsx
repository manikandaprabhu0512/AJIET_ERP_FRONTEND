import React, { useState } from "react";
import { Check } from "lucide-react";

export default function FacultyLeaveTab({
  profileData,
  facultyDisplayName,
  showToast,
}) {
  const [leaveForm, setLeaveForm] = useState({
    leaveType: "Casual Leave",
    fromDate: "",
    toDate: "",
    reason: "",
    alternateArrangement: "",
  });
  const [leaveHistory, setLeaveHistory] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem("ajiet_leave_requests") || "[]");
    } catch {
      return [];
    }
  });

  const handleLeaveFieldChange = (event) => {
    const { name, value } = event.target;
    setLeaveForm((previous) => ({ ...previous, [name]: value }));
  };

  const handleLeaveSubmit = (event) => {
    event.preventDefault();
    if (!leaveForm.fromDate || !leaveForm.toDate || !leaveForm.reason.trim()) {
      showToast("Enter leave dates and reason.");
      return;
    }
    if (leaveForm.toDate < leaveForm.fromDate) {
      showToast("Leave end date cannot be earlier than the start date.");
      return;
    }

    const leaveRequest = {
      id: `LR-${Date.now()}`,
      facultyId: profileData.facultyId || "FACULTY",
      facultyName: facultyDisplayName || "Faculty",
      department: profileData.department || "Department",
      leaveType: leaveForm.leaveType,
      fromDate: leaveForm.fromDate,
      toDate: leaveForm.toDate,
      reason: leaveForm.reason.trim(),
      alternateArrangement: leaveForm.alternateArrangement.trim(),
      status: "Pending",
      appliedAt: new Date().toISOString(),
    };

    const existing = (() => {
      try {
        return JSON.parse(localStorage.getItem("ajiet_leave_requests") || "[]");
      } catch {
        return [];
      }
    })();
    const updated = [leaveRequest, ...existing];
    localStorage.setItem("ajiet_leave_requests", JSON.stringify(updated));
    setLeaveHistory(updated);
    setLeaveForm({
      leaveType: "Casual Leave",
      fromDate: "",
      toDate: "",
      reason: "",
      alternateArrangement: "",
    });
    showToast("Leave request submitted to the HOD.");
  };

  return (
    <section className="erp-card-container" aria-live="polite">
      <div className="erp-card-toolbar">
        <div>
          <h2 className="toolbar-heading">Leave Apply</h2>
          <p className="toolbar-subheading">
            Submit a leave request for HOD approval.
          </p>
        </div>
      </div>
      <div className="leave-apply-layout">
        <form className="leave-apply-form" onSubmit={handleLeaveSubmit}>
          <div className="leave-form-grid">
            <label>
              Leave Type
              <select
                name="leaveType"
                value={leaveForm.leaveType}
                onChange={handleLeaveFieldChange}
              >
                <option>Casual Leave</option>
                <option>Sick Leave</option>
                <option>Earned Leave</option>
                <option>Duty Leave</option>
                <option>On Duty</option>
              </select>
            </label>
            <label>
              From Date
              <input
                type="date"
                name="fromDate"
                value={leaveForm.fromDate}
                onChange={handleLeaveFieldChange}
                required
              />
            </label>
            <label>
              To Date
              <input
                type="date"
                name="toDate"
                value={leaveForm.toDate}
                min={leaveForm.fromDate || undefined}
                onChange={handleLeaveFieldChange}
                required
              />
            </label>
          </div>
          <label>
            Reason
            <textarea
              name="reason"
              rows="4"
              value={leaveForm.reason}
              onChange={handleLeaveFieldChange}
              placeholder="Enter reason for leave"
              required
            />
          </label>
          <label>
            Alternate Arrangement
            <input
              name="alternateArrangement"
              value={leaveForm.alternateArrangement}
              onChange={handleLeaveFieldChange}
              placeholder="Name of alternate faculty or arrangement"
            />
          </label>
          <div className="leave-form-actions">
            <button type="submit" className="subject-submit-button">
              <Check size={16} />
              Submit Leave Request
            </button>
          </div>
        </form>

        <aside className="leave-history-card">
          <h3>Recent Requests</h3>
          {leaveHistory.length === 0 ? (
            <p className="leave-history-empty">No leave requests submitted.</p>
          ) : (
            leaveHistory
              .filter(
                (item) =>
                  item.facultyId === profileData.facultyId ||
                  item.facultyName === facultyDisplayName,
              )
              .slice(0, 5)
              .map((item) => (
                <div className="leave-history-item" key={item.id}>
                  <div>
                    <strong>{item.leaveType}</strong>
                    <span>
                      {item.fromDate} to {item.toDate}
                    </span>
                  </div>
                  <span
                    className={`leave-status status-${item.status.toLowerCase()}`}
                  >
                    {item.status}
                  </span>
                </div>
              ))
          )}
        </aside>
      </div>
    </section>
  );
}
