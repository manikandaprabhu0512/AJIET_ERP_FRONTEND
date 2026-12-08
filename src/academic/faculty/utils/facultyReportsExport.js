import { matchesAcademicYearFilter } from "./academicYearUtils";
import { CLASS_SCHEDULE, loadLessonExecution } from "./lessonPlanStorage";
import { calculateIaResults, formatIaResult } from "../../../utils/iaResults";
import {
  createReportDoc,
  drawEmptySectionNotice,
  drawNarrativeBlock,
  drawSectionHeader,
  finalizeAndSavePdf,
  parseAmountValue,
  pdfSafe,
  renderStyledTable,
  sanitizeFilePart,
  formatRupeesText,
} from "./pdfReportBuilder";

/**
 * 1. Consolidated Achievement Report (Detailed Multi-Section PDF Dossier)
 */
export function exportConsolidatedAchievementReport({
  facultyProfile,
  achievementsData,
  yearFilter = "All",
  showToast,
}) {
  const filterByYear = (list = []) =>
    list.filter((item) =>
      matchesAcademicYearFilter(item.academicYear, yearFilter),
    );

  const publications = filterByYear(achievementsData?.publications);
  const patents = filterByYear(achievementsData?.patents);
  const funding = filterByYear(achievementsData?.funding);
  const research = filterByYear(achievementsData?.research);
  const awards = filterByYear(achievementsData?.awards);
  const workshops = filterByYear(achievementsData?.workshops);
  const fdp = filterByYear(achievementsData?.fdp);
  const universityResponsibilities = filterByYear(
    achievementsData?.universityResponsibilities,
  );

  const totalRecords =
    publications.length +
    patents.length +
    funding.length +
    research.length +
    awards.length +
    workshops.length +
    fdp.length +
    universityResponsibilities.length;

  if (totalRecords === 0) {
    showToast?.("No achievement records match the selected Academic Year.");
    return;
  }

  const totalGrantAmount = funding.reduce(
    (sum, item) => sum + parseAmountValue(item.fundAmount),
    0,
  );
  const journalCount = publications.filter((p) =>
    String(p.publicationType || "").toLowerCase().includes("journal"),
  ).length;
  const confCount = publications.filter((p) =>
    String(p.publicationType || "").toLowerCase().includes("conf"),
  ).length;
  const grantedPatents = patents.filter((p) =>
    String(p.status || "").toLowerCase().includes("grant"),
  ).length;
  const workshopDays = workshops.reduce(
    (sum, item) => sum + (Number(item.totalDays) || 0),
    0,
  );
  const fdpDays = fdp.reduce(
    (sum, item) => sum + (Number(item.totalDays) || 0),
    0,
  );

  const scopeLabel = yearFilter === "All" ? "All Academic Years" : yearFilter;
  const { doc, cursorY: initY } = createReportDoc({
    title: "Consolidated Faculty Achievement Report",
    subtitle:
      "Comprehensive Dossier of Research Outputs, Grants, Intellectual Property, Development Programs & Institutional Service",
    facultyProfile,
    criteriaPairs: [
      { label: "Academic Year Scope", value: scopeLabel },
      { label: "Total Records Documented", value: `${totalRecords} Entries across 8 Modules` },
      {
        label: "Total Research Funding",
        value: totalGrantAmount > 0 ? `Rs. ${totalGrantAmount.toLocaleString("en-IN")}` : "None Recorded",
      },
      { label: "Report Format", value: "Detailed Institutional PDF" },
    ],
  });

  let y = drawNarrativeBlock(
    doc,
    initY,
    "Executive Academic Portfolio Summary",
    [
      `This consolidated report documents ${totalRecords} verified academic and institutional contribution records for ${facultyProfile.fullName || "the faculty member"} (${facultyProfile.facultyId || "-"}) covering ${scopeLabel}.`,
      `Research & Scholarship: ${publications.length} publication(s) (${journalCount} journal, ${confCount} conference/other), ${patents.length} patent filing(s) (${grantedPatents} granted), ${funding.length} funded project proposal(s)${totalGrantAmount > 0 ? ` totaling Rs. ${totalGrantAmount.toLocaleString("en-IN")}` : ""}, and ${research.length} Ph.D./research guidance milestone(s).`,
      `Professional Development & Service: ${awards.length} award(s)/recognition(s), ${workshops.length} workshop(s) (${workshopDays} total days), ${fdp.length} Faculty Development Program(s) (${fdpDays} total days), and ${universityResponsibilities.length} university responsibility assignment(s).`,
    ],
  );

  y = drawSectionHeader(
    doc,
    y,
    "1. Module-Wise Contribution Overview",
    "Consolidated distribution of contributions alongside qualitative indicators per category.",
  );
  y = renderStyledTable(
    doc,
    y,
    ["Sl. No.", "Achievement Module", "Record Count", "Detailed Profile & Key Highlights"],
    [
      [
        1,
        "Publications",
        publications.length,
        publications.length
          ? `${journalCount} Journal, ${confCount} Conference; ${publications.filter((p) => p.doiLink).length} with DOI, ${publications.filter((p) => p.documentName).length} with supporting document.`
          : "No publications recorded for this period.",
      ],
      [
        2,
        "Patents",
        patents.length,
        patents.length
          ? `${grantedPatents} Granted, ${patents.filter((p) => String(p.status || "").toLowerCase().includes("publish")).length} Published; ${patents.filter((p) => p.certificateName).length} with certificate attached.`
          : "No patent filings recorded for this period.",
      ],
      [
        3,
        "Funded Projects & Grants",
        funding.length,
        funding.length
          ? `Cumulative reported grant value: Rs. ${totalGrantAmount.toLocaleString("en-IN")}; ${funding.filter((f) => String(f.status || "").toLowerCase().includes("sanction")).length} sanctioned.`
          : "No funded project records for this period.",
      ],
      [
        4,
        "Research Guidance",
        research.length,
        research.length
          ? `Milestones covered: ${[...new Set(research.map((r) => r.status).filter(Boolean))].join(", ") || "In Progress"}.`
          : "No research guidance entries for this period.",
      ],
      [
        5,
        "Awards & Recognitions",
        awards.length,
        awards.length
          ? `Recognized by: ${[...new Set(awards.map((a) => a.awardAgency || a.conferringBody).filter(Boolean))].join(", ") || "Listed bodies"}.`
          : "No award records for this period.",
      ],
      [
        6,
        "Workshops",
        workshops.length,
        workshops.length
          ? `Total duration: ${workshopDays} day(s) across ${workshops.length} workshop session(s).`
          : "No workshop participation recorded.",
      ],
      [
        7,
        "Faculty Development Programs (FDP)",
        fdp.length,
        fdp.length
          ? `Total duration: ${fdpDays} day(s) of structured faculty development training.`
          : "No FDP entries recorded.",
      ],
      [
        8,
        "University Responsibility",
        universityResponsibilities.length,
        universityResponsibilities.length
          ? `Roles held: ${[...new Set(universityResponsibilities.map((u) => u.responsibility).filter(Boolean))].join(", ")}.`
          : "No university responsibility assignments recorded.",
      ],
    ],
    { 0: { cellWidth: 14, halign: "center" }, 1: { cellWidth: 55 }, 2: { cellWidth: 25, halign: "center" } },
  );

  y = drawSectionHeader(
    doc,
    y,
    "2. Research Publications Details",
    "Complete bibliographic details including authorship, publication venue, indexing quality, and evidence.",
  );
  if (publications.length > 0) {
    y = renderStyledTable(
      doc,
      y,
      [
        "Sl.",
        "Academic Year",
        "Paper Title & Journal / Conference",
        "Authors",
        "Classification & Indexing",
        "ISSN/ISBN, DOI & Document",
      ],
      publications.map((pub, idx) => [
        idx + 1,
        pdfSafe(pub.academicYear),
        `${pdfSafe(pub.titleOfPaper)}\nVenue: ${pdfSafe(pub.journalConferenceName)}`,
        `Author: ${pdfSafe(pub.author)}\nCo-Author(s): ${pdfSafe(pub.coAuthor, "None")}`,
        `Scope: ${pdfSafe(pub.nationalOrInternational)} | Type: ${pdfSafe(pub.publicationType)}\nIndexing: ${pdfSafe(pub.indexing)} | Q-Factor: ${pdfSafe(pub.qFactor)}`,
        `ISSN/ISBN: ${pdfSafe(pub.issnIsbn)}\nDOI: ${pdfSafe(pub.doiLink)}\nDoc: ${pdfSafe(pub.documentName, "Not Uploaded")}`,
      ]),
      { 0: { cellWidth: 10, halign: "center" }, 1: { cellWidth: 22 } },
    );
  } else {
    y = drawEmptySectionNotice(doc, y, "No publication records found for the selected academic year.");
  }

  y = drawSectionHeader(
    doc,
    y,
    "3. Intellectual Property & Patents",
    "Patent applications, co-applicants, filing and publication timelines, and current legal status.",
  );
  if (patents.length > 0) {
    y = renderStyledTable(
      doc,
      y,
      [
        "Sl.",
        "Academic Year",
        "Patent Title & Application Number",
        "Applicant & Co-Applicants",
        "Patent Dates & Timeline",
        "Status, Type & Certificate",
      ],
      patents.map((pat, idx) => [
        idx + 1,
        pdfSafe(pat.academicYear),
        `${pdfSafe(pat.title)}\nApp. No.: ${pdfSafe(pat.applicationNumber)}`,
        `Applicant: ${pdfSafe(pat.applicantName)}\nCo-Applicant(s): ${pdfSafe(pat.coApplicantName, "None")}`,
        `Filed: ${pdfSafe(pat.filedDate)}\nPublished: ${pdfSafe(pat.publishedDate)}\nGranted: ${pdfSafe(pat.grantedDate)}`,
        `Status: ${pdfSafe(pat.status)} (${pdfSafe(pat.patentType)})\nCertificate: ${pdfSafe(pat.certificateName, "Not Uploaded")}`,
      ]),
      { 0: { cellWidth: 10, halign: "center" }, 1: { cellWidth: 22 } },
    );
  } else {
    y = drawEmptySectionNotice(doc, y, "No patent records found for the selected academic year.");
  }

  y = drawSectionHeader(
    doc,
    y,
    "4. Sponsored Research & Funding Grants",
    "Submitted and sanctioned project grants, funding agencies, investigator teams, and grant amounts.",
  );
  if (funding.length > 0) {
    y = renderStyledTable(
      doc,
      y,
      [
        "Sl.",
        "Academic Year",
        "Project Title",
        "Investigators (PI / Co-PI)",
        "Funding Agency & Grant Amount",
        "Submission, Status & Proof",
      ],
      funding.map((fund, idx) => [
        idx + 1,
        pdfSafe(fund.academicYear),
        pdfSafe(fund.projectTitle),
        `PI: ${pdfSafe(fund.pi)}\nCo-PI: ${pdfSafe(fund.coPi, "None")}`,
        `Agency: ${pdfSafe(fund.agency)}\nAmount: ${formatRupeesText(fund.fundAmount)}`,
        `Submitted: ${pdfSafe(fund.submissionDate)}\nStatus: ${pdfSafe(fund.status)}\nDoc: ${pdfSafe(fund.documentName, "Not Uploaded")}`,
      ]),
      { 0: { cellWidth: 10, halign: "center" }, 1: { cellWidth: 22 } },
    );
  } else {
    y = drawEmptySectionNotice(doc, y, "No funded project records found for the selected academic year.");
  }

  y = drawSectionHeader(
    doc,
    y,
    "5. Research Guidance & Doctoral Milestones",
    "Supervised research scholars, research topics, academic milestone status, and supporting proofs.",
  );
  if (research.length > 0) {
    y = renderStyledTable(
      doc,
      y,
      [
        "Sl.",
        "Academic Year",
        "Candidate Name & USN",
        "Research Title / Domain",
        "Milestone Completion Status",
        "Date & Uploaded Document",
      ],
      research.map((resItem, idx) => [
        idx + 1,
        pdfSafe(resItem.academicYear),
        `${pdfSafe(resItem.candidateName || resItem.scholarName)}\nUSN: ${pdfSafe(resItem.usn)}`,
        pdfSafe(resItem.researchTitle || resItem.researchArea),
        pdfSafe(resItem.status),
        `Date: ${pdfSafe(resItem.researchDate || resItem.year)}\nDoc: ${pdfSafe(resItem.documentName, "Not Uploaded")}`,
      ]),
      { 0: { cellWidth: 10, halign: "center" }, 1: { cellWidth: 22 } },
    );
  } else {
    y = drawEmptySectionNotice(doc, y, "No research guidance records found for the selected academic year.");
  }

  y = drawSectionHeader(
    doc,
    y,
    "6. Awards & Institutional Recognitions",
    "Honors, fellowships, and academic awards conferred by external institutions or professional bodies.",
  );
  if (awards.length > 0) {
    y = renderStyledTable(
      doc,
      y,
      ["Sl.", "Academic Year", "Name of Award / Honor", "Conferring Agency / Body", "Award Date", "Certificate File"],
      awards.map((awd, idx) => [
        idx + 1,
        pdfSafe(awd.academicYear),
        pdfSafe(awd.awardName || awd.awardTitle),
        pdfSafe(awd.awardAgency || awd.conferringBody),
        pdfSafe(awd.awardDate),
        pdfSafe(awd.certificateName, "Not Uploaded"),
      ]),
      { 0: { cellWidth: 10, halign: "center" }, 1: { cellWidth: 22 } },
    );
  } else {
    y = drawEmptySectionNotice(doc, y, "No award records found for the selected academic year.");
  }

  y = drawSectionHeader(
    doc,
    y,
    "7. Workshops Attended / Conducted",
    "Detailed schedule, duration, and organizing institutions for technical workshops.",
  );
  if (workshops.length > 0) {
    y = renderStyledTable(
      doc,
      y,
      ["Sl.", "Academic Year", "Workshop Title", "Conducted / Organized By", "From Date", "To Date", "Total Days"],
      workshops.map((ws, idx) => [
        idx + 1,
        pdfSafe(ws.academicYear),
        pdfSafe(ws.workshopTitle),
        pdfSafe(ws.conductedBy || ws.organizingInstitute),
        pdfSafe(ws.fromDate),
        pdfSafe(ws.toDate),
        pdfSafe(ws.totalDays ?? ws.durationDates),
      ]),
      { 0: { cellWidth: 10, halign: "center" }, 1: { cellWidth: 22 }, 6: { cellWidth: 20, halign: "center" } },
    );
  } else {
    y = drawEmptySectionNotice(doc, y, "No workshop records found for the selected academic year.");
  }

  y = drawSectionHeader(
    doc,
    y,
    "8. Faculty Development Programs (FDP)",
    "Continuous pedagogical and technical upskilling programs completed.",
  );
  if (fdp.length > 0) {
    y = renderStyledTable(
      doc,
      y,
      ["Sl.", "Academic Year", "FDP Title", "Conducted / Organized By", "From Date", "To Date", "Total Days"],
      fdp.map((item, idx) => [
        idx + 1,
        pdfSafe(item.academicYear),
        pdfSafe(item.fdpTitle),
        pdfSafe(item.conductedBy || item.organizingInstitute),
        pdfSafe(item.fromDate),
        pdfSafe(item.toDate),
        pdfSafe(item.totalDays ?? item.durationDates),
      ]),
      { 0: { cellWidth: 10, halign: "center" }, 1: { cellWidth: 22 }, 6: { cellWidth: 20, halign: "center" } },
    );
  } else {
    y = drawEmptySectionNotice(doc, y, "No FDP records found for the selected academic year.");
  }

  y = drawSectionHeader(
    doc,
    y,
    "9. University Responsibilities & Statutory Committees",
    "Official university appointments such as BOI, BOS, Academic Senate, EC roles, and tenure dates.",
  );
  if (universityResponsibilities.length > 0) {
    renderStyledTable(
      doc,
      y,
      ["Sl.", "Academic Year", "Responsibility / Role", "From Date", "To Date", "Supporting Letter"],
      universityResponsibilities.map((item, idx) => [
        idx + 1,
        pdfSafe(item.academicYear),
        pdfSafe(item.responsibility),
        pdfSafe(item.fromDate),
        pdfSafe(item.toDate),
        pdfSafe(item.documentName, "Not Uploaded"),
      ]),
      { 0: { cellWidth: 10, halign: "center" }, 1: { cellWidth: 24 } },
    );
  } else {
    drawEmptySectionNotice(
      doc,
      y,
      "No university responsibility records found for the selected academic year.",
    );
  }

  const fileName = `${sanitizeFilePart(facultyProfile.facultyId)}_Consolidated_Achievement_Report_${sanitizeFilePart(yearFilter)}.pdf`;
  finalizeAndSavePdf(
    doc,
    fileName,
    `Consolidated Achievement Report (${scopeLabel})`,
  );
  showToast?.(
    `Consolidated Achievement PDF downloaded (${totalRecords} detailed records across 8 sections).`,
  );
}

