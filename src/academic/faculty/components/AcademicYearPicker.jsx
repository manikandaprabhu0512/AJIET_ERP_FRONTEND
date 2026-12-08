import React, { useState, useEffect, useRef, useCallback } from "react";
import { createPortal } from "react-dom";
import { Calendar, ChevronDown, ChevronLeft, ChevronRight } from "lucide-react";
import { parseYearNumber } from "../utils/academicYearUtils";

const YEARS_PER_PAGE = 12;
const getPageStartForYear = (year, currentYear) => {
  const clampedYear = Math.min(year, currentYear);
  const pagesBack = Math.floor((currentYear - clampedYear) / YEARS_PER_PAGE);
  return currentYear - (pagesBack + 1) * YEARS_PER_PAGE + 1;
};

/**
 * Year-only calendar popover selector capped at the current calendar year.
 */
export default function AcademicYearPicker({
  id,
  value,
  onChange,
  allowAll = false,
  variant = "form",
  title = "Select Year",
  placeholder = "Select year",
}) {
  const [currentYear] = useState(() => new Date().getFullYear());
  const maxPageStart = currentYear - YEARS_PER_PAGE + 1;
  const [isOpen, setIsOpen] = useState(false);
  const [pageStart, setPageStart] = useState(() =>
    getPageStartForYear(parseYearNumber(value, currentYear), currentYear),
  );
  const [popoverStyle, setPopoverStyle] = useState({ top: 0, left: 0 });
  const triggerRef = useRef(null);
  const popoverRef = useRef(null);

  const updatePosition = useCallback(() => {
    const trigger = triggerRef.current;
    if (!trigger) return;
    const rect = trigger.getBoundingClientRect();
    const popoverWidth = 252;
    const estimatedHeight = allowAll ? 286 : 244;

    const left = Math.max(
      12,
      Math.min(rect.left, window.innerWidth - popoverWidth - 12),
    );
    const spaceBelow = window.innerHeight - rect.bottom;
    const top =
      spaceBelow >= estimatedHeight || rect.top < estimatedHeight
        ? rect.bottom + 6
        : Math.max(12, rect.top - estimatedHeight - 6);

    setPopoverStyle({ top, left, width: popoverWidth });
  }, [allowAll]);

  const handleToggle = () => {
    if (isOpen) {
      setIsOpen(false);
      return;
    }
    setPageStart(
      getPageStartForYear(parseYearNumber(value, currentYear), currentYear),
    );
    updatePosition();
    setIsOpen(true);
  };

  useEffect(() => {
    if (!isOpen) return undefined;

    const handleOutsideMouseDown = (event) => {
      if (
        triggerRef.current?.contains(event.target) ||
        popoverRef.current?.contains(event.target)
      ) {
        return;
      }
      setIsOpen(false);
    };

    const handleKeyDown = (event) => {
      if (event.key === "Escape") {
        setIsOpen(false);
        triggerRef.current?.focus();
      }
    };

    const handleReposition = () => {
      updatePosition();
    };

    document.addEventListener("mousedown", handleOutsideMouseDown);
    document.addEventListener("keydown", handleKeyDown);
    window.addEventListener("resize", handleReposition);
    window.addEventListener("scroll", handleReposition, true);

    return () => {
      document.removeEventListener("mousedown", handleOutsideMouseDown);
      document.removeEventListener("keydown", handleKeyDown);
      window.removeEventListener("resize", handleReposition);
      window.removeEventListener("scroll", handleReposition, true);
    };
  }, [isOpen, updatePosition]);

  const selectedYearNumber =
    value && value !== "All" ? parseYearNumber(value, currentYear) : null;
  const displayLabel =
    value === "All"
      ? "All Academic Years"
      : value
        ? String(value)
        : placeholder;

  const canGoNext = pageStart + YEARS_PER_PAGE <= currentYear;
  const pageEnd = Math.min(pageStart + YEARS_PER_PAGE - 1, currentYear);

  const triggerClassName =
    variant === "inline"
      ? "year-picker-trigger year-picker-trigger-inline"
      : variant === "filter"
        ? "year-picker-trigger year-picker-trigger-filter"
        : "pub-form-input year-picker-trigger year-picker-trigger-form";

  return (
    <>
      <button
        ref={triggerRef}
        id={id}
        type="button"
        className={triggerClassName}
        onClick={handleToggle}
        aria-haspopup="dialog"
        aria-expanded={isOpen}
        title={title}
      >
        <span className="year-picker-value">{displayLabel}</span>
        {variant === "inline" ? (
          <ChevronDown size={14} className="year-picker-icon" />
        ) : (
          <Calendar size={14} className="year-picker-icon" />
        )}
      </button>

      {isOpen &&
        createPortal(
          <div
            ref={popoverRef}
            className="year-picker-popover"
            style={{
              top: `${popoverStyle.top}px`,
              left: `${popoverStyle.left}px`,
              width: `${popoverStyle.width}px`,
            }}
            role="dialog"
            aria-label="Select Year"
          >
            <div className="year-picker-header">
              <button
                type="button"
                className="year-picker-nav-btn"
                onClick={() => setPageStart((prev) => prev - YEARS_PER_PAGE)}
                aria-label="Previous years"
              >
                <ChevronLeft size={16} />
              </button>
              <span className="year-picker-range">
                {pageStart} – {pageEnd}
              </span>
              <button
                type="button"
                className="year-picker-nav-btn"
                disabled={!canGoNext}
                onClick={() =>
                  setPageStart((prev) =>
                    Math.min(prev + YEARS_PER_PAGE, maxPageStart),
                  )
                }
                aria-label="Next years"
              >
                <ChevronRight size={16} />
              </button>
            </div>

            <div className="year-picker-grid">
              {Array.from(
                { length: YEARS_PER_PAGE },
                (_, idx) => pageStart + idx,
              )
                .filter((year) => year <= currentYear)
                .map((year) => {
                  const isSelected =
                    selectedYearNumber === year && value !== "All";
                  const isCurrent = year === currentYear;
                  return (
                    <button
                      key={year}
                      type="button"
                      className={`year-picker-cell ${isSelected ? "selected" : ""} ${isCurrent ? "current" : ""}`}
                      onClick={() => {
                        onChange(String(year));
                        setIsOpen(false);
                      }}
                    >
                      {year}
                    </button>
                  );
                })}
            </div>

            <div className="year-picker-footer">
              {allowAll && (
                <button
                  type="button"
                  className={`year-picker-footer-btn ${value === "All" ? "active" : ""}`}
                  onClick={() => {
                    onChange("All");
                    setIsOpen(false);
                  }}
                >
                  All Academic Years
                </button>
              )}
              <button
                type="button"
                className="year-picker-footer-btn year-picker-today-btn"
                onClick={() => {
                  setPageStart(getPageStartForYear(currentYear, currentYear));
                  onChange(String(currentYear));
                  setIsOpen(false);
                }}
              >
                Current ({currentYear})
              </button>
            </div>
          </div>,
          document.body,
        )}
    </>
  );
}
