import React from "react";
import { Download } from "lucide-react";
import AcademicYearPicker from "./AcademicYearPicker";

/**
 * Unified filter bar with Academic Year picker, From Date, To Date, Reset, and PDF Report Download.
 */
export default function AchievementFilterReportBar({
  idPrefix,
  sectionLabel,
  yearFilter,
  onYearChange,
  fromDate,
  onFromDateChange,
  toDate,
  onToDateChange,
  onReset,
  onDownload,
  recordCount = 0,
}) {
  const hasActiveFilters =
    yearFilter !== "All" || Boolean(fromDate) || Boolean(toDate);

  return (
    <div className="pub-filters-bar">
      <div className="pub-filter-group">
        <label className="pub-filter-label" htmlFor={`${idPrefix}-year`}>
          Academic Year:
        </label>
        <AcademicYearPicker
          id={`${idPrefix}-year`}
          value={yearFilter}
          onChange={onYearChange}
          allowAll
          variant="filter"
          title={`Filter ${sectionLabel} by Year`}
        />
      </div>

      <div className="pub-filter-group">
        <label className="pub-filter-label" htmlFor={`${idPrefix}-from`}>
          From Date:
        </label>
        <input
          id={`${idPrefix}-from`}
          type="date"
          className="pub-filter-date-input"
          value={fromDate}
          max={toDate || undefined}
          onChange={(e) => onFromDateChange(e.target.value)}
        />
      </div>

      <div className="pub-filter-group">
        <label className="pub-filter-label" htmlFor={`${idPrefix}-to`}>
          To Date:
        </label>
        <input
          id={`${idPrefix}-to`}
          type="date"
          className="pub-filter-date-input"
          value={toDate}
          min={fromDate || undefined}
          onChange={(e) => onToDateChange(e.target.value)}
        />
      </div>

      {hasActiveFilters && (
        <button
          type="button"
          className="pub-reset-filter-btn"
          onClick={onReset}
        >
          Reset Filter
        </button>
      )}

      <div className="pub-filter-actions-right">
        <button
          type="button"
          className="btn-primary-action pub-download-report-btn"
          onClick={onDownload}
          title={`Download detailed ${sectionLabel} PDF report for selected filters`}
        >
          <Download size={14} />
          <span>Download PDF Report ({recordCount})</span>
        </button>
      </div>
    </div>
  );
}
