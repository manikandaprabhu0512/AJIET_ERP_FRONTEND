import React, { useState, useEffect } from "react";
import {
  Download,
  FileText,
} from "lucide-react";
import AcademicYearPicker from "../components/AcademicYearPicker";
import { matchesAcademicYearFilter } from "../utils/academicYearUtils";
import { loadLessonExecution } from "../utils/lessonPlanStorage";
import {
  exportAttendanceReport,
  exportConsolidatedAchievementReport,
  exportLessonPlanReport,
  exportSubjectDetailsReport,
} from "../utils/facultyReportsExport";
import {
  getFacultyAchievementsApi,
  getFacultyAssignedSubjectsApi,
  getFacultyAttendanceReportApi,
  getFacultySubjectRosterApi,
} from "../../../services/apiService";

const REPORT_TYPES = [
  {
    id: "achievements",
    title: "Consolidated Achievement Report",
  },
  {
    id: "subject-details",
    title: "Subject Details Report",
  },
  {
    id: "lesson-plan",
    title: "Lesson Plan Report",
  },
  {
    id: "attendance",
    title: "Attendance Report",
  },
];

export default function FacultyReportsTab({
  authToken,
  profileLoading,
  profileData,
  currentUser,
  showToast,
}) {
  const [selectedReport, setSelectedReport] = useState("achievements");

  // Achievements state for Consolidated Report
  const [achievementsData, setAchievementsData] = useState(null);
  const [achievementsLoading, setAchievementsLoading] = useState(true);
  const [achYearFilter, setAchYearFilter] = useState("All");

  // Assigned Subjects state (shared across Subject Details, Lesson Plan, Attendance)
  const [assignedSubjects, setAssignedSubjects] = useState([]);
  const [subjectsLoading, setSubjectsLoading] = useState(true);

  // Subject Details Report criteria
  const [subjectReportYear, setSubjectReportYear] = useState("All");
  const [subjectReportSemester, setSubjectReportSemester] = useState("All");
  const [exportingSubjects, setExportingSubjects] = useState(false);

  // Lesson Plan Report criteria
  const [lessonYear, setLessonYear] = useState("All");
  const [lessonSemester, setLessonSemester] = useState("All");
  const [lessonSubjectId, setLessonSubjectId] = useState("ALL");

  // Attendance Report required criteria: Academic Year, Semester, Subject
  const [attYear, setAttYear] = useState("");
  const [attSemester, setAttSemester] = useState("");
  const [attSubjectId, setAttSubjectId] = useState("");
  const [attendanceReport, setAttendanceReport] = useState(null);
  const [attendanceLoading, setAttendanceLoading] = useState(false);
  const [attendanceError, setAttendanceError] = useState("");

  const resolvedFacultyId = (
    profileData.facultyId ||
    currentUser?.username ||
    ""
  )
    .trim()
    .toUpperCase();

  useEffect(() => {
    if (profileLoading && !resolvedFacultyId) return undefined;
    if (!resolvedFacultyId) {
      setAchievementsLoading(false);
      return undefined;
    }

    let isCurrent = true;
    setAchievementsLoading(true);
    getFacultyAchievementsApi(resolvedFacultyId, authToken)
      .then((data) => {
        if (isCurrent) setAchievementsData(data || null);
      })
      .catch(() => {
        if (isCurrent) setAchievementsData(null);
      })
      .finally(() => {
        if (isCurrent) setAchievementsLoading(false);
      });

    return () => {
      isCurrent = false;
    };
  }, [profileLoading, resolvedFacultyId, authToken]);

  useEffect(() => {
    if (profileLoading && !resolvedFacultyId) return undefined;
    if (!resolvedFacultyId || !authToken) {
      setSubjectsLoading(false);
      return undefined;
    }

    let isCurrent = true;
    setSubjectsLoading(true);
    getFacultyAssignedSubjectsApi(authToken)
      .then((list) => {
        if (isCurrent) setAssignedSubjects(list || []);
      })
      .catch(() => {
        if (isCurrent) setAssignedSubjects([]);
      })
      .finally(() => {
        if (isCurrent) setSubjectsLoading(false);
      });

    return () => {
      isCurrent = false;
    };
  }, [profileLoading, resolvedFacultyId, authToken]);

  const availableSubjectYears = [
    ...new Set(
      assignedSubjects.map((subj) => subj.academic_year).filter(Boolean),
    ),
  ].sort((a, b) => b.localeCompare(a));

  const getSemestersForYear = (yearVal) =>
    [
      ...new Set(
        assignedSubjects
          .filter(
            (subj) =>
              yearVal === "All" ||
              !yearVal ||
              subj.academic_year === yearVal,
          )
          .map((subj) => String(subj.semester)),
      ),
    ].sort((a, b) => Number(a) - Number(b));

  const buildSubjectKey = (subject) =>
    `${subject.subject_code}|${subject.semester}|${subject.section}|${subject.academic_year}`;

  // Filtered Subjects for Subject Details Report
  const filteredReportSubjects = assignedSubjects.filter(
    (subj) =>
      (subjectReportYear === "All" ||
        subj.academic_year === subjectReportYear) &&
      (subjectReportSemester === "All" ||
        String(subj.semester) === subjectReportSemester),
  );

  // Filtered Subjects for Lesson Plan Report
  const lessonScopedSubjects = assignedSubjects.filter(
    (subj) =>
      (lessonYear === "All" || subj.academic_year === lessonYear) &&
      (lessonSemester === "All" || String(subj.semester) === lessonSemester),
  );
  const selectedLessonSubjects =
    lessonSubjectId === "ALL"
      ? lessonScopedSubjects
      : lessonScopedSubjects.filter(
          (subj) => buildSubjectKey(subj) === lessonSubjectId,
        );

  // Attendance cascading options
  const attSemesters = attYear ? getSemestersForYear(attYear) : [];
  const attSubjects = assignedSubjects.filter(
    (subj) =>
      subj.academic_year === attYear && String(subj.semester) === attSemester,
  );
  const selectedAttSubject = attSubjects.find(
    (subj) => buildSubjectKey(subj) === attSubjectId,
  );
  const selectedAttCode = selectedAttSubject?.subject_code;
  const selectedAttSem = selectedAttSubject?.semester;
  const selectedAttSec = selectedAttSubject?.section;
  const selectedAttYr = selectedAttSubject?.academic_year;

  useEffect(() => {
    if (!selectedAttCode || !authToken) {
      setAttendanceReport(null);
      setAttendanceError("");
      setAttendanceLoading(false);
      return undefined;
    }

    let isCurrent = true;
    setAttendanceLoading(true);
    setAttendanceError("");
    getFacultyAttendanceReportApi({
      token: authToken,
      subjectCode: selectedAttCode,
      semester: selectedAttSem,
      section: selectedAttSec,
      academicYear: selectedAttYr,
    })
      .then((data) => {
        if (isCurrent) setAttendanceReport(data);
      })
      .catch((error) => {
        if (isCurrent) {
          setAttendanceReport(null);
          setAttendanceError(
            error.message || "Failed to load attendance report.",
          );
        }
      })
      .finally(() => {
        if (isCurrent) setAttendanceLoading(false);
      });

    return () => {
      isCurrent = false;
    };
  }, [
    attSubjectId,
    selectedAttCode,
    selectedAttSem,
    selectedAttSec,
    selectedAttYr,
    authToken,
  ]);

  const countByYear = (items = []) =>
    items.filter((item) =>
      matchesAcademicYearFilter(item.academicYear, achYearFilter),
    ).length;

  const achievementCounts = [
    ["Publications", countByYear(achievementsData?.publications)],
    ["Patents", countByYear(achievementsData?.patents)],
    ["Funding", countByYear(achievementsData?.funding)],
    ["Research Guidance", countByYear(achievementsData?.research)],
    ["Awards", countByYear(achievementsData?.awards)],
    ["Workshops", countByYear(achievementsData?.workshops)],
    ["FDP", countByYear(achievementsData?.fdp)],
    [
      "University Responsibility",
      countByYear(achievementsData?.universityResponsibilities),
    ],
  ];

  const handleDownloadSubjectDetails = async () => {
    if (filteredReportSubjects.length === 0) {
      showToast("No assigned subjects match the selected criteria.");
      return;
    }

    setExportingSubjects(true);
    try {
      const todayIso = new Date().toISOString().slice(0, 10);
      const rosterEntries = await Promise.all(
        filteredReportSubjects.map(async (subject) => {
          const key = buildSubjectKey(subject);
          try {
            const students = await getFacultySubjectRosterApi({
              token: authToken,
              subjectCode: subject.subject_code,
              semester: subject.semester,
              section: subject.section,
              academicYear: subject.academic_year,
              attendanceDate: todayIso,
            });
            return [key, students];
          } catch {
            return [key, []];
          }
        }),
      );
      exportSubjectDetailsReport({
        facultyProfile: profileData,
        subjects: filteredReportSubjects,
        rostersByKey: Object.fromEntries(rosterEntries),
        yearFilter: subjectReportYear,
        semesterFilter: subjectReportSemester,
        showToast,
      });
    } finally {
      setExportingSubjects(false);
    }
  };

  const lessonPreviewRows = selectedLessonSubjects.flatMap((subject) =>
    loadLessonExecution(resolvedFacultyId, subject).map((entry) => ({
      subjectCode: subject.subject_code,
      subjectName: subject.subject_name,
      academicYear: subject.academic_year,
      semester: subject.semester,
      section: subject.section,
      ...entry,
    })),
  );

  return (
    <section className="erp-card-container faculty-reports-card">
      <div className="erp-card-toolbar">
        <div>
          <h2 className="toolbar-heading">Reports</h2>
          <p className="toolbar-subheading">
            Generate and download detailed PDF reports for Achievements, Subject
            Details, Lesson Plans, and Attendance.
          </p>
        </div>
      </div>

      <div className="faculty-reports-body">
        <div
          className="faculty-report-selector-grid"
          role="tablist"
          aria-label="Report Categories"
        >
          {REPORT_TYPES.map((report) => {
            const isActive = selectedReport === report.id;
            return (
              <button
                key={report.id}
                type="button"
                role="tab"
                aria-selected={isActive}
                className={`faculty-report-type-card ${isActive ? "active" : ""}`}
                onClick={() => setSelectedReport(report.id)}
              >
                <strong className="faculty-report-type-title">
                  {report.title}
                </strong>
              </button>
            );
          })}
        </div>

        {/* 1. Consolidated Achievement Report */}
        {selectedReport === "achievements" && (
          <div className="faculty-report-panel">
            <div className="faculty-report-controls">
              <div className="pub-filter-group">
                <label className="pub-filter-label" htmlFor="repAchYear">
                  Academic Year:
                </label>
                <AcademicYearPicker
                  id="repAchYear"
                  value={achYearFilter}
                  onChange={setAchYearFilter}
                  allowAll
                  variant="filter"
                  title="Filter Consolidated Achievement Report by Year"
                />
              </div>
              <button
                type="button"
                className="btn-primary-action"
                disabled={achievementsLoading}
                onClick={() =>
                  exportConsolidatedAchievementReport({
                    facultyProfile: profileData,
                    achievementsData,
                    yearFilter: achYearFilter,
                    showToast,
                  })
                }
              >
                <Download size={15} />
                <span>
                  {achievementsLoading
                    ? "Loading Achievements..."
                    : "Download Consolidated PDF"}
                </span>
              </button>
            </div>

            <div className="faculty-report-summary-strip">
              {achievementCounts.map(([label, count]) => (
                <div key={label} className="faculty-report-stat-box">
                  <span>{label}</span>
                  <strong>{count}</strong>
                </div>
              ))}
            </div>
            <p className="faculty-report-note">
              Generates a comprehensive multi-section PDF dossier containing
              executive highlights and detailed records from Publications,
              Patents, Funding, Research Guidance, Awards, Workshops, FDP, and
              University Responsibility.
            </p>
          </div>
        )}

        {/* 2. Subject Details Report */}
        {selectedReport === "subject-details" && (
          <div className="faculty-report-panel">
            <div className="faculty-report-controls">
              <div className="pub-filter-group">
                <label className="pub-filter-label" htmlFor="repSubjYear">
                  Academic Year:
                </label>
                <select
                  id="repSubjYear"
                  className="pub-filter-select"
                  value={subjectReportYear}
                  onChange={(e) => {
                    setSubjectReportYear(e.target.value);
                    setSubjectReportSemester("All");
                  }}
                >
                  <option value="All">All Academic Years</option>
                  {availableSubjectYears.map((yr) => (
                    <option key={yr} value={yr}>
                      {yr}
                    </option>
                  ))}
                </select>
              </div>

              <div className="pub-filter-group">
                <label className="pub-filter-label" htmlFor="repSubjSem">
                  Semester:
                </label>
                <select
                  id="repSubjSem"
                  className="pub-filter-select"
                  value={subjectReportSemester}
                  onChange={(e) => setSubjectReportSemester(e.target.value)}
                >
                  <option value="All">All Semesters</option>
                  {getSemestersForYear(subjectReportYear).map((sem) => (
                    <option key={sem} value={sem}>
                      Semester {sem}
                    </option>
                  ))}
                </select>
              </div>

              <button
                type="button"
                className="btn-primary-action"
                disabled={subjectsLoading || exportingSubjects}
                onClick={handleDownloadSubjectDetails}
              >
                <Download size={15} />
                <span>
                  {exportingSubjects
                    ? "Generating PDF..."
                    : `Download Subject Details PDF (${filteredReportSubjects.length})`}
                </span>
              </button>
            </div>

            {subjectsLoading ? (
              <div className="subject-empty-state">
                Loading assigned subjects...
              </div>
            ) : filteredReportSubjects.length === 0 ? (
              <div className="subject-empty-state">
                No subjects assigned for the selected Academic Year and
                Semester.
              </div>
            ) : (
              <div className="erp-table-responsive achievements-table-wrap">
                <table className="erp-data-table achievements-data-table">
                  <thead>
                    <tr>
                      <th>#</th>
                      <th>Academic Year</th>
                      <th>Semester</th>
                      <th>Section</th>
                      <th>Subject Code</th>
                      <th>Subject Name</th>
                      <th>Category</th>
                      <th>Credits</th>
                      <th>Teaching Hours</th>
                      <th>Scheme</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredReportSubjects.map((subj, idx) => (
                      <tr key={buildSubjectKey(subj)}>
                        <td className="cell-idx">{idx + 1}</td>
                        <td>{subj.academic_year}</td>
                        <td>Semester {subj.semester}</td>
                        <td>{subj.section}</td>
                        <td>
                          <strong>{subj.subject_code}</strong>
                        </td>
                        <td>{subj.subject_name}</td>
                        <td>{subj.subject_type || "—"}</td>
                        <td>{subj.credits ?? "—"}</td>
                        <td>{subj.teaching_hours ?? "—"}</td>
                        <td>{subj.scheme_year ?? "—"}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}

        {/* 3. Lesson Plan Report */}
        {selectedReport === "lesson-plan" && (
          <div className="faculty-report-panel">
            <div className="faculty-report-controls">
              <div className="pub-filter-group">
                <label className="pub-filter-label" htmlFor="repLessonYear">
                  Academic Year:
                </label>
                <select
                  id="repLessonYear"
                  className="pub-filter-select"
                  value={lessonYear}
                  onChange={(e) => {
                    setLessonYear(e.target.value);
                    setLessonSemester("All");
                    setLessonSubjectId("ALL");
                  }}
                >
                  <option value="All">All Academic Years</option>
                  {availableSubjectYears.map((yr) => (
                    <option key={yr} value={yr}>
                      {yr}
                    </option>
                  ))}
                </select>
              </div>

              <div className="pub-filter-group">
                <label className="pub-filter-label" htmlFor="repLessonSem">
                  Semester:
                </label>
                <select
                  id="repLessonSem"
                  className="pub-filter-select"
                  value={lessonSemester}
                  onChange={(e) => {
                    setLessonSemester(e.target.value);
                    setLessonSubjectId("ALL");
                  }}
                >
                  <option value="All">All Semesters</option>
                  {getSemestersForYear(lessonYear).map((sem) => (
                    <option key={sem} value={sem}>
                      Semester {sem}
                    </option>
                  ))}
                </select>
              </div>

              <div className="pub-filter-group">
                <label className="pub-filter-label" htmlFor="repLessonSubj">
                  Subject:
                </label>
                <select
                  id="repLessonSubj"
                  className="pub-filter-select"
                  value={lessonSubjectId}
                  onChange={(e) => setLessonSubjectId(e.target.value)}
                >
                  <option value="ALL">All Subjects</option>
                  {lessonScopedSubjects.map((subj) => {
                    const key = buildSubjectKey(subj);
                    return (
                      <option key={key} value={key}>
                        {subj.subject_code} - {subj.subject_name} (
                        {subj.section})
                      </option>
                    );
                  })}
                </select>
              </div>

              <button
                type="button"
                className="btn-primary-action"
                disabled={subjectsLoading || selectedLessonSubjects.length === 0}
                onClick={() =>
                  exportLessonPlanReport({
                    facultyProfile: profileData,
                    facultyId: resolvedFacultyId,
                    subjects: selectedLessonSubjects,
                    yearFilter: lessonYear,
                    semesterFilter: lessonSemester,
                    showToast,
                  })
                }
              >
                <Download size={15} />
                <span>Download Lesson Plan PDF</span>
              </button>
            </div>

            {subjectsLoading ? (
              <div className="subject-empty-state">
                Loading subjects and lesson plans...
              </div>
            ) : lessonPreviewRows.length === 0 ? (
              <div className="subject-empty-state">
                No subjects match the selected criteria for Lesson Plan
                reporting.
              </div>
            ) : (
              <div className="erp-table-responsive achievements-table-wrap">
                <table className="erp-data-table achievements-data-table">
                  <thead>
                    <tr>
                      <th>Subject</th>
                      <th>Unit / Class</th>
                      <th>Time</th>
                      <th>Planned Topic</th>
                      <th>Actual Topic Covered</th>
                      <th>Execution Status</th>
                      <th>Remarks</th>
                    </tr>
                  </thead>
                  <tbody>
                    {lessonPreviewRows.map((row, idx) => (
                      <tr key={`${row.subjectCode}-${row.unitNo}-${idx}`}>
                        <td>
                          <strong>{row.subjectCode}</strong> ({row.section})
                        </td>
                        <td>Unit {row.unitNo}</td>
                        <td>{row.time}</td>
                        <td>{row.plannedTopic}</td>
                        <td>{row.actualTopic || "Not Recorded"}</td>
                        <td>
                          <span
                            className={`status-badge ${
                              row.status === "Completed"
                                ? "completed"
                                : "upcoming"
                            }`}
                          >
                            {row.status || "Pending"}
                          </span>
                        </td>
                        <td>{row.remarks || "—"}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}

        {/* 4. Attendance Report (Academic Year, Semester, Subject selection criteria) */}
        {selectedReport === "attendance" && (
          <div className="faculty-report-panel">
            <div className="subject-selection-grid">
              <div className="pub-form-field">
                <label className="pub-field-label" htmlFor="repAttYear">
                  Academic Year
                </label>
                <select
                  id="repAttYear"
                  className="pub-form-input pub-form-select"
                  value={attYear}
                  disabled={subjectsLoading || availableSubjectYears.length === 0}
                  onChange={(e) => {
                    setAttYear(e.target.value);
                    setAttSemester("");
                    setAttSubjectId("");
                  }}
                >
                  <option value="">Select academic year</option>
                  {availableSubjectYears.map((yr) => (
                    <option key={yr} value={yr}>
                      {yr}
                    </option>
                  ))}
                </select>
              </div>

              <div className="pub-form-field">
                <label className="pub-field-label" htmlFor="repAttSemester">
                  Semester
                </label>
                <select
                  id="repAttSemester"
                  className="pub-form-input pub-form-select"
                  value={attSemester}
                  disabled={subjectsLoading || !attYear}
                  onChange={(e) => {
                    setAttSemester(e.target.value);
                    setAttSubjectId("");
                  }}
                >
                  <option value="">Select semester</option>
                  {attSemesters.map((sem) => (
                    <option key={sem} value={sem}>
                      Semester {sem}
                    </option>
                  ))}
                </select>
              </div>

              <div className="pub-form-field">
                <label className="pub-field-label" htmlFor="repAttSubject">
                  Subject
                </label>
                <select
                  id="repAttSubject"
                  className="pub-form-input pub-form-select"
                  value={attSubjectId}
                  disabled={subjectsLoading || !attSemester}
                  onChange={(e) => setAttSubjectId(e.target.value)}
                >
                  <option value="">Select subject</option>
                  {attSubjects.map((subj) => {
                    const key = buildSubjectKey(subj);
                    return (
                      <option key={key} value={key}>
                        {subj.subject_code} - {subj.subject_name} (
                        {subj.section})
                      </option>
                    );
                  })}
                </select>
              </div>
            </div>

            {selectedAttSubject && (
              <div className="faculty-report-controls faculty-report-controls-spaced">
                <div className="faculty-report-att-meta">
                  <FileText size={16} />
                  <span>
                    <strong>{selectedAttSubject.subject_code}</strong> —{" "}
                    {selectedAttSubject.subject_name} (Semester{" "}
                    {selectedAttSubject.semester} ·{" "}
                    {selectedAttSubject.section} ·{" "}
                    {selectedAttSubject.academic_year})
                  </span>
                </div>
                <button
                  type="button"
                  className="btn-primary-action"
                  disabled={attendanceLoading || !attendanceReport}
                  onClick={() =>
                    exportAttendanceReport({
                      facultyProfile: profileData,
                      subject: selectedAttSubject,
                      reportData: attendanceReport,
                      showToast,
                    })
                  }
                >
                  <Download size={15} />
                  <span>
                    {attendanceLoading
                      ? "Loading Attendance..."
                      : "Download Attendance PDF"}
                  </span>
                </button>
              </div>
            )}

            {!selectedAttSubject ? (
              <div className="subject-empty-state">
                Select Academic Year, Semester, and Subject to preview and
                download the detailed Student Attendance Report.
              </div>
            ) : attendanceLoading ? (
              <div className="subject-empty-state">
                Loading attendance records for{" "}
                {selectedAttSubject.subject_code}...
              </div>
            ) : attendanceError ? (
              <div className="subject-empty-state" role="alert">
                {attendanceError}
              </div>
            ) : (
              <div className="erp-table-responsive achievements-table-wrap">
                <table className="erp-data-table achievements-data-table">
                  <thead>
                    <tr>
                      <th>Sl. No.</th>
                      <th>USN</th>
                      <th>Student Name</th>
                      <th>Conducted</th>
                      <th>Attended</th>
                      <th>Absent</th>
                      <th>Attendance %</th>
                    </tr>
                  </thead>
                  <tbody>
                    {(attendanceReport?.students || []).length === 0 ? (
                      <tr>
                        <td colSpan="7" style={{ textAlign: "center" }}>
                          No students enrolled in this subject allocation.
                        </td>
                      </tr>
                    ) : (
                      attendanceReport.students.map((student, idx) => (
                        <tr key={student.studentId}>
                          <td className="cell-idx">{idx + 1}</td>
                          <td>
                            <strong>{student.studentId}</strong>
                          </td>
                          <td>{student.studentName}</td>
                          <td>{student.totalClasses}</td>
                          <td>{student.attendedClasses}</td>
                          <td>{student.absentClasses}</td>
                          <td>
                            <strong>
                              {student.attendancePercent == null
                                ? "No Records"
                                : `${Number(student.attendancePercent).toFixed(1)}%`}
                            </strong>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}
      </div>
    </section>
  );
}