/**
 * 2. Subject Details Report (Detailed Course Allocation + Per-Subject Student CIE/IA Dossier PDF)
 */
export function exportSubjectDetailsReport({
  facultyProfile,
  subjects,
  rostersByKey = {},
  yearFilter = "All",
  semesterFilter = "All",
  showToast,
}) {
  if (!subjects || subjects.length === 0) {
    showToast?.("No assigned subjects match the selected criteria.");
    return;
  }

  const totalTeachingHours = subjects.reduce(
    (sum, s) => sum + (Number(s.teaching_hours) || 0),
    0,
  );
  const totalCredits = subjects.reduce(
    (sum, s) => sum + (Number(s.credits) || 0),
    0,
  );
  const subjectStats = subjects.map((subject) => {
    const key = `${subject.subject_code}|${subject.semester}|${subject.section}|${subject.academic_year}`;
    const students = rostersByKey[key] || [];
    const withAtt = students.filter((st) => st.attendancePercent != null);
    const avgAtt =
      withAtt.length > 0
        ? withAtt.reduce((s, st) => s + Number(st.attendancePercent), 0) /
          withAtt.length
        : null;
    const shortageCount = withAtt.filter(
      (st) => Number(st.attendancePercent) < 75,
    ).length;
    return { subject, key, students, avgAtt, shortageCount };
  });
  const totalEnrolled = subjectStats.reduce(
    (sum, s) => sum + s.students.length,
    0,
  );

  const scopeText = `${yearFilter === "All" ? "All Academic Years" : yearFilter} | ${semesterFilter === "All" ? "All Semesters" : `Semester ${semesterFilter}`}`;
  const { doc, cursorY: initY } = createReportDoc({
    title: "Subject Details & Student Assessment Report",
    subtitle:
      "Detailed Course Allocations, Curriculum Metadata, Class Attendance Averages & Student-Wise IA/CIE Performance",
    facultyProfile,
    criteriaPairs: [
      { label: "Filter Criteria", value: scopeText },
      { label: "Assigned Subjects", value: `${subjects.length} Course(s)` },
      { label: "Total Workload & Credits", value: `${totalTeachingHours} Hrs | ${totalCredits} Credits` },
      { label: "Total Enrolled Students", value: `${totalEnrolled} Student Record(s)` },
    ],
  });

  let y = drawNarrativeBlock(
    doc,
    initY,
    "Teaching Load & Academic Assessment Overview",
    [
      `This report presents comprehensive subject allocation and assessment details for ${subjects.length} course(s) assigned to ${facultyProfile.fullName || "the faculty member"} under ${scopeText}.`,
      `Cumulative instructional load covers ${totalTeachingHours} teaching hours and ${totalCredits} academic credits, serving a total of ${totalEnrolled} enrolled student allocations across all listed sections. Each subject section below includes full curriculum metadata alongside student-wise IA, Task, CIE, External, Grade, and Attendance standing.`,
    ],
  );

  y = drawSectionHeader(
    doc,
    y,
    "1. Assigned Subjects & Course Allocation Summary",
    "Complete curriculum specification, instructional hours, enrolled strength, and attendance overview per course.",
  );

  y = renderStyledTable(
    doc,
    y,
    [
      "Sl.",
      "Acad. Year",
      "Sem / Sec",
      "Subject Code & Name",
      "Department & Category",
      "Credits / Hrs / Scheme",
      "Enrolled & Avg Attendance",
    ],
    subjectStats.map(({ subject, students, avgAtt, shortageCount }, idx) => [
      idx + 1,
      pdfSafe(subject.academic_year),
      `Sem ${pdfSafe(subject.semester)}\nSec ${pdfSafe(subject.section)}`,
      `${pdfSafe(subject.subject_code)}\n${pdfSafe(subject.subject_name)}`,
      `${pdfSafe(subject.dept_name || subject.dept_code)}\nCategory: ${pdfSafe(subject.subject_type)}`,
      `Credits: ${pdfSafe(subject.credits)}\nHours: ${pdfSafe(subject.teaching_hours)}\nScheme: ${pdfSafe(subject.scheme_year)}`,
      `Students: ${students.length}\nAvg Att: ${avgAtt == null ? "Pending" : `${avgAtt.toFixed(1)}%`}\nShortage (<75%): ${shortageCount}`,
    ]),
    { 0: { cellWidth: 10, halign: "center" }, 1: { cellWidth: 20 }, 2: { cellWidth: 20 } },
  );

  subjectStats.forEach(({ subject, students, avgAtt, shortageCount }, index) => {
    const allocatedText = subject.allocated_at
      ? new Date(subject.allocated_at).toLocaleDateString("en-IN")
      : "-";
    y = drawSectionHeader(
      doc,
      y,
      `${index + 2}. ${subject.subject_code} - ${subject.subject_name} (Sem ${subject.semester}, Sec ${subject.section})`,
      `Dept: ${pdfSafe(subject.dept_name || subject.dept_code)} | Year: ${pdfSafe(subject.academic_year)} | Category: ${pdfSafe(subject.subject_type)} | Credits: ${pdfSafe(subject.credits)} | Hours: ${pdfSafe(subject.teaching_hours)} | Scheme: ${pdfSafe(subject.scheme_year)} | Allocated: ${allocatedText}`,
    );

    if (students.length === 0) {
      y = drawEmptySectionNotice(
        doc,
        y,
        "No student roster or assessment entries are currently enrolled for this subject allocation.",
      );
      return;
    }

    y = drawNarrativeBlock(
      doc,
      y,
      "Section Enrollment & Performance Snapshot",
      [
        `Total Enrolled Students: ${students.length} | Class Average Attendance: ${avgAtt == null ? "No sessions recorded yet" : `${avgAtt.toFixed(1)}%`} | Attendance Shortage Alerts (<75%): ${shortageCount} student(s).`,
      ],
    );

    y = renderStyledTable(
      doc,
      y,
      [
        "Sl.",
        "USN",
        "Student Name",
        "Att %",
        "IA 1",
        "IA 2",
        "Final IA",
        "Task 1",
        "Task 2",
        "Final Task",
        "Final CIE",
        "External",
        "Total",
        "Grade",
        "Standing / Remarks",
      ],
      students.map((student, sIdx) => {
        const marks = student.iaMarks || {};
        const computed = {
          ...calculateIaResults(marks),
          creditPoints: subject.credits,
        };
        const attPct = student.attendancePercent;
        let remark = "Regular Progress";
        if (attPct != null && Number(attPct) < 75) {
          remark = "Attendance Shortage (<75%)";
        } else if (computed.total == null && computed.finalCie == null) {
          remark = "Assessment In Progress";
        } else if (computed.gradeLetter === "F") {
          remark = "Needs Academic Support";
        }

        return [
          sIdx + 1,
          pdfSafe(student.studentId),
          pdfSafe(student.studentName),
          attPct == null ? "-" : `${Number(attPct).toFixed(1)}%`,
          pdfSafe(marks.ia1),
          pdfSafe(marks.ia2),
          formatIaResult(computed.finalIa),
          pdfSafe(marks.task1),
          pdfSafe(marks.task2),
          formatIaResult(computed.finalTask),
          formatIaResult(computed.finalCie),
          pdfSafe(marks.external),
          formatIaResult(computed.total),
          formatIaResult(computed.gradeLetter),
          remark,
        ];
      }),
      {
        0: { cellWidth: 9, halign: "center" },
        1: { cellWidth: 23 },
        2: { cellWidth: 34 },
        3: { cellWidth: 13, halign: "center" },
        4: { cellWidth: 11, halign: "center" },
        5: { cellWidth: 11, halign: "center" },
        6: { cellWidth: 14, halign: "center" },
        7: { cellWidth: 12, halign: "center" },
        8: { cellWidth: 12, halign: "center" },
        9: { cellWidth: 15, halign: "center" },
        10: { cellWidth: 15, halign: "center" },
        11: { cellWidth: 14, halign: "center" },
        12: { cellWidth: 12, halign: "center" },
        13: { cellWidth: 12, halign: "center" },
      },
    );
  });

  const tag = [
    yearFilter !== "All" ? yearFilter : "AllYears",
    semesterFilter !== "All" ? `Sem${semesterFilter}` : "AllSem",
  ].join("_");
  const fileName = `${sanitizeFilePart(facultyProfile.facultyId)}_Subject_Details_Report_${sanitizeFilePart(tag)}.pdf`;
  finalizeAndSavePdf(doc, fileName, `Subject Details Report (${scopeText})`);
  showToast?.(
    `Subject Details PDF downloaded (${subjects.length} ${subjects.length === 1 ? "subject" : "subjects"}).`,
  );
}

