import React, { useEffect, useState } from "react";
import { Check, Download, Eye, RefreshCw, X } from "lucide-react";
import Toast from "../common/Toast";
import { cisRequest, downloadSubmittedCis } from "../services/apiService";
import "./HodLessonPlanApprovals.css";

const statusText = (value) =>
  value === "Submitted" ? "Pending Approval" : value;

export default function HodCisApprovals({ authToken, onPendingChange }) {
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true),
    [error, setError] = useState("");
  const [status, setStatus] = useState("Submitted"),
    [search, setSearch] = useState(""),
    [page, setPage] = useState(1);
  const [selected, setSelected] = useState(null),
    [remarks, setRemarks] = useState("");
  const [busy, setBusy] = useState(false),
    [refresh, setRefresh] = useState(0),
    [toast, setToast] = useState(null);

  useEffect(() => {
    const controller = new AbortController();
    let fetching = false;
    async function load() {
      if (fetching || controller.signal.aborted) return;
      fetching = true;
      try {
        const data = await cisRequest(authToken, "/hod", {
          signal: controller.signal,
        });
        if (!controller.signal.aborted) {
          setItems(data.submissions);
          setError("");
          onPendingChange?.(
            data.submissions.filter((item) => item.status === "Submitted")
              .length,
          );
          setSelected((previous) =>
            previous
              ? data.submissions.find((item) => item.id === previous.id) || null
              : null,
          );
        }
      } catch (e) {
        if (!controller.signal.aborted) setError(e.message);
      } finally {
        fetching = false;
        if (!controller.signal.aborted) setLoading(false);
      }
    }
    load();
    const timer = setInterval(load, 20000);
    window.addEventListener("focus", load);
    return () => {
      controller.abort();
      clearInterval(timer);
      window.removeEventListener("focus", load);
    };
  }, [authToken, refresh, onPendingChange]);

  const filtered = items.filter(
    (item) =>
      (!status || item.status === status) &&
      `${item.facultyId} ${item.context.faculty_name || ""} ${item.context.subject_code} ${item.context.subject_name} ${item.context.academic_year} ${item.context.section}`
        .toLowerCase()
        .includes(search.toLowerCase()),
  );
  const pages = Math.max(1, Math.ceil(filtered.length / 10)),
    currentPage = Math.min(page, pages);
  const editable = selected?.status === "Submitted";

  async function download(item) {
    setBusy(true);
    try {
      await downloadSubmittedCis(authToken, item.id);
    } catch (e) {
      setToast({ message: e.message, type: "error" });
    } finally {
      setBusy(false);
    }
  }

  async function review(decision) {
    if (!remarks.trim()) return;
    setBusy(true);
    try {
      await cisRequest(authToken, `/submissions/${selected.id}/review`, {
        method: "POST",
        body: JSON.stringify({
          decision,
          remarks,
          revision: selected.revision,
        }),
      });
      setSelected((previous) => ({
        ...previous,
        status: decision,
        remarks: remarks.trim(),
      }));
      setRefresh((value) => value + 1);
      setToast({
        message: `CIS ${decision.toLowerCase()} successfully. The faculty member has been notified.`,
        type: "success",
      });
    } catch (e) {
      setToast({ message: e.message, type: "error" });
      setRefresh((value) => value + 1);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="hod-plan-approvals">
      <section className="erp-card-container p-20">
        <div className="roster-top-bar">
          <div>
            <h2 className="content-heading">CIS Approvals</h2>
            <p className="content-subheading">
              Download the completed Course Information Sheet, review it in
              Word, then approve it or request corrections.
            </p>
          </div>
          <button
            className="btn-secondary-action"
            disabled={busy}
            onClick={() => setRefresh((value) => value + 1)}
          >
            <RefreshCw size={16} /> Refresh
          </button>
        </div>
        <div className="hod-plan-filters">
          <label>
            Status
            <select
              value={status}
              onChange={(e) => {
                setStatus(e.target.value);
                setPage(1);
              }}
            >
              <option value="Submitted">Pending Approval</option>
              <option value="Approved">Approved</option>
              <option value="Rejected">Rejected</option>
              <option value="">All Submissions</option>
            </select>
          </label>
          <label>
            Search
            <input
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              placeholder="Faculty, subject, section or academic year"
            />
          </label>
        </div>
        {error ? (
          <p role="alert">{error}</p>
        ) : loading ? (
          <p role="status">Loading CIS submissions...</p>
        ) : !filtered.length ? (
          <div className="hod-leave-empty">No matching CIS submissions.</div>
        ) : (
          <>
            <div className="hod-plan-table-wrap">
              <table className="erp-data-table">
                <thead>
                  <tr>
                    <th>Faculty</th>
                    <th>Subject</th>
                    <th>Academic Year / Class</th>
                    <th>Revision</th>
                    <th>Status</th>
                    <th>Review</th>
                  </tr>
                </thead>
                <tbody>
                  {filtered
                    .slice((currentPage - 1) * 10, currentPage * 10)
                    .map((item) => (
                      <tr key={item.id}>
                        <td>
                          <strong>
                            {item.context.faculty_name || item.facultyId}
                          </strong>
                          {item.context.faculty_name && (
                            <small>{item.facultyId}</small>
                          )}
                        </td>
                        <td>
                          <strong>{item.context.subject_code}</strong>
                          <small>{item.context.subject_name}</small>
                        </td>
                        <td>
                          {item.context.academic_year}
                          <small>
                            Semester {item.context.semester} &middot;{" "}
                            {item.context.section}
                          </small>
                        </td>
                        <td>{item.revision}</td>
                        <td>{statusText(item.status)}</td>
                        <td>
                          <button
                            className="btn-secondary-action"
                            disabled={busy}
                            onClick={() => {
                              setSelected(item);
                              setRemarks(item.remarks || "");
                            }}
                          >
                            <Eye size={15} /> Review
                          </button>
                        </td>
                      </tr>
                    ))}
                </tbody>
              </table>
            </div>
            <div className="hod-plan-pagination">
              <button
                disabled={currentPage <= 1}
                onClick={() => setPage(currentPage - 1)}
              >
                Previous
              </button>
              <span>
                Page {currentPage} of {pages} &middot; {filtered.length}{" "}
                submissions
              </span>
              <button
                disabled={currentPage >= pages}
                onClick={() => setPage(currentPage + 1)}
              >
                Next
              </button>
            </div>
          </>
        )}
      </section>
      {selected && (
        <section className="erp-card-container hod-plan-review">
          <div className="hod-plan-review-heading">
            <div>
              <h3>
                {selected.context.subject_code} &mdash;{" "}
                {selected.context.subject_name}
              </h3>
              <p>
                {selected.facultyId} &middot; {selected.context.academic_year}{" "}
                &middot; Semester {selected.context.semester} &middot;{" "}
                {selected.context.section}
              </p>
              <p>
                Revision {selected.revision} &middot;{" "}
                {statusText(selected.status)}
              </p>
            </div>
            <button
              className="btn-secondary-action"
              disabled={busy}
              onClick={() => setSelected(null)}
              aria-label="Close CIS review"
            >
              <X size={18} />
            </button>
          </div>
          <div className="hod-plan-decision">
            <div>
              <strong>{selected.fileName}</strong>
              <p>
                Open the submitted DOCX in Word to review every page before
                recording your decision.
              </p>
              <button
                className="btn-secondary-action"
                disabled={busy}
                onClick={() => download(selected)}
              >
                <Download size={16} /> Download Submitted CIS
              </button>
            </div>
            <label htmlFor="hod-cis-remarks">
              <span className="hod-plan-remarks-label">
                HOD Remarks <span className="hod-plan-required">*</span>
              </span>
              <textarea
                id="hod-cis-remarks"
                rows={3}
                maxLength={2000}
                required
                disabled={busy || !editable}
                value={editable ? remarks : selected.remarks}
                onChange={(e) => setRemarks(e.target.value)}
                placeholder="Enter approval remarks or describe the corrections required"
              />
            </label>
            {editable && (
              <div className="hod-plan-review-actions">
                <p>Remarks will be visible to the faculty member.</p>
                <div className="hod-plan-review-buttons">
                  <button
                    className="hod-plan-action hod-plan-action-reject"
                    disabled={busy || !remarks.trim()}
                    onClick={() => review("Rejected")}
                  >
                    <X size={16} /> Reject for Correction
                  </button>
                  <button
                    className="hod-plan-action hod-plan-action-approve"
                    disabled={busy || !remarks.trim()}
                    onClick={() => review("Approved")}
                  >
                    <Check size={16} /> {busy ? "Saving..." : "Approve CIS"}
                  </button>
                </div>
              </div>
            )}
          </div>
        </section>
      )}
      {toast && <Toast {...toast} onClose={() => setToast(null)} />}
    </div>
  );
}
