import { useEffect, useState } from "react";
import { getHodAttendanceApi } from "../services/apiService";

const percentageFormat = new Intl.NumberFormat("en-IN", {
  maximumFractionDigits: 2,
});

export default function HodAttendance({ authToken }) {
  const [classes, setClasses] = useState([]);
  const [academicYear, setAcademicYear] = useState("");
  const [semester, setSemester] = useState("");
  const [section, setSection] = useState("");
  const [usnSearch, setUsnSearch] = useState("");
  const [aboveThreshold, setAboveThreshold] = useState(false);
  const [classStatus, setClassStatus] = useState({ loading: true });
  const [report, setReport] = useState(null);

  useEffect(() => {
    if (!authToken) {
      setClassStatus({ error: "Sign in as HOD to view class attendance." });
      return;
    }
    const controller = new AbortController();
    setClassStatus({ loading: true });
    getHodAttendanceApi(authToken, {}, controller.signal)
      .then((data) => {
        if (controller.signal.aborted) return;
        setClasses(data.classes);
        setClassStatus({});
      })
      .catch((error) => {
        if (!controller.signal.aborted) setClassStatus({ error: error.message });
      });
    return () => controller.abort();
  }, [authToken]);

  useEffect(() => {
    if (!authToken || !academicYear || !semester || !section) return;
    const controller = new AbortController();
    getHodAttendanceApi(authToken, { academicYear, semester, section }, controller.signal)
      .then((data) => {
        if (!controller.signal.aborted) setReport(data);
      })
      .catch((error) => {
        if (!controller.signal.aborted) setReport({ error: error.message });
      });
    return () => controller.abort();
  }, [authToken, academicYear, semester, section]);

  const years = [...new Set(classes.map((entry) => entry.academicYear))];
  const semesters = [...new Set(classes
    .filter((entry) => entry.academicYear === academicYear)
    .map((entry) => String(entry.semester)))];
  const sections = classes
    .filter((entry) => entry.academicYear === academicYear && String(entry.semester) === semester)
    .map((entry) => entry.section);
  const filters = [
    { id: "year", label: "Academic year", value: academicYear, options: years,
      change: (value) => { setAcademicYear(value); setSemester(""); setSection(""); } },
    { id: "semester", label: "Semester", value: semester, options: semesters,
      change: (value) => { setSemester(value); setSection(""); } },
    { id: "section", label: "Section", value: section, options: sections,
      change: setSection },
  ];
  const subjects = report?.subjects ?? [];
  const students = report?.students ?? [];
  const search = usnSearch.trim().toUpperCase();
  const visibleStudents = students.filter(({ usn, percentages }) =>
    usn.includes(search) &&
    (!aboveThreshold || (subjects.length > 0 && percentages.every((value) => value > 75))),
  );

  return (
    <div className="erp-tab-content">
      <section className="erp-card-container p-20" aria-labelledby="hod-attendance-heading">
        <h2 className="content-heading" id="hod-attendance-heading">Class Attendance</h2>
        <div className="student-list-filters">
          {filters.map(({ id, label, value, options, change }) => (
            <div className="student-year-filter" key={id}>
              <label htmlFor={`hod-attendance-${id}`}>{label}</label>
              <select
                id={`hod-attendance-${id}`}
                className="pub-form-input pub-form-select"
                value={value}
                disabled={!options.length || classStatus.loading || Boolean(classStatus.error)}
                onChange={(event) => {
                  setReport(null);
                  change(event.target.value);
                }}
              >
                <option value="">Select {label.toLowerCase()}</option>
                {options.map((option) => <option key={option}>{option}</option>)}
              </select>
            </div>
          ))}
          <div className="student-year-filter">
            <label htmlFor="hod-attendance-usn">Search by USN</label>
            <input
              id="hod-attendance-usn"
              className="pub-form-input"
              type="search"
              placeholder="Enter USN"
              value={usnSearch}
              onChange={(event) => setUsnSearch(event.target.value)}
            />
          </div>
        </div>
        <label className="hod-attendance-threshold">
          <input
            type="checkbox"
            checked={aboveThreshold}
            onChange={(event) => setAboveThreshold(event.target.checked)}
          />
          Above 75% in every subject
        </label>

        {(classStatus.error || report?.error) && (
          <p className="student-list-feedback error" role="alert">{classStatus.error || report.error}</p>
        )}
        {!classStatus.error && !report?.error && !report && (
          <p className="student-list-count" role="status">
            {classStatus.loading ? "Loading class options..."
              : classes.length === 0 ? "No class rosters are available for your department."
              : section ? "Loading attendance..." : "Select an academic year, semester, and section."}
          </p>
        )}
        {report?.students && (
          <>
            <p className="student-list-count" role="status">
              Showing {visibleStudents.length} of {students.length} students.
              {subjects.length > 0
                ? " A subject with no recorded attendance displays 0%."
                : " No subjects have been allotted to this class."}
            </p>
            <div className="erp-table-responsive">
              <table className="erp-data-table hod-attendance-table" aria-label="Class attendance by subject">
                <thead>
                  <tr>
                    <th scope="col">USN</th>
                    <th scope="col">Student Name</th>
                    {subjects.map(({ code, name }) => (
                      <th key={code} scope="col">
                        {code}<span className="hod-attendance-subject-name">{name}</span>
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {visibleStudents.map(({ usn, name, percentages }) => (
                    <tr key={usn}>
                      <td>{usn}</td>
                      <td>{name}</td>
                      {subjects.map(({ code }, index) => (
                        <td key={code}>{percentageFormat.format(percentages[index])}%</td>
                      ))}
                    </tr>
                  ))}
                  {visibleStudents.length === 0 && (
                    <tr>
                      <td colSpan={subjects.length + 2}>No students match the selected filters.</td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </>
        )}
      </section>
    </div>
  );
}