/**
 * 3. Lesson Plan Report (Detailed Unit-wise Planned vs Actual Delivery PDF)
 */
export function exportLessonPlanReport({
  facultyProfile,
  facultyId,
  subjects,
  yearFilter = "All",
  semesterFilter = "All",
  showToast,
}) {
  if (!subjects || subjects.length === 0) {
    showToast?.("No subjects match the selected criteria for Lesson Plan.");
    return;
  }

  let totalUnits = 0;
  let totalCompleted = 0;
  let totalPartial = 0;
  let totalNotCovered = 0;
  let totalPending = 0;

  const subjectPackages = subjects.map((subject) => {
    const entries = loadLessonExecution(facultyId, subject);
    let completed = 0;
    let partial = 0;
    let notCovered = 0;

    const unitRows = entries.map((entry, idx) => {
      const slot = CLASS_SCHEDULE[idx] || { classNo: idx + 1, time: "" };
      const statusLabel = entry.status || "Pending";
      if (statusLabel === "Completed") completed += 1;
      else if (statusLabel === "Partial") partial += 1;
      else if (statusLabel === "Not Covered") notCovered += 1;

      const defaultRemark =
        statusLabel === "Completed"
          ? "Topic delivered as scheduled"
          : statusLabel === "Partial"
            ? "Continuation planned in upcoming class"
            : statusLabel === "Not Covered"
              ? "Rescheduled / pending delivery"
              : "Awaiting execution entry";

      return {
        unitLabel: `Unit ${entry.unitNo || idx + 1} (Class ${slot.classNo})`,
        time: slot.time,
        plannedTopic: entry.plannedTopic || "-",
        actualTopic:
          entry.actualTopic ||
          (statusLabel === "Completed"
            ? entry.plannedTopic || "Covered as planned"
            : "Not yet recorded"),
        status: statusLabel,
        remarks: entry.remarks || defaultRemark,
      };
    });

    const pending = entries.length - completed - partial - notCovered;
    totalUnits += entries.length;
    totalCompleted += completed;
    totalPartial += partial;
    totalNotCovered += notCovered;
    totalPending += pending;

    const completionRate =
      entries.length > 0 ? ((completed / entries.length) * 100).toFixed(1) : "0.0";

    return {
      subject,
      unitRows,
      completed,
      partial,
      notCovered,
      pending,
      total: entries.length,
      completionRate,
    };
  });

  const overallCompletion =
    totalUnits > 0 ? ((totalCompleted / totalUnits) * 100).toFixed(1) : "0.0";
  const scopeText = `${yearFilter === "All" ? "All Academic Years" : yearFilter} | ${semesterFilter === "All" ? "All Semesters" : `Semester ${semesterFilter}`}`;

  const { doc, cursorY: initY } = createReportDoc({
    title: "Lesson Plan & Syllabus Execution Report",
    subtitle:
      "Subject-Wise Planned Curriculum vs Actual Classroom Delivery, Execution Status & Pedagogical Remarks",
    facultyProfile,
    criteriaPairs: [
      { label: "Filter Criteria", value: scopeText },
      { label: "Subjects Covered", value: `${subjects.length} Course(s)` },
      { label: "Total Scheduled Units", value: `${totalUnits} Instructional Units` },
      { label: "Overall Syllabus Completion", value: `${overallCompletion}% (${totalCompleted}/${totalUnits} Completed)` },
    ],
  });

  let y = drawNarrativeBlock(
    doc,
    initY,
    "Pedagogical Execution & Curriculum Coverage Analysis",
    [
      `Across ${subjects.length} evaluated course(s) (${totalUnits} planned instructional units), ${totalCompleted} unit(s) (${overallCompletion}%) have been marked as Completed, ${totalPartial} as Partial, ${totalNotCovered} as Not Covered, and ${totalPending} remain Pending execution.`,
      `Each section below contrasts the prescribed timetable slot and planned syllabus topic against the actual topic delivered in class along with faculty delivery remarks.`,
    ],
  );

  y = drawSectionHeader(
    doc,
    y,
    "1. Course-Wise Syllabus Coverage Summary",
    "Completion rate and execution breakdown across all selected subjects.",
  );

  y = renderStyledTable(
    doc,
    y,
    [
      "Sl.",
      "Acad. Year",
      "Sem / Sec",
      "Subject Code & Name",
      "Total Units",
      "Completed",
      "Partial",
      "Not Covered",
      "Pending",
      "Completion %",
    ],
    subjectPackages.map((pkg, idx) => [
      idx + 1,
      pdfSafe(pkg.subject.academic_year),
      `Sem ${pdfSafe(pkg.subject.semester)} (${pdfSafe(pkg.subject.section)})`,
      `${pdfSafe(pkg.subject.subject_code)} - ${pdfSafe(pkg.subject.subject_name)}`,
      pkg.total,
      pkg.completed,
      pkg.partial,
      pkg.notCovered,
      pkg.pending,
      `${pkg.completionRate}%`,
    ]),
    {
      0: { cellWidth: 10, halign: "center" },
      1: { cellWidth: 22 },
      2: { cellWidth: 22 },
      4: { cellWidth: 18, halign: "center" },
      5: { cellWidth: 18, halign: "center" },
      6: { cellWidth: 16, halign: "center" },
      7: { cellWidth: 20, halign: "center" },
      8: { cellWidth: 16, halign: "center" },
      9: { cellWidth: 22, halign: "center" },
    },
  );

  subjectPackages.forEach((pkg, idx) => {
    const { subject } = pkg;
    y = drawSectionHeader(
      doc,
      y,
      `${idx + 2}. ${subject.subject_code} - ${subject.subject_name} (Sem ${subject.semester}, Sec ${subject.section})`,
      `Academic Year: ${pdfSafe(subject.academic_year)} | Syllabus Completion: ${pkg.completionRate}% (${pkg.completed} Completed, ${pkg.partial} Partial, ${pkg.notCovered} Not Covered, ${pkg.pending} Pending)`,
    );

    y = renderStyledTable(
      doc,
      y,
      [
        "Unit / Class",
        "Scheduled Time Slot",
        "Planned Syllabus Topic",
        "Actual Topic Covered",
        "Execution Status",
        "Pedagogical Remarks & Notes",
      ],
      pkg.unitRows.map((row) => [
        pdfSafe(row.unitLabel),
        pdfSafe(row.time),
        pdfSafe(row.plannedTopic),
        pdfSafe(row.actualTopic),
        pdfSafe(row.status),
        pdfSafe(row.remarks),
      ]),
      {
        0: { cellWidth: 32 },
        1: { cellWidth: 34 },
        4: { cellWidth: 28, halign: "center" },
      },
    );
  });

  const tag = [
    yearFilter !== "All" ? yearFilter : "AllYears",
    semesterFilter !== "All" ? `Sem${semesterFilter}` : "AllSem",
  ].join("_");
  const fileName = `${sanitizeFilePart(facultyProfile.facultyId)}_Lesson_Plan_Report_${sanitizeFilePart(tag)}.pdf`;
  finalizeAndSavePdf(doc, fileName, `Lesson Plan Report (${scopeText})`);
  showToast?.(
    `Lesson Plan PDF downloaded (${totalUnits} unit entries across ${subjects.length} ${subjects.length === 1 ? "subject" : "subjects"}).`,
  );
}

