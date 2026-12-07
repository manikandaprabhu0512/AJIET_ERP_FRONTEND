import React, { useState } from "react";
import { Check } from "lucide-react";

const calculateInclusiveDays = (fromDate, toDate) => {
  if (!fromDate || !toDate) return "";
  const [fy, fm, fd] = String(fromDate).split("-").map(Number);
  const [ty, tm, td] = String(toDate).split("-").map(Number);
  if (!fy || !fm || !fd || !ty || !tm || !td) return "";
  const diffMs = Date.UTC(ty, tm - 1, td) - Date.UTC(fy, fm - 1, fd);
  if (diffMs < 0) return "";
  return String(Math.floor(diffMs / 86400000) + 1);
};

export default function FacultyLeaveTab({
  profileData,
  facultyDisplayName,
  showToast,
}) {
  const [leaveForm, setLeaveForm] = useState({
    leaveType: "Casual Leave",
    fromDate: "",
    toDate: "",
    numberOfDays: "",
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
    setLeaveForm((previous) => {
      const next = { ...previous, [name]: value };
      if (name === "fromDate" || name === "toDate") {
        const autoDays = calculateInclusiveDays(next.fromDate, next.toDate);
        if (autoDays) next.numberOfDays = autoDays;
      }
      return next;
    });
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
    const parsedDays = Number(leaveForm.numberOfDays);
    if (!Number.isFinite(parsedDays) || parsedDays <= 0) {
      showToast("Specify a valid number of days for leave.");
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
      numberOfDays: parsedDays,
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
      numberOfDays: "",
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
            <div className="pub-form-field">
              <label className="pub-field-label" htmlFor="leaveType">
                Leave Type <span className="req-star">*</span>
              </label>
              <select
                id="leaveType"
                name="leaveType"
                value={leaveForm.leaveType}
                onChange={handleLeaveFieldChange}
                className="pub-form-input pub-form-select"
              >
                <option value="Casual Leave">Casual Leave</option>
                <option value="Medical Leave">Medical Leave</option>
                <option value="Special Casual Leave">
                  Special Casual Leave
                </option>
                <option value="Restricted Holidays">Restricted Holidays</option>
                <option value="Earned Leave">Earned Leave</option>
              </select>
            </div>

            <div className="pub-form-field">
              <label className="pub-field-label" htmlFor="leaveFromDate">
                From Date <span className="req-star">*</span>
              </label>
              <input
                id="leaveFromDate"
                type="date"
                name="fromDate"
                value={leaveForm.fromDate}
                onChange={handleLeaveFieldChange}
                className="pub-form-input"
                required
              />
            </div>

            <div className="pub-form-field">
              <label className="pub-field-label" htmlFor="leaveToDate">
                To Date <span className="req-star">*</span>
              </label>
              <input
                id="leaveToDate"
                type="date"
                name="toDate"
                value={leaveForm.toDate}
                min={leaveForm.fromDate || undefined}
                onChange={handleLeaveFieldChange}
                className="pub-form-input"
                required
              />
            </div>

            <div className="pub-form-field">
              <label className="pub-field-label" htmlFor="leaveDaysCount">
                Number of Days <span className="req-star">*</span>
              </label>
              <input
                id="leaveDaysCount"
                type="number"
                name="numberOfDays"
                min="0.5"
                step="0.5"
                value={leaveForm.numberOfDays}
                onChange={handleLeaveFieldChange}
                placeholder="e.g., 1, 2"
                className="pub-form-input"
                required
              />
            </div>
          </div>

          <div className="pub-form-field">
            <label className="pub-field-label" htmlFor="leaveReason">
              Reason <span className="req-star">*</span>
            </label>
            <textarea
              id="leaveReason"
              name="reason"
              rows="4"
              value={leaveForm.reason}
              onChange={handleLeaveFieldChange}
              placeholder="Enter reason for leave"
              className="pub-form-input"
              required
            />
          </div>

          <div className="pub-form-field">
            <label className="pub-field-label" htmlFor="leaveAltArrangement">
              Alternate Arrangement
            </label>
            <input
              id="leaveAltArrangement"
              name="alternateArrangement"
              value={leaveForm.alternateArrangement}
              onChange={handleLeaveFieldChange}
              placeholder="Name of alternate faculty or arrangement"
              className="pub-form-input"
            />
          </div>

          <div className="leave-form-actions">
            <button type="submit" className="btn-primary-action">
              <Check size={15} />
              <span>Submit Leave Request</span>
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
                      {item.numberOfDays
                        ? ` • ${item.numberOfDays} ${Number(item.numberOfDays) === 1 ? "Day" : "Days"}`
                        : ""}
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
