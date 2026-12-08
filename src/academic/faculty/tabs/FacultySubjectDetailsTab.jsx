import {
  CLASS_SCHEDULE,
  attendanceClock,
  availableAttendancePeriods,
} from "../../../utils/attendancePeriods";
import React, { useState, useEffect } from "react";
import * as XLSX from "xlsx";
import { Check, Download, Upload } from "lucide-react";
import Toast from "../../../common/Toast";
import {
  getFacultyAssignedSubjectsApi,
  getFacultySubjectRosterApi,
  submitFacultyAttendanceApi,
  submitFacultyIaMarksApi,
} from "../../../services/apiService";
import {
  calculateIaResults,
  formatIaResult,
  readIaMark,
} from "../../../utils/iaResults";
import {
  CLASS_SCHEDULE,
  createDefaultLessonExecution,
  loadLessonExecution,
  saveLessonExecution,
} from "../utils/lessonPlanStorage";

const IA_MARK_COLUMNS = [
  { field: "ia1", label: "IA1", maximum: 25, editable: true },
  { field: "ia2", label: "IA2", maximum: 25, editable: true },
  { field: "finalIa", label: "Final IA", maximum: 25 },
  { field: "task1", label: "Task 1", editable: true },
  { field: "task2", label: "Task 2", editable: true },
  { field: "finalTask", label: "Final Task", maximum: 25 },
  { field: "finalCie", label: "Final CIE", maximum: 50 },
  { field: "external", label: "External", maximum: 50, editable: true },
  { field: "total", label: "Total", maximum: 100 },
  { field: "gradePoints", label: "Grade Points" },
  { field: "creditPoints", label: "Credit Points" },
  { field: "gradeLetter", label: "Grade Letter" },
];
const IA_TABLE_COLUMN_COUNT = IA_MARK_COLUMNS.length + 3;

