import React, { useMemo, useState } from "react";
import * as XLSX from "xlsx";
import { Download, Plus, RotateCcw, Trash2 } from "lucide-react";
import {
  ASSESSMENT_SOURCE_OPTIONS,
  PO_PSO_COLUMNS,
  computeCoAttainmentRows,
  computePoAttainmentSummary,
  createDefaultAttainmentConfig,
  loadSubjectAttainmentConfig,
  resolveStudentAssessmentRows,
  saveSubjectAttainmentConfig,
} from "../utils/obeAnalytics";

export default function AttainmentCalculationTab({
  subject,
  subjectRoster = [],
  iaMarksDraft = {},
  rosterLoading = false,
  showToast,
}) {
  const storageKey = String(
    subject?.allocation_id || `${subject?.code}-${subject?.academic_year}-${subject?.section}`,
  );
  const [config, setConfig] = useState(() =>
    loadSubjectAttainmentConfig(storageKey),
  );

  const studentRows = useMemo(
    () =>
      resolveStudentAssessmentRows(subject?.id, subjectRoster, iaMarksDraft),
    [subject?.id, subjectRoster, iaMarksDraft],
  );

  const coRows = useMemo(
    () => computeCoAttainmentRows(studentRows, config),
    [studentRows, config],
  );

  const poSummary = useMemo(
    () => computePoAttainmentSummary(coRows),
    [coRows],
  );

  const avgDirect = useMemo(() => {
    const evaluated = coRows.filter((row) => row.assessedCount > 0);
    if (!evaluated.length) return "—";
    const total = evaluated.reduce((sum, row) => sum + row.directLevel, 0);
    return (total / evaluated.length).toFixed(2);
  }, [coRows]);

  const avgOverall = useMemo(() => {
    const evaluated = coRows.filter((row) => typeof row.overallLevel === "number");
    if (!evaluated.length) return "—";
    const total = evaluated.reduce((sum, row) => sum + row.overallLevel, 0);
    return (total / evaluated.length).toFixed(2);
  }, [coRows]);

  const updateAndSave = (updater) => {
    setConfig((prev) => {
      const next = typeof updater === "function" ? updater(prev) : updater;
      saveSubjectAttainmentConfig(storageKey, next);
      return next;
    });
  };

  const handleWeightChange = (field, rawValue) => {
    const clamped = Math.max(0, Math.min(100, Number(rawValue) || 0));
    updateAndSave((prev) => ({
      ...prev,
      directWeightPercent: field === "directWeightPercent" ? clamped : 100 - clamped,
      indirectWeightPercent: field === "indirectWeightPercent" ? clamped : 100 - clamped,
    }));
  };

  const handleOutcomeField = (index, field, value) => {
    updateAndSave((prev) => {
      const nextOutcomes = prev.outcomes.map((item, idx) =>
        idx === index ? { ...item, [field]: value } : item,
      );
      return { ...prev, outcomes: nextOutcomes };
    });
  };

  const handleMatrixChange = (coIndex, poCode, rawVal) => {
    const level = Math.max(0, Math.min(3, Number(rawVal) || 0));
    updateAndSave((prev) => {
      const nextOutcomes = prev.outcomes.map((item, idx) =>
        idx === coIndex
          ? {
              ...item,
              mapping: {
                ...(item.mapping || {}),
                [poCode]: level,
              },
            }
          : item,
      );
      return { ...prev, outcomes: nextOutcomes };
    });
  };

  const handleAddCo = () => {
    updateAndSave((prev) => {
      const nextNum = prev.outcomes.length + 1;
      const emptyMap = {};
      PO_PSO_COLUMNS.forEach((col) => {
        emptyMap[col] = 0;
      });
      return {
        ...prev,
        outcomes: [
          ...prev.outcomes,
          {
            code: `CO${nextNum}`,
            description: `Course Outcome ${nextNum}`,
            source: "total",
            indirectScore: "2.5",
            mapping: emptyMap,
          },
        ],
      };
    });
  };

  const handleRemoveCo = (index) => {
    if (config.outcomes.length <= 1) return;
    updateAndSave((prev) => ({
      ...prev,
      outcomes: prev.outcomes.filter((_, idx) => idx !== index),
    }));
  };

  const handleResetDefaults = () => {
    const defaults = createDefaultAttainmentConfig();
    saveSubjectAttainmentConfig(storageKey, defaults);
    setConfig(defaults);
    showToast?.("Attainment thresholds and CO mappings reset to defaults.");
  };

  const handleExportAttainment = () => {
    const coExport = coRows.map((row) => ({
      CO: row.code,
      Description: row.description,
      "Assessment Tool": `${row.sourceLabel} (/${row.maxMarks})`,
      "Target Cutoff Marks": row.cutoffMarks,
      "Students Assessed": row.assessedCount,
      "Students >= Target": row.targetAchievedCount,
      "Target Achieved (%)": row.achievedPercent ?? "—",
      "Direct Level (0-3)": row.directLevel,
      "Indirect Survey (0-3)": row.indirectLevel ?? "—",
      "Overall CO Attainment": row.overallLevel ?? "—",
    }));

    const poExport = [
      Object.fromEntries([
        ["Metric", "Average CO-PO Correlation"],
        ...poSummary.map((po) => [po.code, po.averageCorrelation || "—"]),
      ]),
      Object.fromEntries([
        ["Metric", "Attained PO/PSO Level (0-3)"],
        ...poSummary.map((po) => [po.code, po.attainedLevel ?? "—"]),
      ]),
    ];

    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(
      workbook,
      XLSX.utils.json_to_sheet(coExport),
      "CO Attainment",
    );
    XLSX.utils.book_append_sheet(
      workbook,
      XLSX.utils.json_to_sheet(poExport),
      "PO Attainment",
    );
    XLSX.writeFile(
      workbook,
      `${subject?.code || "Subject"}_Attainment_Calculation.xlsx`,
    );
    showToast?.("Attainment Calculation Excel report downloaded.");
  };

  return (
    <div className="obe-tab-stack">
      <section className="subject-entry-section">
        <div className="subject-entry-heading">
          <div>
            <span className="subject-entry-kicker">
              Outcome-Based Education
            </span>
            <h3>CO &amp; PO Attainment Calculation</h3>
          </div>
          <div className="obe-toolbar-actions">
            <button
              type="button"
              className="btn-secondary-action"
              onClick={handleResetDefaults}
            >
              <RotateCcw size={14} />
              <span>Reset Defaults</span>
            </button>
            <button
              type="button"
              className="subject-submit-button obe-compact-btn"
              onClick={handleExportAttainment}
            >
              <Download size={14} />
              <span>Export Excel</span>
            </button>
          </div>
        </div>

        <div className="obe-kpi-grid">
          <div className="obe-kpi-card">
            <span>Students Enrolled</span>
            <strong>{rosterLoading ? "..." : studentRows.length}</strong>
          </div>
          <div className="obe-kpi-card">
            <span>Target Threshold</span>
            <strong>{config.targetPercent}% Marks</strong>
          </div>
          <div className="obe-kpi-card">
            <span>Avg Direct CO Level</span>
            <strong>{avgDirect} / 3</strong>
          </div>
          <div className="obe-kpi-card is-highlight">
            <span>Avg Overall CO Attainment</span>
            <strong>{avgOverall} / 3</strong>
          </div>
        </div>

        <div className="obe-config-grid">
          <label>
            Student Target Threshold (%)
            <input
              type="number"
              min="1"
              max="100"
              value={config.targetPercent}
              onChange={(e) =>
                updateAndSave((prev) => ({
                  ...prev,
                  targetPercent: Math.max(
                    1,
                    Math.min(100, Number(e.target.value) || 0),
                  ),
                }))
              }
            />
          </label>
          <label>
            Direct Weightage (%)
            <input
              type="number"
              min="0"
              max="100"
              value={config.directWeightPercent}
              onChange={(e) =>
                handleWeightChange("directWeightPercent", e.target.value)
              }
            />
          </label>
          <label>
            Indirect Weightage (%)
            <input
              type="number"
              min="0"
              max="100"
              value={config.indirectWeightPercent}
              onChange={(e) =>
                handleWeightChange("indirectWeightPercent", e.target.value)
              }
            />
          </label>
          <label>
            Level 3 Cutoff (% Students)
            <input
              type="number"
              min="1"
              max="100"
              value={config.level3Threshold}
              onChange={(e) =>
                updateAndSave((prev) => ({
                  ...prev,
                  level3Threshold: Math.max(
                    1,
                    Math.min(100, Number(e.target.value) || 0),
                  ),
                }))
              }
            />
          </label>
          <label>
            Level 2 Cutoff (% Students)
            <input
              type="number"
              min="1"
              max="100"
              value={config.level2Threshold}
              onChange={(e) =>
                updateAndSave((prev) => ({
                  ...prev,
                  level2Threshold: Math.max(
                    1,
                    Math.min(100, Number(e.target.value) || 0),
                  ),
                }))
              }
            />
          </label>
          <label>
            Level 1 Cutoff (% Students)
            <input
              type="number"
              min="1"
              max="100"
              value={config.level1Threshold}
              onChange={(e) =>
                updateAndSave((prev) => ({
                  ...prev,
                  level1Threshold: Math.max(
                    1,
                    Math.min(100, Number(e.target.value) || 0),
                  ),
                }))
              }
            />
          </label>
        </div>
      </section>

      <section className="subject-entry-section">
        <div className="subject-entry-heading">
          <div>
            <span className="subject-entry-kicker">Direct + Indirect</span>
            <h3>Course Outcome (CO) Attainment Table</h3>
          </div>
          <button
            type="button"
            className="btn-secondary-action"
            onClick={handleAddCo}
          >
            <Plus size={14} />
            <span>Add CO</span>
          </button>
        </div>

        <p className="obe-helper-copy">
          Direct attainment uses the live scores from the <strong>IA Marks</strong> tab.
          Students scoring at least <strong>{config.targetPercent}%</strong> of the selected assessment maximum count toward the CO target.
        </p>

        <div className="erp-table-responsive">
          <table className="erp-data-table obe-table">
            <thead>
              <tr>
                <th>CO</th>
                <th>Outcome Statement</th>
                <th>Assessment Tool</th>
                <th>Cutoff</th>
                <th>Assessed</th>
                <th>Achieved %</th>
                <th>Direct Level</th>
                <th>Indirect (0–3)</th>
                <th>Overall CO</th>
                <th>Action</th>
              </tr>
            </thead>
            <tbody>
              {coRows.map((row, index) => (
                <tr key={row.code}>
                  <td className="cell-code">{row.code}</td>
                  <td>
                    <input
                      type="text"
                      className="obe-inline-input is-wide"
                      value={row.description}
                      aria-label={`${row.code} description`}
                      onChange={(e) =>
                        handleOutcomeField(index, "description", e.target.value)
                      }
                    />
                  </td>
                  <td>
                    <select
                      className="obe-inline-select"
                      value={row.source}
                      aria-label={`${row.code} assessment tool`}
                      onChange={(e) =>
                        handleOutcomeField(index, "source", e.target.value)
                      }
                    >
                      {ASSESSMENT_SOURCE_OPTIONS.map((opt) => (
                        <option key={opt.value} value={opt.value}>
                          {opt.label} (/{opt.maxMarks})
                        </option>
                      ))}
                    </select>
                  </td>
                  <td>
                    {row.cutoffMarks}/{row.maxMarks}
                  </td>
                  <td>
                    {row.targetAchievedCount}/{row.assessedCount}
                  </td>
                  <td>
                    {row.achievedPercent == null ? "—" : `${row.achievedPercent}%`}
                  </td>
                  <td>
                    <span
                      className={`attainment-badge ${
                        row.directLevel >= 2 ? "high" : ""
                      }`}
                    >
                      Level {row.directLevel}
                    </span>
                  </td>
                  <td>
                    <input
                      type="number"
                      min="0"
                      max="3"
                      step="0.1"
                      className="ia-mark-input"
                      value={row.indirectScore}
                      aria-label={`${row.code} indirect survey score`}
                      onChange={(e) =>
                        handleOutcomeField(
                          index,
                          "indirectScore",
                          e.target.value,
                        )
                      }
                    />
                  </td>
                  <td>
                    <strong className="obe-overall-val">
                      {row.overallLevel == null ? "—" : `${row.overallLevel} / 3`}
                    </strong>
                  </td>
                  <td>
                    <button
                      type="button"
                      className="obe-icon-remove"
                      disabled={coRows.length <= 1}
                      aria-label={`Remove ${row.code}`}
                      onClick={() => handleRemoveCo(index)}
                    >
                      <Trash2 size={14} />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section className="subject-entry-section">
        <div className="subject-entry-heading">
          <div>
            <span className="subject-entry-kicker">Articulation Matrix</span>
            <h3>CO – PO &amp; PSO Attainment Matrix</h3>
          </div>
          <span className="delivery-period-pill">
            Correlation Scale: 0 = None · 1 = Low · 2 = Medium · 3 = High
          </span>
        </div>

        <div className="erp-table-responsive">
          <table className="erp-data-table obe-matrix-table">
            <thead>
              <tr>
                <th>CO</th>
                {PO_PSO_COLUMNS.map((po) => (
                  <th key={po}>{po}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {coRows.map((row, coIdx) => (
                <tr key={row.code}>
                  <td className="cell-code">{row.code}</td>
                  {PO_PSO_COLUMNS.map((po) => (
                    <td key={po}>
                      <select
                        className="obe-matrix-select"
                        aria-label={`${row.code} ${po} correlation`}
                        value={row.mapping?.[po] ?? 0}
                        onChange={(e) =>
                          handleMatrixChange(coIdx, po, e.target.value)
                        }
                      >
                        <option value={0}>-</option>
                        <option value={1}>1</option>
                        <option value={2}>2</option>
                        <option value={3}>3</option>
                      </select>
                    </td>
                  ))}
                </tr>
              ))}
              <tr className="obe-summary-row">
                <td>Avg Map</td>
                {poSummary.map((po) => (
                  <td key={po.code}>
                    {po.averageCorrelation ? po.averageCorrelation : "—"}
                  </td>
                ))}
              </tr>
              <tr className="obe-summary-row is-accent">
                <td>PO Attained</td>
                {poSummary.map((po) => (
                  <td key={po.code}>
                    <strong>
                      {po.attainedLevel != null ? po.attainedLevel : "—"}
                    </strong>
                  </td>
                ))}
              </tr>
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