/**
 * 4. Attendance Report (Detailed Eligibility Analysis, Cumulative Student Register & Session Log PDF)
 */
export function exportAttendanceReport({
  facultyProfile,
  subject,
  reportData,
  showToast,
}) {
  if (!subject || !reportData) {
    showToast?.("Please select Academic Year, Semester, and Subject first.");
    return;
  }

  const students = reportData.students || [];
  const records = reportData.records || [];
  const timeByPeriod = new Map(
    CLASS_SCHEDULE.map((slot) => [slot.classNo, slot.time]),
  );

  const sessionMap = new Map();
  records.forEach((rec) => {
    const key = `${rec.attendanceDate || ""}|${rec.period ?? ""}`;
    if (!sessionMap.has(key)) {
      sessionMap.set(key, {
        date: rec.attendanceDate || "-",
        period: rec.period,
        timeSlot: timeByPeriod.get(rec.period) || "-",
        presentCount: 0,
        absentList: [],
        totalMarked: 0,
      });
    }
    const bucket = sessionMap.get(key);
    bucket.totalMarked += 1;
    const statusNorm = String(rec.status || "").trim().toLowerCase();
    if (statusNorm === "present" || statusNorm === "p") {
      bucket.presentCount += 1;
    } else {
      bucket.absentList.push(
        `${pdfSafe(rec.usn)} (${pdfSafe(rec.studentName, "Student")})`,
      );
    }
  });

  const sessionRows = Array.from(sessionMap.values()).sort((a, b) => {
    const dateCmp = String(b.date).localeCompare(String(a.date));
    if (dateCmp !== 0) return dateCmp;
    return Number(b.period || 0) - Number(a.period || 0);
  });

  const recordedStudents = students.filter((s) => s.attendancePercent != null);
  const eligibleStudents = recordedStudents.filter(
    (s) => Number(s.attendancePercent) >= 75,
  );
  const shortageStudents = recordedStudents.filter(
    (s) => Number(s.attendancePercent) < 75,
  );
  const borderlineStudents = eligibleStudents.filter(
    (s) => Number(s.attendancePercent) < 85,
  );
  const pendingStudents = students.filter((s) => s.attendancePercent == null);

  const avgAttendance =
    recordedStudents.length > 0
      ? (
          recordedStudents.reduce(
            (sum, s) => sum + Number(s.attendancePercent),
            0,
          ) / recordedStudents.length
        ).toFixed(1)
      : null;

  const totalSessionsConducted = sessionRows.length || (students[0]?.totalClasses ?? 0);

  const { doc, cursorY: initY } = createReportDoc({
    title: "Student Attendance & Eligibility Report",
    subtitle: `${subject.subject_code} - ${subject.subject_name} | Cumulative Register, Shortage Diagnostics & Session Log`,
    facultyProfile,
    criteriaPairs: [
      { label: "Academic Year & Semester", value: `${subject.academic_year} | Semester ${subject.semester} (${subject.section})` },
      { label: "Subject", value: `${subject.subject_code} - ${subject.subject_name}` },
      { label: "Enrolled Strength & Sessions", value: `${students.length} Students | ${totalSessionsConducted} Session(s)` },
      {
        label: "Class Average & Eligibility",
        value: avgAttendance == null ? "No Recorded Sessions" : `${avgAttendance}% Avg | ${eligibleStudents.length}/${recordedStudents.length} Eligible`,
      },
    ],
  });

  let y = drawNarrativeBlock(
    doc,
    initY,
    "Attendance Analytics & Institutional Eligibility Overview",
    [
      `Out of ${students.length} enrolled student(s) in ${subject.subject_code} (${subject.subject_name}, Sem ${subject.semester} - ${subject.section}), ${recordedStudents.length} have recorded attendance history across ${totalSessionsConducted} conducted session(s)${avgAttendance != null ? `, yielding a class average attendance of ${avgAttendance}%` : ""}.`,
      `Eligibility Distribution: ${eligibleStudents.length} student(s) meet the mandatory 75% attendance threshold (including ${borderlineStudents.length} in the 75%-84.9% caution band), ${shortageStudents.length} student(s) are currently below 75% (Attendance Shortage), and ${pendingStudents.length} have no recorded sessions yet.`,
    ],
  );

  if (shortageStudents.length > 0) {
    y = drawNarrativeBlock(
      doc,
      y,
      `Priority Attention: ${shortageStudents.length} Student(s) Below 75% Attendance Threshold`,
      [
        `The following students require mentoring and parent/advisor notification due to attendance below the 75% university eligibility requirement.`,
      ],
      "warn",
    );

    y = renderStyledTable(
      doc,
      y,
      [
        "Sl.",
        "USN",
        "Student Name",
        "Conducted",
        "Attended",
        "Absent",
        "Attendance %",
        "Recovery Advisory",
      ],
      shortageStudents.map((st, idx) => {
        const conducted = Number(st.totalClasses || 0);
        const attended = Number(st.attendedClasses || 0);
        const classesNeeded = Math.max(1, Math.ceil(3 * conducted - 4 * attended));
        return [
          idx + 1,
          pdfSafe(st.studentId),
          pdfSafe(st.studentName),
          conducted,
          attended,
          Number(st.absentClasses || 0),
          `${Number(st.attendancePercent).toFixed(1)}%`,
          `Shortage by ${(75 - Number(st.attendancePercent)).toFixed(1)}% (needs ${classesNeeded} consecutive present class(es) to reach 75%).`,
        ];
      }),
      {
        0: { cellWidth: 10, halign: "center" },
        1: { cellWidth: 26 },
        3: { cellWidth: 20, halign: "center" },
        4: { cellWidth: 18, halign: "center" },
        5: { cellWidth: 16, halign: "center" },
        6: { cellWidth: 22, halign: "center" },
      },
    );
  }

  y = drawSectionHeader(
    doc,
    y,
    "1. Cumulative Student-Wise Attendance Register",
    "Complete attendance breakdown, percentage standing, and academic eligibility advisory for every enrolled student.",
  );

  if (students.length > 0) {
    y = renderStyledTable(
      doc,
      y,
      [
        "Sl.",
        "USN",
        "Student Name",
        "Conducted",
        "Attended",
        "Absent",
        "Attendance %",
        "Eligibility Status",
        "Advisory Remark",
      ],
      students.map((st, idx) => {
        const pct = st.attendancePercent == null ? null : Number(st.attendancePercent);
        let statusText = "Pending";
        let advisory = "No attendance sessions recorded yet.";
        if (pct != null) {
          if (pct >= 85) {
            statusText = "Eligible (>=75%)";
            advisory = "Good attendance standing.";
          } else if (pct >= 75) {
            statusText = "Eligible (>=75%)";
            advisory = "Caution zone (75%-84.9%) - monitor absences closely.";
          } else {
            statusText = "Shortage (<75%)";
            advisory = "Below threshold - immediate attendance counseling advised.";
          }
        }
        return [
          idx + 1,
          pdfSafe(st.studentId),
          pdfSafe(st.studentName),
          st.totalClasses ?? 0,
          st.attendedClasses ?? 0,
          st.absentClasses ?? 0,
          pct == null ? "No Records" : `${pct.toFixed(1)}%`,
          statusText,
          advisory,
        ];
      }),
      {
        0: { cellWidth: 10, halign: "center" },
        1: { cellWidth: 26 },
        3: { cellWidth: 19, halign: "center" },
        4: { cellWidth: 18, halign: "center" },
        5: { cellWidth: 16, halign: "center" },
        6: { cellWidth: 22, halign: "center" },
        7: { cellWidth: 28, halign: "center" },
      },
    );
  } else {
    y = drawEmptySectionNotice(doc, y, "No enrolled students found for this subject.");
  }

  y = drawSectionHeader(
    doc,
    y,
    "2. Chronological Session-by-Session Conducted Class Log",
    "Date-wise and period-wise class execution summary listing attendance turnout and absentee USNs.",
  );

  if (sessionRows.length > 0) {
    renderStyledTable(
      doc,
      y,
      [
        "Sl.",
        "Session Date",
        "Period & Time Slot",
        "Marked",
        "Present",
        "Absent",
        "Turnout %",
        "Absentee Details (USN & Name)",
      ],
      sessionRows.map((sess, idx) => {
        const turnout =
          sess.totalMarked > 0
            ? `${((sess.presentCount / sess.totalMarked) * 100).toFixed(1)}%`
            : "-";
        return [
          idx + 1,
          pdfSafe(sess.date),
          `Period ${pdfSafe(sess.period)} (${pdfSafe(sess.timeSlot)})`,
          sess.totalMarked,
          sess.presentCount,
          sess.absentList.length,
          turnout,
          sess.absentList.length === 0
            ? "All students present (0 absent)"
            : sess.absentList.join(", "),
        ];
      }),
      {
        0: { cellWidth: 10, halign: "center" },
        1: { cellWidth: 24 },
        2: { cellWidth: 38 },
        3: { cellWidth: 15, halign: "center" },
        4: { cellWidth: 15, halign: "center" },
        5: { cellWidth: 15, halign: "center" },
        6: { cellWidth: 18, halign: "center" },
      },
    );
  } else {
    drawEmptySectionNotice(
      doc,
      y,
      "No attendance sessions have been submitted yet for this subject.",
    );
  }

  const fileName = `${sanitizeFilePart(facultyProfile.facultyId)}_Attendance_${sanitizeFilePart(subject.subject_code)}_Sem${subject.semester}_${sanitizeFilePart(subject.academic_year)}.pdf`;
  finalizeAndSavePdf(
    doc,
    fileName,
    `Attendance Report - ${subject.subject_code} (Sem ${subject.semester}, Sec ${subject.section})`,
  );
  showToast?.(
    `Attendance PDF downloaded (${students.length} students, ${sessionRows.length} conducted session(s)).`,
  );
}