export default function FacultySubjectDetailsTab({
  authToken,
  profileLoading,
  facultyId,
  showToast,
}) {
  const [assignedSubjects, setAssignedSubjects] = useState([]);
  const [loading, setLoading] = useState(true);
  const [assignedSubjectsError, setAssignedSubjectsError] = useState("");
  const [subjectAcademicYear, setSubjectAcademicYear] = useState("");
  const [subjectSemester, setSubjectSemester] = useState("");
  const [selectedSubjectId, setSelectedSubjectId] = useState("");
  const [subjectRoster, setSubjectRoster] = useState([]);
  const [subjectRosterLoading, setSubjectRosterLoading] = useState(false);
  const [subjectRosterError, setSubjectRosterError] = useState("");
  const [subjectAssessmentTab, setSubjectAssessmentTab] =
    useState("attendance");
  const [attendanceDate, setAttendanceDate] = useState(
    () => attendanceClock().date,
  );
  const [attendanceNow, setAttendanceNow] = useState(() => new Date());
  const [attendanceTime, setAttendanceTime] = useState(CLASS_SCHEDULE[0].time);
  const [attendancePeriod, setAttendancePeriod] = useState(1);
  const [dailyAttendanceStatus, setDailyAttendanceStatus] = useState({});
  const [isSubmittingAttendance, setIsSubmittingAttendance] = useState(false);
  const [lessonExecution, setLessonExecution] = useState(
    createDefaultLessonExecution,
  );
  const updateLessonExecutionField = (index, field, value) => {
    setLessonExecution((current) => {
      const updated = current.map((item, itemIndex) =>
        itemIndex === index ? { ...item, [field]: value } : item,
      );
      if (selectedSubject) {
        saveLessonExecution(facultyId, selectedSubject, updated);
      }
      return updated;
    });
  };
  const [iaMarksDraft, setIaMarksDraft] = useState({});
  const [isSubmittingIaMarks, setIsSubmittingIaMarks] = useState(false);
  const [iaExcelFileName, setIaExcelFileName] = useState("");
  const [subjectFormStatus, setSubjectStatus] = useState(null);
  const setSubjectFormStatus = (message, isError = false) =>
    setSubjectStatus(message ? { message, isError } : null);
  const isAssessmentSubmitting = isSubmittingAttendance || isSubmittingIaMarks;

  const today = attendanceClock(attendanceNow).date;
  const availablePeriods = availableAttendancePeriods(
    attendanceDate,
    attendanceNow,
  );
  const hasAvailablePeriod = availablePeriods.some(
    (item) => item.classNo === attendancePeriod,
  );

  useEffect(() => {
    const refreshClock = () => setAttendanceNow(new Date());
    const timer = window.setInterval(refreshClock, 15000);
    window.addEventListener("focus", refreshClock);
    return () => {
      window.clearInterval(timer);
      window.removeEventListener("focus", refreshClock);
    };
  }, []);

  useEffect(() => {
    const periods = availableAttendancePeriods(attendanceDate, attendanceNow);
    const selected =
      periods.find((item) => item.classNo === attendancePeriod) ||
      periods.at(-1);
    setAttendancePeriod(selected?.classNo || 0);
    setAttendanceTime(selected?.time || "");
  }, [attendanceDate, attendanceNow, attendancePeriod]);

  useEffect(() => {
    let isCurrent = true;

    if (profileLoading) {
      return () => {
        isCurrent = false;
      };
    }

    if (!facultyId) {
      setAssignedSubjects([]);
      setAssignedSubjectsError("Faculty profile ID is unavailable.");
      setLoading(false);
      return () => {
        isCurrent = false;
      };
    }

    async function loadAssigned() {
      try {
        setLoading(true);
        setAssignedSubjects([]);
        setAssignedSubjectsError("");
        const list = await getFacultyAssignedSubjectsApi(authToken);
        if (isCurrent) setAssignedSubjects(list);
      } catch (err) {
        if (isCurrent) {
          setAssignedSubjects([]);
          setAssignedSubjectsError(
            err.message || "Failed to fetch HOD-assigned subjects.",
          );
        }
      } finally {
        if (isCurrent) setLoading(false);
      }
    }
    loadAssigned();
    return () => {
      isCurrent = false;
    };
  }, [profileLoading, facultyId, authToken]);

  const availableSubjectYears = [
    ...new Set(
      assignedSubjects.map((subject) => subject.academic_year).filter(Boolean),
    ),
  ].sort((a, b) => b.localeCompare(a));

  const availableSubjectSemesters = [
    ...new Set(
      assignedSubjects
        .filter((subject) => subject.academic_year === subjectAcademicYear)
        .map((subject) => String(subject.semester)),
    ),
  ].sort((a, b) => Number(a) - Number(b));

  const availableSubjects = assignedSubjects
    .filter(
      (subject) =>
        subject.academic_year === subjectAcademicYear &&
        String(subject.semester) === subjectSemester,
    )
    .map((subject) => ({
      ...subject,
      id: `${subject.subject_code}|${subject.semester}|${subject.section}|${subject.academic_year}`,
      code: subject.subject_code,
      name: subject.subject_name,
    }));

  const selectedSubject = availableSubjects.find(
    (subject) => subject.id === selectedSubjectId,
  );
  const selectedSubjectCode = selectedSubject?.code;
  const selectedSubjectSemester = selectedSubject?.semester;
  const selectedSubjectSection = selectedSubject?.section;
  const selectedSubjectAcademicYear = selectedSubject?.academic_year;
  const selectedSubjectCategory =
    selectedSubject?.category ??
    selectedSubject?.subject_category ??
    selectedSubject?.subject_type ??
    selectedSubject?.subjectType;
  const selectedSubjectCredits =
    selectedSubject?.credits ?? selectedSubject?.credit_count;
  const selectedSubjectTeachingHours =
    selectedSubject?.teaching_hours ??
    selectedSubject?.teachingHours ??
    selectedSubject?.hours_per_week ??
    selectedSubject?.hoursPerWeek ??
    selectedSubject?.total_hours ??
    selectedSubject?.totalHours;

  const refreshSelectedSubjectRoster = async () => {
    if (!selectedSubject || !authToken) return [];
    const students = await getFacultySubjectRosterApi({
      token: authToken,
      subjectCode: selectedSubject.code,
      semester: selectedSubject.semester,
      section: selectedSubject.section,
      academicYear: selectedSubject.academic_year,
      attendanceDate,
    });
    setSubjectRoster(students);
    return students;
  };

  useEffect(() => {
    if (!selectedSubjectCode || !facultyId || !authToken) {
      setSubjectRoster([]);
      setSubjectRosterError("");
      setSubjectRosterLoading(false);
      return undefined;
    }

    let isCurrent = true;
    setSubjectRoster([]);
    setSubjectRosterError("");
    setSubjectRosterLoading(true);
    getFacultySubjectRosterApi({
      token: authToken,
      subjectCode: selectedSubjectCode,
      semester: selectedSubjectSemester,
      section: selectedSubjectSection,
      academicYear: selectedSubjectAcademicYear,
      attendanceDate,
    })
      .then((students) => {
        if (isCurrent) setSubjectRoster(students);
      })
      .catch((error) => {
        if (isCurrent) {
          setSubjectRosterError(
            error.message || "Failed to fetch students for this subject.",
          );
        }
      })
      .finally(() => {
        if (isCurrent) setSubjectRosterLoading(false);
      });

    return () => {
      isCurrent = false;
    };
  }, [
    selectedSubjectId,
    selectedSubjectCode,
    selectedSubjectSemester,
    selectedSubjectSection,
    selectedSubjectAcademicYear,
    attendanceDate,
    facultyId,
    authToken,
  ]);

  const handleIaExcelUpload = async (event) => {
    const file = event.target.files?.[0];
    if (!file) return;

    try {
      const data = await file.arrayBuffer();
      const workbook = XLSX.read(data, { type: "array" });
      const firstSheet = workbook.Sheets[workbook.SheetNames[0]];
      const rows = XLSX.utils.sheet_to_json(firstSheet, {
        defval: "",
        raw: false,
      });

      if (rows.length === 0) {
        showToast("The Excel file does not contain any student rows.");
        event.target.value = "";
        return;
      }

      let importedCount = 0;
      const nextDraft = { ...iaMarksDraft };
      const limits = { ia1: 25, ia2: 25, external: 50 };

      rows.forEach((row) => {
        const normalized = Object.fromEntries(
          Object.entries(row).map(([key, value]) => [
            key
              .trim()
              .toLowerCase()
              .replace(/[^a-z0-9]/g, ""),
            String(value).trim(),
          ]),
        );
        const usn =
          normalized.usn ||
          normalized.studentid ||
          normalized.registrationnumber ||
          normalized.rollnumber;
        const student = subjectRoster.find(
          (record) => record.studentId.toLowerCase() === usn.toLowerCase(),
        );
        if (!student) return;

        const readMark = (keys) =>
          keys
            .map((key) => normalized[key])
            .find((value) => value !== undefined);
        const draftKey = `${selectedSubject.id}-${student.studentId}`;
        const current = iaMarksDraft[draftKey] || {
          ia1: student.iaMarks?.ia1 ?? "",
          ia2: student.iaMarks?.ia2 ?? "",
          task1: student.iaMarks?.task1 ?? "",
          task2: student.iaMarks?.task2 ?? "",
          external: student.iaMarks?.external ?? "",
        };

        const imported = { ...current };
        [
          ["ia1", ["ia1"]],
          ["ia2", ["ia2"]],
          ["task1", ["task1", "taski"]],
          ["task2", ["task2", "taskii"]],
          ["external", ["external", "externalmarks"]],
        ].forEach(([field, keys]) => {
          const rawValue = readMark(keys);
          if (rawValue !== undefined && rawValue !== "") {
            const value = Number(rawValue);
            if (Number.isFinite(value)) {
              imported[field] = limits[field]
                ? Math.max(0, Math.min(value, limits[field]))
                : Math.max(0, value);
            }
          }
        });

        nextDraft[draftKey] = imported;
        importedCount += 1;
      });

      setIaMarksDraft(nextDraft);
      setIaExcelFileName(file.name);
      setSubjectFormStatus(
        importedCount > 0
          ? `Imported IA marks for ${importedCount} student${importedCount === 1 ? "" : "s"} from ${file.name}.`
          : "No matching USN records were found in the uploaded file.",
      );
    } catch {
      setSubjectFormStatus(
        "Unable to read the uploaded Excel file. Please check the format.",
        true,
      );
    }

    event.target.value = "";
  };

  const handleDownloadIaTemplate = () => {
    if (!selectedSubject || subjectRoster.length === 0) return;

    const templateRows = subjectRoster.map((record) => ({
      USN: record.studentId,
      "Student Name": record.studentName,
      IA1: "",
      IA2: "",
      "Task 1": "",
      "Task 2": "",
      External: "",
    }));
    const worksheet = XLSX.utils.json_to_sheet(templateRows);
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, "IA Marks");
    XLSX.writeFile(workbook, `${selectedSubject.code}_IA_Marks_Template.xlsx`);
  };

  const handleAttendanceSubmit = async (event) => {
    event.preventDefault();
    if (!selectedSubject || !authToken || subjectRoster.length === 0) return;

    if (
      !availableAttendancePeriods(attendanceDate).some(
        (period) => period.classNo === attendancePeriod,
      )
    ) {
      setSubjectFormStatus(
        "Select today or an earlier date and a period that has already started.",
        true,
      );
      return;
    }

    const students = subjectRoster.map((record) => {
      const attendanceKey = `${selectedSubject.id}-${attendanceDate}-${record.studentId}`;
      const statuses =
        dailyAttendanceStatus[attendanceKey] ||
        Array.from(
          { length: CLASS_SCHEDULE.length },
          (_, index) => record.attendanceByPeriod?.[index] || "P",
        );
      return {
        studentId: record.studentId,
        status: statuses[attendancePeriod - 1] || "P",
      };
    });

    setIsSubmittingAttendance(true);
    setSubjectFormStatus("");
    try {
      if (selectedSubject) {
        saveLessonExecution(facultyId, selectedSubject, lessonExecution);
      }
      await submitFacultyAttendanceApi(authToken, {
        subjectCode: selectedSubject.code,
        subjectName: selectedSubject.name,
        academicYear: selectedSubject.academic_year,
        semester: selectedSubject.semester,
        section: selectedSubject.section,
        attendanceDate,
        period: attendancePeriod,
        students,
      });
      setSubjectFormStatus("Attendance saved successfully.");
      try {
        await refreshSelectedSubjectRoster();
      } catch (refreshError) {
        setSubjectFormStatus(
          `Attendance saved, but the roster could not refresh: ${refreshError.message}`,
        );
      }
    } catch (error) {
      setSubjectFormStatus(error.message || "Failed to save attendance.", true);
    } finally {
      setIsSubmittingAttendance(false);
    }
  };

  const handleIaMarksSubmit = async () => {
    if (!selectedSubject || !authToken || subjectRoster.length === 0) return;

    const marks = subjectRoster.map((record) => {
      const draftKey = `${selectedSubject.id}-${record.studentId}`;
      const draft = iaMarksDraft[draftKey] || {
        ia1: record.iaMarks?.ia1 ?? "",
        ia2: record.iaMarks?.ia2 ?? "",
        task1: record.iaMarks?.task1 ?? "",
        task2: record.iaMarks?.task2 ?? "",
        external: record.iaMarks?.external ?? "",
      };
      return {
        studentId: record.studentId,
        studentName: record.studentName,
        ia1: draft.ia1,
        ia2: draft.ia2,
        task1: draft.task1,
        task2: draft.task2,
        external: draft.external,
      };
    });

    setIsSubmittingIaMarks(true);
    setSubjectFormStatus("");
    try {
      await submitFacultyIaMarksApi(authToken, {
        subjectCode: selectedSubject.code,
        subjectName: selectedSubject.name,
        academicYear: selectedSubject.academic_year,
        semester: selectedSubject.semester,
        section: selectedSubject.section,
        source: iaExcelFileName ? "Excel Upload" : "Manual Entry",
        marks,
      });

      setSubjectFormStatus("IA marks saved successfully.");
      try {
        await refreshSelectedSubjectRoster();
      } catch (refreshError) {
        setSubjectFormStatus(
          `IA marks saved, but the roster could not refresh: ${refreshError.message}`,
        );
      }
    } catch (error) {
      setSubjectFormStatus(error.message || "Failed to save IA marks.", true);
    } finally {
      setIsSubmittingIaMarks(false);
    }
  };

  return (
    <section className="erp-card-container subject-handling-card">
      <div className="erp-card-toolbar">
        <div>
          <h2 className="toolbar-heading">Subject Details</h2>
          <p className="toolbar-subheading">
            Select an academic year, semester and subject to view attendance or
            IA marks.
          </p>
        </div>
      </div>

      <div className="subject-handling-content">
        {loading && (
          <div className="subject-empty-state" role="status">
            Loading subjects assigned by the HOD...
          </div>
        )}
        {!loading && assignedSubjectsError && (
          <div className="subject-empty-state" role="alert">
            {assignedSubjectsError}
          </div>
        )}
        {!loading &&
          !assignedSubjectsError &&
          assignedSubjects.length === 0 && (
            <div className="subject-empty-state" role="status">
              No subjects have been assigned to your faculty account by the HOD.
            </div>
          )}
        <div className="subject-selection-grid">
          <div className="pub-form-field">
            <label className="pub-field-label" htmlFor="subject-academic-year">
              Academic Year
            </label>
            <select
              id="subject-academic-year"
              className="pub-form-input pub-form-select"
              value={subjectAcademicYear}
              disabled={
                loading ||
                isAssessmentSubmitting ||
                Boolean(assignedSubjectsError) ||
                availableSubjectYears.length === 0
              }
              onChange={(event) => {
                const academicYear = event.target.value;
                setSubjectAcademicYear(academicYear);
                setSubjectSemester("");
                setSelectedSubjectId("");
                setSubjectAssessmentTab("attendance");
                setSubjectFormStatus("");
                setIaExcelFileName("");
              }}
            >
              <option value="">Select academic year</option>
              {availableSubjectYears.map((year) => (
                <option key={year} value={year}>
                  {year}
                </option>
              ))}
            </select>
          </div>

          <div className="pub-form-field">
            <label className="pub-field-label" htmlFor="subject-semester">
              Semester
            </label>
            <select
              id="subject-semester"
              className="pub-form-input pub-form-select"
              value={subjectSemester}
              disabled={
                loading ||
                isAssessmentSubmitting ||
                Boolean(assignedSubjectsError) ||
                !subjectAcademicYear
              }
              onChange={(event) => {
                setSubjectSemester(event.target.value);
                setSelectedSubjectId("");
                setSubjectAssessmentTab("attendance");
                setSubjectFormStatus("");
                setIaExcelFileName("");
              }}
            >
              <option value="">Select semester</option>
              {availableSubjectSemesters.map((semester) => (
                <option key={semester} value={semester}>
                  Semester {semester}
                </option>
              ))}
            </select>
          </div>

          <div className="pub-form-field">
            <label className="pub-field-label" htmlFor="subject-selection">
              Subject
            </label>
            <select
              id="subject-selection"
              className="pub-form-input pub-form-select"
              value={selectedSubjectId}
              disabled={
                loading ||
                isAssessmentSubmitting ||
                Boolean(assignedSubjectsError) ||
                !subjectSemester
              }
              onChange={(event) => {
                const nextId = event.target.value;
                setSelectedSubjectId(nextId);
                const nextSubject = availableSubjects.find(
                  (subj) => subj.id === nextId,
                );
                setLessonExecution(
                  nextSubject
                    ? loadLessonExecution(facultyId, nextSubject)
                    : createDefaultLessonExecution(),
                );
                setSubjectAssessmentTab("attendance");
                setSubjectFormStatus("");
                setIaExcelFileName("");
              }}
            >
              <option value="">Select subject</option>
              {availableSubjects.map((subject) => (
                <option key={subject.id} value={subject.id}>
                  {subject.code} - {subject.name} ({subject.section})
                </option>
              ))}
            </select>
          </div>
        </div>

        {selectedSubject ? (
          <div className="subject-assessment-panel">
            <div className="subject-selected-summary">
              <div className="subject-summary-hero">
                <div className="subject-summary-heading">
                  <div className="subject-summary-badges">
                    <span className="subject-code-pill">
                      {selectedSubject.code}
                    </span>
                    {selectedSubjectCategory && (
                      <span className="subject-category-pill">
                        {selectedSubjectCategory}
                      </span>
                    )}
                  </div>
                  <h3 className="subject-summary-title">
                    {selectedSubject.name}
                  </h3>
                </div>
                <div className="subject-summary-context-pill">
                  <span>
                    {selectedSubject.academic_year || "—"} · Semester{" "}
                    {selectedSubject.semester} ·{" "}
                    {selectedSubject.section || "—"}
                  </span>
                </div>
              </div>

              <div className="subject-summary-meta-grid">
                <div className="subject-summary-item">
                  <span>Subject Code</span>
                  <strong>{selectedSubject.code}</strong>
                </div>
                <div className="subject-summary-item">
                  <span>Semester</span>
                  <strong>Semester {selectedSubject.semester}</strong>
                </div>
                <div className="subject-summary-item">
                  <span>Section</span>
                  <strong>{selectedSubject.section || "—"}</strong>
                </div>
                <div className="subject-summary-item">
                  <span>Academic Year</span>
                  <strong>{selectedSubject.academic_year || "—"}</strong>
                </div>
                <div className="subject-summary-item">
                  <span>Category</span>
                  <strong>{selectedSubjectCategory || "—"}</strong>
                </div>
                <div className="subject-summary-item">
                  <span>Credits</span>
                  <strong>{selectedSubjectCredits ?? "—"}</strong>
                </div>
                <div className="subject-summary-item">
                  <span>Teaching Hours</span>
                  <strong>{selectedSubjectTeachingHours ?? "—"}</strong>
                </div>
                <div className="subject-summary-item">
                  <span>Curriculum Scheme</span>
                  <strong>{selectedSubject.scheme_year ?? "—"}</strong>
                </div>
              </div>
            </div>

            <div
              className="subject-assessment-tabs"
              role="tablist"
              aria-label="Subject assessment view"
            >
              <button
                type="button"
                disabled={isAssessmentSubmitting}
                role="tab"
                aria-selected={subjectAssessmentTab === "attendance"}
                className={
                  subjectAssessmentTab === "attendance" ? "active" : ""
                }
                onClick={() => setSubjectAssessmentTab("attendance")}
              >
                Attendance & Delivery Report
              </button>
              <button
                type="button"
                disabled={isAssessmentSubmitting}
                role="tab"
                aria-selected={subjectAssessmentTab === "ia"}
                className={subjectAssessmentTab === "ia" ? "active" : ""}
                onClick={() => setSubjectAssessmentTab("ia")}
              >
                IA Marks
              </button>
            </div>

            {subjectAssessmentTab === "attendance" ? (
              <form
                className="daily-entry-form"
                onSubmit={handleAttendanceSubmit}
              >
                <section className="subject-entry-section">
                  <div className="subject-entry-heading">
                    <div>
                      <span className="subject-entry-kicker">
                        Daily Attendance
                      </span>
                      <h3>Student Attendance</h3>
                    </div>
                  </div>
                  <div className="attendance-selection-grid">
                    <label>
                      Date
                      <input
                        type="date"
                        value={attendanceDate}
                        max={today}
                        disabled={isAssessmentSubmitting}
                        onChange={(event) => {
                          const date = event.target.value;
                          if (date > attendanceClock().date) {
                            setSubjectFormStatus(
                              "Attendance cannot be entered for a future date.",
                              true,
                            );
                            return;
                          }
                          setAttendanceDate(date);
                        }}
                      />
                    </label>
                    <label>
                      Time
                      <select
                        value={hasAvailablePeriod ? attendanceTime : ""}
                        disabled={
                          isAssessmentSubmitting ||
                          availablePeriods.length === 0
                        }
                        onChange={(event) => {
                          const period = CLASS_SCHEDULE.find(
                            (item) => item.time === event.target.value,
                          );
                          setAttendanceTime(event.target.value);
                          if (period) setAttendancePeriod(period.classNo);
                        }}
                      >
                        {availablePeriods.length === 0 && (
                          <option value="">No periods available yet</option>
                        )}
                        {availablePeriods.map((period) => (
                          <React.Fragment key={period.classNo}>
                            <option value={period.time}>{period.time}</option>
                            {period.classNo === 4 &&
                              availablePeriods.some(
                                (item) => item.classNo === 5,
                              ) && (
                                <option disabled value="lunch-break">
                                  1:00pm - 2:00pm (Lunch Break)
                                </option>
                              )}
                          </React.Fragment>
                        ))}
                      </select>
                    </label>
                    <label>
                      Period
                      <select
                        value={hasAvailablePeriod ? attendancePeriod : ""}
                        disabled={
                          isAssessmentSubmitting ||
                          availablePeriods.length === 0
                        }
                        onChange={(event) => {
                          const period = Number(event.target.value);
                          setAttendancePeriod(period);
                          setAttendanceTime(CLASS_SCHEDULE[period - 1].time);
                        }}
                      >
                        {availablePeriods.length === 0 && (
                          <option value="">No periods available yet</option>
                        )}
                        {availablePeriods.map((period) => (
                          <option key={period.classNo} value={period.classNo}>
                            Period {period.classNo}
                          </option>
                        ))}
                      </select>
                    </label>
                  </div>
                  <div className="erp-table-responsive">
                    <table className="erp-data-table daily-attendance-table">
                      <thead>
                        <tr>
                          <th>Sl. No.</th>
                          <th>USN</th>
                          <th>Student Name</th>
                          <th>
                            {hasAvailablePeriod
                              ? `Period ${attendancePeriod}`
                              : "No period available"}
                            <small>
                              {hasAvailablePeriod ? attendanceTime : ""}
                            </small>
                            <small>
                              {new Date(
                                `${attendanceDate}T00:00:00`,
                              ).toLocaleDateString("en-IN")}
                            </small>
                            <small>P / A</small>
                          </th>
                          <th>Attendance %</th>
                        </tr>
                      </thead>
                      <tbody>
                        {subjectRosterLoading ? (
                          <tr>
                            <td colSpan="5">Loading enrolled students...</td>
                          </tr>
                        ) : subjectRosterError ? (
                          <tr>
                            <td colSpan="5">{subjectRosterError}</td>
                          </tr>
                        ) : subjectRoster.length === 0 ? (
                          <tr>
                            <td colSpan="5">
                              No students match this subject's department,
                              academic year, semester, and section.
                            </td>
                          </tr>
                        ) : (
                          subjectRoster.map((record, index) => {
                            const attendanceKey = `${selectedSubject.id}-${attendanceDate}-${record.studentId}`;
                            const statuses =
                              dailyAttendanceStatus[attendanceKey] ||
                              Array.from(
                                { length: CLASS_SCHEDULE.length },
                                (_, periodIndex) =>
                                  record.attendanceByPeriod?.[periodIndex] ||
                                  "P",
                              );
                            const selectedStatus =
                              statuses[attendancePeriod - 1] || "P";
                            return (
                              <tr key={record.studentId}>
                                <td>{index + 1}</td>
                                <td className="cell-code">
                                  {record.studentId}
                                </td>
                                <td>{record.studentName}</td>
                                <td>
                                  <button
                                    type="button"
                                    disabled={
                                      isAssessmentSubmitting ||
                                      !hasAvailablePeriod ||
                                      subjectRosterLoading
                                    }
                                    className={`attendance-mark-button ${
                                      selectedStatus === "P"
                                        ? "present"
                                        : "absent"
                                    }`}
                                    title="Click to toggle Present / Absent"
                                    onClick={() => {
                                      const initialStatuses = Array.from(
                                        { length: CLASS_SCHEDULE.length },
                                        (_, periodIndex) =>
                                          record.attendanceByPeriod?.[
                                            periodIndex
                                          ] || "P",
                                      );
                                      setDailyAttendanceStatus((current) => ({
                                        ...current,
                                        [attendanceKey]: (
                                          current[attendanceKey] ||
                                          initialStatuses
                                        ).map((value, periodIndex) =>
                                          periodIndex === attendancePeriod - 1
                                            ? value === "P"
                                              ? "A"
                                              : "P"
                                            : value,
                                        ),
                                      }));
                                    }}
                                  >
                                    {selectedStatus}
                                  </button>
                                </td>
                                <td>
                                  <strong className="attendance-percent">
                                    {record.attendancePercent == null
                                      ? "—"
                                      : `${Number(record.attendancePercent).toFixed(1)}%`}
                                  </strong>
                                </td>
                              </tr>
                            );
                          })
                        )}
                      </tbody>
                    </table>
                  </div>
                </section>

                <section className="subject-entry-section lesson-entry-section">
                  <div className="subject-entry-heading">
                    <div>
                      <span className="subject-entry-kicker">
                        Lesson Plan Execution
                      </span>
                      <h3>Daily Delivery Report</h3>
                    </div>
                    <span className="delivery-period-pill">
                      {hasAvailablePeriod
                        ? `Period ${attendancePeriod} | ${attendanceTime}`
                        : "No period has started yet"}
                    </span>
                  </div>
                  <div className="lesson-plan-grid">
                    {!hasAvailablePeriod && (
                      <p>
                        Select a past date, or wait until today's first period
                        starts at 9:00 AM.
                      </p>
                    )}
                    {(hasAvailablePeriod
                      ? [lessonExecution[attendancePeriod - 1]]
                      : []
                    ).map((lesson) => {
                      const index = attendancePeriod - 1;
                      return (
                        <article className="lesson-plan-card" key={index}>
                          <div className="lesson-card-header">
                            <strong>Class {index + 1}</strong>
                            <span>{CLASS_SCHEDULE[index].time}</span>
                          </div>
                          <div className="lesson-approved-plan">
                            <span>Planned Topic</span>
                            <strong>{lesson.plannedTopic}</strong>
                            <small>
                              Approved Lesson Plan: Unit {index + 1}
                            </small>
                          </div>
                          <div className="lesson-entry-fields">
                            <label>
                              Actual Topic Covered
                              <input
                                type="text"
                                value={lesson.actualTopic}
                                placeholder="Enter topic covered"
                                onChange={(event) =>
                                  updateLessonExecutionField(
                                    index,
                                    "actualTopic",
                                    event.target.value,
                                  )
                                }
                              />
                            </label>
                            <label>
                              Execution Status
                              <select
                                value={lesson.status}
                                onChange={(event) =>
                                  updateLessonExecutionField(
                                    index,
                                    "status",
                                    event.target.value,
                                  )
                                }
                              >
                                <option value="">Select status</option>
                                <option value="Completed">Completed</option>
                                <option value="Partial">Partial</option>
                                <option value="Not Covered">Not Covered</option>
                              </select>
                            </label>
                            <label>
                              Execution Remarks
                              <textarea
                                rows="2"
                                value={lesson.remarks}
                                placeholder="Add remarks"
                                onChange={(event) =>
                                  updateLessonExecutionField(
                                    index,
                                    "remarks",
                                    event.target.value,
                                  )
                                }
                              />
                            </label>
                          </div>
                        </article>
                      );
                    })}
                  </div>
                </section>

                {subjectFormStatus && (
                  <Toast
                    message={subjectFormStatus.message}
                    type={subjectFormStatus.isError ? "error" : "success"}
                    onClose={() => setSubjectFormStatus("")}
                  />
                )}
                <div className="subject-form-actions">
                  <button
                    type="submit"
                    className="subject-submit-button"
                    disabled={
                      isSubmittingAttendance ||
                      !hasAvailablePeriod ||
                      subjectRosterLoading ||
                      subjectRoster.length === 0 ||
                      Boolean(subjectRosterError)
                    }
                  >
                    {isSubmittingAttendance
                      ? "Saving Attendance..."
                      : "Submit Attendance & Report"}
                  </button>
                </div>
              </form>
            ) : (
              <form
                className="ia-entry-form"
                onSubmit={(event) => {
                  event.preventDefault();
                  handleIaMarksSubmit();
                }}
              >
                <section className="subject-entry-section ia-entry-section">
                  <div className="subject-entry-heading">
                    <div>
                      <span className="subject-entry-kicker">
                        Internal Assessment
                      </span>
                      <h3>IA Marks Entry</h3>
                    </div>
                    <span className="delivery-period-pill">
                      Maximum marks enforced
                    </span>
                  </div>
                  <div className="ia-upload-toolbar">
                    <div className="ia-upload-copy">
                      <strong>Upload Excel Marks</strong>
                      <span>
                        Upload .xlsx, .xls or .csv using USN as the matching
                        field.
                      </span>
                    </div>
                    <div className="ia-upload-actions">
                      <button
                        type="button"
                        className="btn-secondary-action"
                        onClick={handleDownloadIaTemplate}
                        disabled={
                          isAssessmentSubmitting ||
                          subjectRosterLoading ||
                          subjectRoster.length === 0
                        }
                      >
                        <Download size={14} />
                        <span>Download Template</span>
                      </button>
                      <label
                        className="ia-upload-button"
                        htmlFor="ia-marks-excel"
                      >
                        <Upload size={14} />
                        <span>Upload Excel</span>
                      </label>
                      <input
                        id="ia-marks-excel"
                        type="file"
                        accept=".xlsx,.xls,.csv"
                        disabled={
                          isAssessmentSubmitting ||
                          subjectRosterLoading ||
                          subjectRoster.length === 0
                        }
                        onChange={handleIaExcelUpload}
                      />
                    </div>
                    {iaExcelFileName && (
                      <p className="ia-upload-file">
                        Imported file: <strong>{iaExcelFileName}</strong>
                      </p>
                    )}
                  </div>
                  <div className="erp-table-responsive">
                    <table className="erp-data-table ia-marks-table">
                      <thead>
                        <tr>
                          <th>Sl. No.</th>
                          <th>USN</th>
                          <th>Student Name</th>
                          {IA_MARK_COLUMNS.map(({ field, label, maximum }) => (
                            <th key={field} scope="col">
                              {label}
                              {maximum != null && <small> /{maximum}</small>}
                            </th>
                          ))}
                        </tr>
                      </thead>
                      <tbody>
                        {subjectRosterLoading ? (
                          <tr>
                            <td colSpan={IA_TABLE_COLUMN_COUNT}>
                              Loading enrolled students...
                            </td>
                          </tr>
                        ) : subjectRosterError ? (
                          <tr>
                            <td colSpan={IA_TABLE_COLUMN_COUNT}>
                              {subjectRosterError}
                            </td>
                          </tr>
                        ) : subjectRoster.length === 0 ? (
                          <tr>
                            <td colSpan={IA_TABLE_COLUMN_COUNT}>
                              No students match this subject's department,
                              academic year, semester, and section.
                            </td>
                          </tr>
                        ) : (
                          subjectRoster.map((record, index) => {
                            const draftKey = `${selectedSubject.id}-${record.studentId}`;
                            const draft = iaMarksDraft[draftKey] || {
                              ia1: record.iaMarks?.ia1 ?? "",
                              ia2: record.iaMarks?.ia2 ?? "",
                              task1: record.iaMarks?.task1 ?? "",
                              task2: record.iaMarks?.task2 ?? "",
                              external: record.iaMarks?.external ?? "",
                            };
                            const updateIa = (field, value, maximum = null) => {
                              const parsed = readIaMark(value);
                              const numericValue =
                                parsed == null
                                  ? ""
                                  : Math.max(
                                      0,
                                      Math.min(parsed, maximum ?? Infinity),
                                    );
                              setIaMarksDraft((current) => ({
                                ...current,
                                [draftKey]: {
                                  ...(current[draftKey] ?? draft),
                                  [field]: numericValue,
                                },
                              }));
                            };
                            const results = {
                              ...calculateIaResults(draft),
                              creditPoints: selectedSubjectCredits,
                            };
                            return (
                              <tr key={record.studentId}>
                                <td>{index + 1}</td>
                                <td className="cell-code">
                                  {record.studentId}
                                </td>
                                <td>{record.studentName}</td>
                                {IA_MARK_COLUMNS.map(
                                  ({ field, label, maximum, editable }) => (
                                    <td key={field}>
                                      {editable ? (
                                        <input
                                          className="ia-mark-input"
                                          type="number"
                                          min="0"
                                          max={maximum}
                                          step="any"
                                          disabled={isSubmittingIaMarks}
                                          aria-label={`${label} marks for ${record.studentName}`}
                                          value={draft[field]}
                                          onChange={(event) =>
                                            updateIa(
                                              field,
                                              event.target.value,
                                              maximum,
                                            )
                                          }
                                        />
                                      ) : (
                                        formatIaResult(results[field])
                                      )}
                                    </td>
                                  ),
                                )}
                              </tr>
                            );
                          })
                        )}
                      </tbody>
                    </table>
                  </div>
                </section>
                {subjectFormStatus && (
                  <Toast
                    message={subjectFormStatus.message}
                    type={subjectFormStatus.isError ? "error" : "success"}
                    onClose={() => setSubjectFormStatus("")}
                  />
                )}
                <div className="subject-form-actions">
                  <button
                    type="submit"
                    className="subject-submit-button"
                    disabled={
                      isSubmittingIaMarks ||
                      subjectRosterLoading ||
                      subjectRoster.length === 0 ||
                      Boolean(subjectRosterError)
                    }
                  >
                    {/* <Check size={17} /> */}
                    {isSubmittingIaMarks
                      ? "Saving IA Marks..."
                      : "Submit IA Marks"}
                  </button>
                </div>
              </form>
            )}
          </div>
        ) : (
          <div className="subject-empty-state" role="status">
            Select a subject to view its attendance and IA marks.
          </div>
        )}
      </div>
    </section>
  );
}
