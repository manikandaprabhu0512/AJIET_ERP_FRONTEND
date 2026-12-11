import React, { useMemo, useState } from "react";
import * as XLSX from "xlsx";
import { AlertTriangle, CheckCircle2, Download, TrendingUp } from "lucide-react";
import {
  computeImpactAnalytics,
  loadSubjectImpactNotes,
  resolveStudentAssessmentRows,
  saveSubjectImpactNotes,
} from "../utils/obeAnalytics";

export default function ImpactAnalysisTab({
  subject,
  subjectRoster = [],
  iaMarksDraft = {},
  rosterLoading = false,
  showToast,
}) {
  const storageKey = String(
    subject?.allocation_id || `${subject?.code}-${subject?.academic_year}-${subject?.section}`,
  );
  const [passMarks, setPassMarks] = useState(40);
  const [notes, setNotes] = useState(() => loadSubjectImpactNotes(storageKey));

  const studentRows = useMemo(
    () =>
      resolveStudentAssessmentRows(subject?.id, subjectRoster, iaMarksDraft),
    [subject?.id, subjectRoster, iaMarksDraft],
  );

  const analytics = useMemo(
    () => computeImpactAnalytics(studentRows, passMarks),
    [studentRows, passMarks],
  );

  const handleNoteChange = (field, value) => {
    setNotes((prev) => ({
      ...prev,
      [field]: value,
    }));
  };

  const handleSaveNotes = (event) => {
    event.preventDefault();
    saveSubjectImpactNotes(storageKey, notes);
    const saved = loadSubjectImpactNotes(storageKey);
    setNotes(saved);
    showToast?.("Impact Analysis observations saved for this subject.");
  };

  const handleExportImpact = () => {
    const componentRows = analytics.componentMetrics.map((m) => ({
      Component: `${m.label} (/${m.max})`,
      "Students Assessed": m.count,
      Average: m.average ?? "—",
      "Average (%)": m.count ? `${m.averagePercent}%` : "—",
      Highest: m.highest ?? "—",
      Lowest: m.lowest ?? "—",
      "Pass Rate (%)": m.passRate != null ? `${m.passRate}%` : "—",
    }));

    const atRiskRows = analytics.atRiskStudents.map((s) => ({
      USN: s.studentId,
      "Student Name": s.studentName,
      "IA 1": s.ia1 ?? "—",
      "IA 2": s.ia2 ?? "—",
      "Final CIE": s.finalCie ?? "—",
      External: s.external ?? "—",
      Total: s.total ?? "—",
      "Risk / Focus Reason": s.reasons.join("; "),
    }));

    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(
      workbook,
      XLSX.utils.json_to_sheet(componentRows),
      "Component Impact",
    );
    XLSX.utils.book_append_sheet(
      workbook,
      XLSX.utils.json_to_sheet(
        atRiskRows.length
          ? atRiskRows
          : [{ Status: "No students flagged below current pass/CIE thresholds." }],
      ),
      "Intervention List",
    );
    XLSX.writeFile(
      workbook,
      `${subject?.code || "Subject"}_Impact_Analysis.xlsx`,
    );
    showToast?.("Impact Analysis Excel report downloaded.");
  };

  const overallMetric =
    analytics.componentMetrics.find((m) => m.key === "total") || {};

  return (
    <div className="obe-tab-stack">
      <section className="subject-entry-section">
        <div className="subject-entry-heading">
          <div>
            <span className="subject-entry-kicker">Academic Analytics</span>
            <h3>Course Impact &amp; Performance Analysis</h3>
          </div>
          <div className="obe-toolbar-actions">
            <label className="obe-inline-pass-control">
              <span>Pass Cutoff (/100)</span>
              <input
                type="number"
                min="20"
                max="70"
                value={passMarks}
                onChange={(e) =>
                  setPassMarks(
                    Math.max(20, Math.min(70, Number(e.target.value) || 40)),
                  )
                }
              />
            </label>
            <button
              type="button"
              className="subject-submit-button obe-compact-btn"
              onClick={handleExportImpact}
            >
              <Download size={14} />
              <span>Export Excel</span>
            </button>
          </div>
        </div>

        <div className="obe-kpi-grid">
          <div className="obe-kpi-card">
            <span>Enrolled / Assessed</span>
            <strong>
              {rosterLoading
                ? "..."
                : `${analytics.totalStudents} / ${analytics.assessedTotalCount}`}
            </strong>
          </div>
          <div className="obe-kpi-card is-highlight">
            <span>Overall Pass Rate</span>
            <strong>
              {analytics.passRate == null ? "—" : `${analytics.passRate}%`}
            </strong>
          </div>
          <div className="obe-kpi-card">
            <span>Class Average Total</span>
            <strong>
              {overallMetric.average == null
                ? "—"
                : `${overallMetric.average} / 100`}
            </strong>
          </div>
          <div className="obe-kpi-card">
            <span>Distinctions (&ge; 70)</span>
            <strong>{analytics.distinctionCount}</strong>
          </div>
        </div>
      </section>

      <div className="obe-two-col">
        <section className="subject-entry-section">
          <div className="subject-entry-heading">
            <div>
              <span className="subject-entry-kicker">Stage Comparison</span>
              <h3>Component-Wise Performance Progression</h3>
            </div>
            <TrendingUp size={18} color="#042d57" />
          </div>

          <div className="obe-bars-stack">
            {analytics.componentMetrics.map((metric) => (
              <div className="obe-bar-item" key={metric.key}>
                <div className="obe-bar-top">
                  <strong>
                    {metric.label} <small>(/{metric.max})</small>
                  </strong>
                  <span>
                    {metric.count === 0
                      ? "No marks yet"
                      : `Avg ${metric.average} (${metric.averagePercent}%) · High ${metric.highest} · Low ${metric.lowest}`}
                  </span>
                </div>
                <div className="obe-bar-track">
                  <div
                    className="obe-bar-fill"
                    style={{ width: `${metric.averagePercent}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        </section>

        <section className="subject-entry-section">
          <div className="subject-entry-heading">
            <div>
              <span className="subject-entry-kicker">IA1 &rarr; IA2 Trend</span>
              <h3>Grade Distribution &amp; Learning Progression</h3>
            </div>
          </div>

          <div className="obe-trend-strip">
            <div className="obe-trend-pill is-up">
              <span>Improved in IA2</span>
              <strong>{analytics.progression.improvedCount}</strong>
            </div>
            <div className="obe-trend-pill">
              <span>Steady</span>
              <strong>{analytics.progression.steadyCount}</strong>
            </div>
            <div className="obe-trend-pill is-down">
              <span>Declined in IA2</span>
              <strong>{analytics.progression.declinedCount}</strong>
            </div>
          </div>

          <div className="obe-grade-bars">
            {analytics.gradeDistribution.map((band) => (
              <div className="obe-grade-row" key={band.letter}>
                <span className="obe-grade-letter">{band.letter}</span>
                <div className="obe-bar-track">
                  <div
                    className={`obe-bar-fill ${
                      band.letter === "F" ? "is-danger" : ""
                    }`}
                    style={{ width: `${band.percent}%` }}
                  />
                </div>
                <span className="obe-grade-count">
                  {band.count} ({band.percent}%)
                </span>
              </div>
            ))}
          </div>
        </section>
      </div>

      <section className="subject-entry-section">
        <div className="subject-entry-heading">
          <div>
            <span className="subject-entry-kicker">Early Intervention</span>
            <h3>Students Requiring Remedial Support</h3>
          </div>
          <span className="delivery-period-pill">
            {analytics.atRiskStudents.length} Flagged
          </span>
        </div>

        {analytics.atRiskStudents.length === 0 ? (
          <div className="obe-clean-banner">
            <CheckCircle2 size={18} />
            <span>
              No students currently fall below CIE/SEE pass cutoffs or show a 5+ mark drop from IA1 to IA2.
            </span>
          </div>
        ) : (
          <div className="erp-table-responsive">
            <table className="erp-data-table obe-table">
              <thead>
                <tr>
                  <th>Sl. No.</th>
                  <th>USN</th>
                  <th>Student Name</th>
                  <th>IA 1</th>
                  <th>IA 2</th>
                  <th>Final CIE</th>
                  <th>External</th>
                  <th>Total</th>
                  <th>Flagged Indicators</th>
                </tr>
              </thead>
              <tbody>
                {analytics.atRiskStudents.map((student, idx) => (
                  <tr key={student.studentId}>
                    <td>{idx + 1}</td>
                    <td className="cell-code">{student.studentId}</td>
                    <td>{student.studentName}</td>
                    <td>{student.ia1 ?? "—"}</td>
                    <td>{student.ia2 ?? "—"}</td>
                    <td>
                      {student.finalCie != null
                        ? Number(student.finalCie.toFixed(1))
                        : "—"}
                    </td>
                    <td>{student.external ?? "—"}</td>
                    <td>
                      {student.total != null
                        ? Number(student.total.toFixed(1))
                        : "—"}
                    </td>
                    <td>
                      <span className="obe-risk-pill">
                        <AlertTriangle size={13} />
                        <span>{student.reasons.join(" · ")}</span>
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <section className="subject-entry-section">
        <div className="subject-entry-heading">
          <div>
            <span className="subject-entry-kicker">Course Closure</span>
            <h3>Faculty Impact Reflections &amp; Action Plan</h3>
          </div>
        </div>

        <form className="obe-notes-form" onSubmit={handleSaveNotes}>
          <div className="obe-notes-grid">
            <label>
              Key Learning Gaps Identified
              <textarea
                rows={3}
                placeholder="e.g. Students struggled with numericals in Module 3 and timing during IA1..."
                value={notes.learningGaps}
                onChange={(e) =>
                  handleNoteChange("learningGaps", e.target.value)
                }
              />
            </label>
            <label>
              Corrective / Remedial Actions Taken
              <textarea
                rows={3}
                placeholder="e.g. Conducted extra tutorial sessions, shared worked question bank..."
                value={notes.correctiveActions}
                onChange={(e) =>
                  handleNoteChange("correctiveActions", e.target.value)
                }
              />
            </label>
            <label>
              Measured Impact &amp; Recommendations for Next Cycle
              <textarea
                rows={3}
                placeholder="e.g. IA2 average improved after remedial tutorials; add hands-on demo earlier..."
                value={notes.expectedImpact}
                onChange={(e) =>
                  handleNoteChange("expectedImpact", e.target.value)
                }
              />
            </label>
          </div>
          <div className="subject-form-actions">
            <button type="submit" className="subject-submit-button">
              Save Impact Analysis
            </button>
          </div>
        </form>
      </section>
    </div>
  );
}
