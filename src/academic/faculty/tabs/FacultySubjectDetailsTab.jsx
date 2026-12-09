import {
  CLASS_SCHEDULE,
  attendanceClock,
  availableAttendancePeriods,
} from "../../../utils/attendancePeriods";
import React, { useState, useEffect, useRef } from "react";
import * as XLSX from "xlsx";
import {
  Check,
  ChevronDown,
  ChevronUp,
  Download,
  FileText,
  Pencil,
  Send,
  Sparkles,
  Trash2,
  Upload,
  X,
} from "lucide-react";
import Toast from "../../../common/Toast";
import {
  getFacultyAssignedSubjectsApi,
  generateTheoryLessonPlanApi,
  getFacultyLessonPlanApi,
  getFacultyPracticalBatchesApi,
  getFacultySubjectRosterApi,
  submitFacultyAttendanceApi,
  submitFacultyIaMarksApi,
  submitFacultyLessonPlanApi,
} from "../../../services/apiService";
import {
  calculateIaResults,
  formatIaResult,
  readIaMark,
} from "../../../utils/iaResults";
import {
  clearGeneratedLessonPlan,
  createDefaultCourseInformationSheet,
  createDefaultLessonExecution,
  loadCourseInformationSheet,
  loadGeneratedLessonPlan,
  getGeneratedLessonPlanStorageKey,
  loadLessonExecution,
  saveCourseInformationSheet,
  saveGeneratedLessonPlan,
  saveLessonExecution,
} from "../utils/lessonPlanStorage";
import { generateLessonPlanFromFile } from "../utils/lessonPlanGenerator";
import {
  defaultTheoryActivities,
  theoryPlanRows,
} from "../utils/theoryPlanFormat";

const getStartTimeLabel = (timeSlot) =>
  String(timeSlot || "")
    .split(" - ")[0]
    .trim();

const isTheoryAndLabSubject = (category, name) => {
  const cat = String(category || "")
    .trim()
    .toUpperCase();
  const title = String(name || "")
    .trim()
    .toUpperCase();
  return (
    cat === "IPCC" ||
    cat.includes("INTEGRATED") ||
    (cat.includes("THEORY") && cat.includes("LAB")) ||
    (title.includes("THEORY") && title.includes("LAB"))
  );
};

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
  initialSelection = null,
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
    useState("lesson-plan");
  const [cisDraft, setCisDraft] = useState(createDefaultCourseInformationSheet);
  const [cisStatus, setCisStatus] = useState("");
  const [attendanceDate, setAttendanceDate] = useState(
    () => attendanceClock().date,
  );
  const [attendanceSessionType, setAttendanceSessionType] = useState("Theory");
  const [attendanceLabHours, setAttendanceLabHours] = useState(1);
  const [practicalBatches, setPracticalBatches] = useState([]);
  const [selectedPracticalBatchId, setSelectedPracticalBatchId] = useState("");
  const [attendanceNow, setAttendanceNow] = useState(() => new Date());
  const [attendanceTime, setAttendanceTime] = useState(CLASS_SCHEDULE[0].time);
  const [attendancePeriod, setAttendancePeriod] = useState(1);
  const [dailyAttendanceStatus, setDailyAttendanceStatus] = useState({});
  const [isSubmittingAttendance, setIsSubmittingAttendance] = useState(false);
  const [lessonExecution, setLessonExecution] = useState(
    createDefaultLessonExecution,
  );
  const [lessonSessionType, setLessonSessionType] = useState("Theory");
  const [lessonSyllabusFile, setLessonSyllabusFile] = useState(null);
  const [lessonSyllabusFileName, setLessonSyllabusFileName] = useState("");
  const [lessonTotalHours, setLessonTotalHours] = useState("40");
  const [storedGeneratedLessonPlan, setGeneratedLessonPlan] = useState(null);
  const [selectedPlannedHourNo, setSelectedPlannedHourNo] = useState(1);
  const [editingLectureNo, setEditingLectureNo] = useState(null);
  const [editingTopicDraft, setEditingTopicDraft] = useState("");
  const [isGeneratingLessonPlan, setIsGeneratingLessonPlan] = useState(false);
  const [isSubmittingLessonPlan, setIsSubmittingLessonPlan] = useState(false);
  const [isLessonPlanExpanded, setIsLessonPlanExpanded] = useState(true);
  const [lessonGeneratorNotice, setLessonGeneratorNotice] = useState(null);
  const generationController = useRef(null);
  const [lessonReviews, setLessonReviews] = useState({});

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

    if (generatedLessonPlan?.entries?.length > 0 && selectedSubject) {
      setGeneratedLessonPlan((currentPlan) => {
        if (!currentPlan?.entries?.length) return currentPlan;
        const nextEntries = currentPlan.entries.map((entry) =>
          entry.hourNo === selectedPlannedHourNo
            ? {
                ...entry,
                ...(field === "actualTopic" ? { actualTopic: value } : {}),
                ...(field === "status" ? { status: value } : {}),
                ...(field === "remarks" ? { remarks: value } : {}),
              }
            : entry,
        );
        const updatedPlan = { ...currentPlan, entries: nextEntries };
        saveGeneratedLessonPlan(
          facultyId,
          selectedSubject,
          currentPlan.sessionType,
          updatedPlan,
        );
        return updatedPlan;
      });
    }
  };
  const [iaMarksDraft, setIaMarksDraft] = useState({});
  const [isSubmittingIaMarks, setIsSubmittingIaMarks] = useState(false);
  const [iaExcelFileName, setIaExcelFileName] = useState("");
  const [subjectFormStatus, setSubjectStatus] = useState(null);
  const setSubjectFormStatus = (message, isError = false) =>
    setSubjectStatus(message ? { message, isError } : null);
  const isAssessmentSubmitting =
    isSubmittingAttendance || isSubmittingIaMarks || isSubmittingLessonPlan;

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
  const hasTheoryAndLab = isTheoryAndLabSubject(
    selectedSubjectCategory,
    selectedSubject?.name,
  );
  const isLabSession = hasTheoryAndLab && attendanceSessionType === "Lab";
  const isLabOnlySubject =
    String(selectedSubjectCategory || "")
      .trim()
      .toUpperCase() === "LAB";
  const isLabAttendance = isLabSession || isLabOnlySubject;
  const activePracticalBatch = isLabAttendance
    ? practicalBatches.find(
        (batch) => String(batch.id) === String(selectedPracticalBatchId),
      ) || null
    : null;
  const activeBatchIdSet = activePracticalBatch
    ? new Set(activePracticalBatch.studentIds || [])
    : null;
  const attendanceRoster = activeBatchIdSet
    ? subjectRoster.filter((record) =>
        activeBatchIdSet.has(
          String(record.studentId || "")
            .trim()
            .toUpperCase(),
        ),
      )
    : subjectRoster;
  const activeLessonSessionType = hasTheoryAndLab
    ? lessonSessionType
    : isLabOnlySubject
      ? "Lab"
      : "Theory";
  const currentLessonPlanKey = getGeneratedLessonPlanStorageKey(
    facultyId,
    selectedSubject,
    activeLessonSessionType,
  );
  const generatedLessonPlan =
    storedGeneratedLessonPlan?._contextKey === currentLessonPlanKey
      ? storedGeneratedLessonPlan
      : null;
  const lessonReview = lessonReviews[currentLessonPlanKey] || null;
  const setLessonReview = (value) =>
    setLessonReviews((previous) => ({
      ...previous,
      [currentLessonPlanKey]: value,
    }));
  const generatedEntries = generatedLessonPlan?.entries || [];
  const lessonPlanLocked = ["Submitted", "Pending", "Approved"].includes(
    lessonReview?.hodStatus || generatedLessonPlan?.hodStatus,
  );
  const theoryActivities =
    activeLessonSessionType === "Theory"
      ? (generatedLessonPlan?.supplementaryRows ??
        defaultTheoryActivities(generatedEntries.length))
      : [];
  const displayedPlanRows =
    activeLessonSessionType === "Theory"
      ? theoryPlanRows(generatedEntries, theoryActivities)
      : generatedEntries;
  useEffect(() => {
    generationController.current?.abort();
    setIsGeneratingLessonPlan(false);
    return () => generationController.current?.abort();
  }, [selectedSubjectId, activeLessonSessionType, authToken]);
  const activePlannedEntry =
    generatedEntries.find((entry) => entry.hourNo === selectedPlannedHourNo) ||
    generatedEntries[0] ||
    null;
  const completedPlannedHours = generatedEntries.filter(
    (entry) => entry.status === "Completed",
  ).length;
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

  useEffect(() => {
    if (
      !selectedSubjectCode ||
      !selectedSubjectSemester ||
      !selectedSubjectSection ||
      !selectedSubjectAcademicYear ||
      !facultyId ||
      !authToken
    ) {
      return undefined;
    }

    let isCurrent = true;
    getFacultyPracticalBatchesApi({
      token: authToken,
      subjectCode: selectedSubjectCode,
      semester: selectedSubjectSemester,
      section: selectedSubjectSection,
      academicYear: selectedSubjectAcademicYear,
    })
      .then((batches) => {
        if (!isCurrent) return;
        setPracticalBatches(batches);
        setSelectedPracticalBatchId((currentId) =>
          batches.some((batch) => String(batch.id) === String(currentId))
            ? currentId
            : "",
        );
      })
      .catch(() => {
        if (isCurrent) setPracticalBatches([]);
      });

    return () => {
      isCurrent = false;
    };
  }, [
    selectedSubjectCode,
    selectedSubjectSemester,
    selectedSubjectSection,
    selectedSubjectAcademicYear,
    facultyId,
    authToken,
  ]);

  useEffect(() => {
    if (
      !selectedSubjectCode ||
      !selectedSubjectSemester ||
      !selectedSubjectSection ||
      !selectedSubjectAcademicYear ||
      !facultyId ||
      !authToken
    ) {
      return undefined;
    }

    let isCurrent = true;
    const refreshPlan = () => getFacultyLessonPlanApi({
      token: authToken,
      subjectCode: selectedSubjectCode,
      semester: selectedSubjectSemester,
      section: selectedSubjectSection,
      academicYear: selectedSubjectAcademicYear,
      sessionType: activeLessonSessionType,
    })
      .then((remotePlan) => {
        if (!isCurrent || !remotePlan) return;
        setLessonReview(remotePlan);
        const subjectKey = {
          subject_code: selectedSubjectCode,
          semester: selectedSubjectSemester,
          section: selectedSubjectSection,
          academic_year: selectedSubjectAcademicYear,
        };
        const localPlan = loadGeneratedLessonPlan(
          facultyId,
          subjectKey,
          activeLessonSessionType,
        );
        const canKeepCorrections =
          remotePlan.hodStatus === "Rejected" &&
          localPlan?.hodStatus === "Rejected" &&
          localPlan?.revision === remotePlan.revision;
        const syncedPlan = canKeepCorrections
          ? {
              ...localPlan,
              hodStatus: remotePlan.hodStatus,
              hodRemarks: remotePlan.hodRemarks,
              reviewedAt: remotePlan.reviewedAt,
            }
          : remotePlan;
        if (
          localPlan?.revision === remotePlan.revision &&
          !canKeepCorrections
        ) {
          syncedPlan.entries = syncedPlan.entries.map((entry) => {
            const localEntry = localPlan.entries?.find(
              (local) => local.hourNo === entry.hourNo,
            );
            return localEntry
              ? {
                  ...entry,
                  actualTopic: localEntry.actualTopic || "",
                  status: localEntry.status || "",
                  remarks: localEntry.remarks || "",
                }
              : entry;
          });
        }
        saveGeneratedLessonPlan(
          facultyId,
          subjectKey,
          activeLessonSessionType,
          syncedPlan,
        );
        setGeneratedLessonPlan({
          ...syncedPlan,
          _contextKey: currentLessonPlanKey,
        });
        if (!canKeepCorrections) {
          setLessonTotalHours(
            String(syncedPlan.totalHours || syncedPlan.entries.length),
          );
          setLessonSyllabusFileName(syncedPlan.fileName || "");
          setEditingLectureNo(null);
          setEditingTopicDraft("");
        }
      })
      .catch(() => {
        // Ignore silent fetch failures when offline; local plan remains usable
      });

    refreshPlan();
    const refreshTimer = setInterval(refreshPlan, 20000);
    window.addEventListener("focus", refreshPlan);
    return () => {
      isCurrent = false;
      clearInterval(refreshTimer);
      window.removeEventListener("focus", refreshPlan);
    };
  }, [
    selectedSubjectCode,
    selectedSubjectSemester,
    selectedSubjectSection,
    selectedSubjectAcademicYear,
    activeLessonSessionType,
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

  const applyLoadedGeneratedPlan = (subject, sessionType) => {
    const savedPlan = subject
      ? loadGeneratedLessonPlan(facultyId, subject, sessionType)
      : null;
    setGeneratedLessonPlan(
      savedPlan
        ? {
            ...savedPlan,
            _contextKey: getGeneratedLessonPlanStorageKey(
              facultyId,
              subject,
              sessionType,
            ),
          }
        : null,
    );
    setLessonSyllabusFile(null);
    setLessonSyllabusFileName(savedPlan?.fileName || "");
    setLessonTotalHours(
      savedPlan?.totalHours
        ? String(savedPlan.totalHours)
        : sessionType === "Lab"
          ? "12"
          : "40",
    );
    const nextPending =
      savedPlan?.entries?.find((entry) => entry.status !== "Completed") ||
      savedPlan?.entries?.[0];
    setSelectedPlannedHourNo(nextPending?.hourNo || 1);
    setEditingLectureNo(null);
    setEditingTopicDraft("");
    setIsLessonPlanExpanded(true);
    setLessonGeneratorNotice(null);
  };

  useEffect(() => {
    if (!initialSelection || !assignedSubjects.length) return;
    const subject = assignedSubjects.find(
      (item) =>
        item.subject_code === initialSelection.subjectCode &&
        String(item.semester) === String(initialSelection.semester) &&
        item.section === initialSelection.section &&
        item.academic_year === initialSelection.academicYear,
    );
    if (!subject) return;
    const id = `${subject.subject_code}|${subject.semester}|${subject.section}|${subject.academic_year}`;
    setSubjectAcademicYear(subject.academic_year);
    setSubjectSemester(String(subject.semester));
    setSelectedSubjectId(id);
    setLessonSessionType(initialSelection.sessionType || "Theory");
    setAttendanceSessionType(initialSelection.sessionType || "Theory");
    applyLoadedGeneratedPlan(
      {
        ...subject,
        id,
        code: subject.subject_code,
        name: subject.subject_name,
      },
      initialSelection.sessionType || "Theory",
    );
    setSubjectAssessmentTab("attendance");
  }, [initialSelection, assignedSubjects]);

  const handleLessonSyllabusUpload = (event) => {
    if (lessonPlanLocked) return;
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    if (
      activeLessonSessionType === "Theory" &&
      (!/\.(pdf|txt)$/i.test(file.name) || file.size > 5 * 1024 * 1024)
    ) {
      setLessonGeneratorNotice({
        message:
          "Upload a syllabus PDF or TXT file up to 5 MB for theory generation.",
        isError: true,
      });
      return;
    }
    setLessonSyllabusFile(file);
    setLessonSyllabusFileName(file.name);
    setLessonGeneratorNotice(null);
  };

  const handleGenerateLessonPlan = async () => {
    if (lessonPlanLocked) return;
    if (!selectedSubject) return;
    if (!lessonSyllabusFile) {
      setLessonGeneratorNotice({
        message:
          "Please upload a syllabus file before generating the lesson plan.",
        isError: true,
      });
      return;
    }

    const parsedHours = Number(lessonTotalHours);
    const minHours = activeLessonSessionType === "Theory" ? 5 : 1;
    if (
      !Number.isInteger(parsedHours) ||
      parsedHours < minHours ||
      parsedHours > 120
    ) {
      setLessonGeneratorNotice({
        message: `Enter a whole number of hours between ${minHours} and 120.`,
        isError: true,
      });
      return;
    }

    setIsGeneratingLessonPlan(true);
    setLessonGeneratorNotice(null);
    const controller = new AbortController();
    generationController.current = controller;
    try {
      const result =
        activeLessonSessionType === "Theory"
          ? await generateTheoryLessonPlanApi({
              token: authToken,
              allocationId: selectedSubject.allocation_id,
              file: lessonSyllabusFile,
              totalHours: parsedHours,
              signal: controller.signal,
            })
          : await generateLessonPlanFromFile({
              file: lessonSyllabusFile,
              totalHours: parsedHours,
              sessionType: activeLessonSessionType,
              subjectName: selectedSubject.name,
            });
      if (controller.signal.aborted) return;

      const nextPlan = {
        _contextKey: currentLessonPlanKey,
        sessionType: activeLessonSessionType,
        hodStatus:
          (lessonReview?.hodStatus || generatedLessonPlan?.hodStatus) ===
          "Rejected"
            ? "Rejected"
            : undefined,
        hodRemarks: lessonReview?.hodRemarks || generatedLessonPlan?.hodRemarks,
        revision: lessonReview?.revision ?? generatedLessonPlan?.revision,
        totalHours: result.entries.length,
        fileName: lessonSyllabusFile.name,
        generatedAt: result.generatedAt,
        entries: result.entries,
        supplementaryRows:
          activeLessonSessionType === "Theory"
            ? defaultTheoryActivities(result.entries.length)
            : [],
      };

      saveGeneratedLessonPlan(
        facultyId,
        selectedSubject,
        activeLessonSessionType,
        nextPlan,
      );
      setGeneratedLessonPlan(nextPlan);
      setSelectedPlannedHourNo(1);
      setEditingLectureNo(null);
      setEditingTopicDraft("");
      setIsLessonPlanExpanded(true);
      setLessonGeneratorNotice({
        message:
          result.provider === "groq"
            ? `Generated ${result.entries.length} theory lectures covering all five modules. Review or edit the topics before submitting to HOD.`
            : result.usedFallback
              ? `Generated ${result.entries.length}-hour ${activeLessonSessionType} lesson plan from ${lessonSyllabusFile.name}. No selectable text was found in this file, so editable structured hour slots were created.`
              : `Generated ${result.entries.length}-hour ${activeLessonSessionType} lesson plan from ${lessonSyllabusFile.name} (${result.extractedTopicCount} syllabus topics mapped).`,
        isError: false,
      });
    } catch (error) {
      if (controller.signal.aborted) return;
      setLessonGeneratorNotice({
        message:
          error.message ||
          "Unable to read the uploaded syllabus file. Try .pdf, .docx, .xlsx, .csv, or .txt.",
        isError: true,
      });
    } finally {
      if (generationController.current === controller) {
        setIsGeneratingLessonPlan(false);
        generationController.current = null;
      }
    }
  };

  const updatePlanRow = (row, field, value) => {
    if (lessonPlanLocked) return;
    if (!selectedSubject || !generatedLessonPlan) return;
    const updatedPlan = row.isActivity
      ? {
          ...generatedLessonPlan,
          supplementaryRows: theoryActivities.map((item) =>
            item.rowId === row.rowId ? { ...item, [field]: value } : item,
          ),
        }
      : {
          ...generatedLessonPlan,
          entries: generatedEntries.map((item) =>
            item.hourNo === row.hourNo ? { ...item, [field]: value } : item,
          ),
        };
    setGeneratedLessonPlan(updatedPlan);
    saveGeneratedLessonPlan(
      facultyId,
      selectedSubject,
      generatedLessonPlan.sessionType,
      updatedPlan,
    );
  };

  const handleStartEditLecture = (entry) => {
    if (lessonPlanLocked) return;
    setEditingLectureNo(entry.isActivity ? entry.rowId : entry.hourNo);
    setEditingTopicDraft(entry.plannedTopic || "");
  };

  const handleCancelEditLecture = () => {
    setEditingLectureNo(null);
    setEditingTopicDraft("");
  };

  const handleSaveEditLecture = (hourNo) => {
    if (lessonPlanLocked) return;
    if (!selectedSubject || !generatedLessonPlan) return;
    const trimmed = editingTopicDraft.trim();
    if (!trimmed) return;
    const nextEntries = generatedLessonPlan.entries.map((entry) =>
      entry.hourNo === hourNo ? { ...entry, plannedTopic: trimmed } : entry,
    );
    const supplementaryRows = theoryActivities.map((row) =>
      row.rowId === hourNo ? { ...row, plannedTopic: trimmed } : row,
    );
    const updatedPlan = {
      ...generatedLessonPlan,
      entries: nextEntries,
      supplementaryRows,
    };
    setGeneratedLessonPlan(updatedPlan);
    saveGeneratedLessonPlan(
      facultyId,
      selectedSubject,
      generatedLessonPlan.sessionType,
      updatedPlan,
    );
    setEditingLectureNo(null);
    setEditingTopicDraft("");
  };

  const handleSubmitLessonPlanToHod = async () => {
    if (lessonPlanLocked) return;
    if (
      !selectedSubject ||
      !authToken ||
      !generatedLessonPlan?.entries?.length
    ) {
      return;
    }

    const trimmedDraft = editingTopicDraft.trim();
    const entriesToSubmit =
      editingLectureNo != null && trimmedDraft
        ? generatedLessonPlan.entries.map((entry) =>
            entry.hourNo === editingLectureNo
              ? { ...entry, plannedTopic: trimmedDraft }
              : entry,
          )
        : generatedLessonPlan.entries;

    setIsSubmittingLessonPlan(true);
    setLessonGeneratorNotice(null);
    try {
      const response = await submitFacultyLessonPlanApi(authToken, {
        subjectCode: selectedSubject.code,
        revision: lessonReview?.revision ?? generatedLessonPlan.revision,
        subjectName: selectedSubject.name,
        academicYear: selectedSubject.academic_year,
        semester: selectedSubject.semester,
        section: selectedSubject.section,
        sessionType: generatedLessonPlan.sessionType,
        totalHours: entriesToSubmit.length,
        fileName: generatedLessonPlan.fileName || lessonSyllabusFileName || "",
        entries: entriesToSubmit,
        supplementaryRows: theoryActivities.map((row) =>
          row.rowId === editingLectureNo && trimmedDraft
            ? { ...row, plannedTopic: trimmedDraft }
            : row,
        ),
      });

      const submittedPlan = {
        ...generatedLessonPlan,
        ...response.lessonPlan,
        supplementaryRows: theoryActivities.map((row) =>
          row.rowId === editingLectureNo && trimmedDraft
            ? { ...row, plannedTopic: trimmedDraft }
            : row,
        ),
        entries: entriesToSubmit,
        hodStatus: response.lessonPlan?.hodStatus || "Submitted",
        submittedAt:
          response.lessonPlan?.submittedAt || generatedLessonPlan.submittedAt,
      };
      saveGeneratedLessonPlan(
        facultyId,
        selectedSubject,
        generatedLessonPlan.sessionType,
        submittedPlan,
      );
      setGeneratedLessonPlan(submittedPlan);
      setLessonReview(submittedPlan);
      setEditingLectureNo(null);
      setEditingTopicDraft("");
      const successMessage =
        response.message || "Lesson plan submitted to HOD successfully.";
      setLessonGeneratorNotice({
        message: successMessage,
        isError: false,
      });
      showToast?.(successMessage);
    } catch (error) {
      setLessonGeneratorNotice({
        message: error.message || "Failed to submit lesson plan to HOD.",
        isError: true,
      });
    } finally {
      setIsSubmittingLessonPlan(false);
    }
  };

  const handleClearGeneratedLessonPlan = () => {
    if (lessonPlanLocked) return;
    if (!selectedSubject) return;
    clearGeneratedLessonPlan(
      facultyId,
      selectedSubject,
      activeLessonSessionType,
    );
    setGeneratedLessonPlan(null);
    setLessonSyllabusFile(null);
    setLessonSyllabusFileName("");
    setSelectedPlannedHourNo(1);
    setEditingLectureNo(null);
    setEditingTopicDraft("");
    setLessonGeneratorNotice({
      message: `Cleared ${activeLessonSessionType} lesson plan.`,
      isError: false,
    });
  };

  const handleAttendanceSubmit = async (event) => {
    event.preventDefault();
    if (!selectedSubject || !authToken || attendanceRoster.length === 0) return;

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

    const students = attendanceRoster.map((record) => {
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
        sessionType: hasTheoryAndLab
          ? attendanceSessionType
          : isLabOnlySubject
            ? "Lab"
            : undefined,
        hours: isLabAttendance ? Number(attendanceLabHours) : 1,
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
                setPracticalBatches([]);
                setSelectedPracticalBatchId("");
                setGeneratedLessonPlan(null);
                setLessonSyllabusFile(null);
                setLessonSyllabusFileName("");
                setLessonGeneratorNotice(null);
                setSubjectAssessmentTab("lesson-plan");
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
                setPracticalBatches([]);
                setSelectedPracticalBatchId("");
                setGeneratedLessonPlan(null);
                setLessonSyllabusFile(null);
                setLessonSyllabusFileName("");
                setLessonGeneratorNotice(null);
                setSubjectAssessmentTab("lesson-plan");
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
                setAttendanceSessionType("Theory");
                setAttendanceLabHours(1);
                setPracticalBatches([]);
                setSelectedPracticalBatchId("");
                const nextSubject = availableSubjects.find(
                  (subj) => subj.id === nextId,
                );
                const nextCategory =
                  nextSubject?.category ??
                  nextSubject?.subject_category ??
                  nextSubject?.subject_type ??
                  nextSubject?.subjectType;
                const nextHasTheoryAndLab = isTheoryAndLabSubject(
                  nextCategory,
                  nextSubject?.name,
                );
                const nextIsLabOnly =
                  String(nextCategory || "")
                    .trim()
                    .toUpperCase() === "LAB";
                const initialLessonType =
                  !nextHasTheoryAndLab && nextIsLabOnly ? "Lab" : "Theory";
                setLessonSessionType(initialLessonType);
                applyLoadedGeneratedPlan(nextSubject, initialLessonType);
                setLessonExecution(
                  nextSubject
                    ? loadLessonExecution(facultyId, nextSubject)
                    : createDefaultLessonExecution(),
                );
                setCisDraft(
                  nextSubject
                    ? loadCourseInformationSheet(facultyId, nextSubject)
                    : createDefaultCourseInformationSheet(),
                );
                setCisStatus("");
                setSubjectAssessmentTab("lesson-plan");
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
                  <span>Teaching Hours/Week (L:T:P:S)</span>
                  <strong>{selectedSubjectTeachingHours || "—"}</strong>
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
                aria-selected={subjectAssessmentTab === "lesson-plan"}
                className={
                  subjectAssessmentTab === "lesson-plan" ? "active" : ""
                }
                onClick={() => setSubjectAssessmentTab("lesson-plan")}
              >
                Lesson Plan
              </button>
              <button
                type="button"
                disabled={isAssessmentSubmitting}
                role="tab"
                aria-selected={subjectAssessmentTab === "cis"}
                className={subjectAssessmentTab === "cis" ? "active" : ""}
                onClick={() => setSubjectAssessmentTab("cis")}
              >
                CIS
              </button>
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
                  <div
                    className={`attendance-selection-grid${
                      isLabAttendance && hasTheoryAndLab
                        ? " has-lab-batch"
                        : hasTheoryAndLab || isLabAttendance
                          ? " has-session-type"
                          : ""
                    }`}
                  >
                    {hasTheoryAndLab && (
                      <label>
                        Class Type
                        <select
                          value={attendanceSessionType}
                          disabled={isAssessmentSubmitting}
                          onChange={(event) => {
                            const nextType = event.target.value;
                            setAttendanceSessionType(nextType);
                            if (nextType !== "Lab") {
                              setAttendanceLabHours(1);
                              setSelectedPracticalBatchId("");
                            }
                            setSubjectFormStatus("");
                          }}
                        >
                          <option value="Theory">Theory</option>
                          <option value="Lab">Lab</option>
                        </select>
                      </label>
                    )}
                    {isLabAttendance && (
                      <label>
                        Batch
                        <select
                          value={selectedPracticalBatchId}
                          disabled={
                            isAssessmentSubmitting ||
                            subjectRosterLoading ||
                            practicalBatches.length === 0
                          }
                          onChange={(event) => {
                            setSelectedPracticalBatchId(event.target.value);
                            setSubjectFormStatus("");
                          }}
                        >
                          <option value="">
                            {practicalBatches.length === 0
                              ? `No batches (${subjectRoster.length})`
                              : `All Students (${subjectRoster.length})`}
                          </option>
                          {practicalBatches.map((batch) => (
                            <option key={batch.id} value={String(batch.id)}>
                              {batch.batchName} ({batch.studentCount}{" "}
                              {batch.studentCount === 1
                                ? "Student"
                                : "Students"}
                              )
                            </option>
                          ))}
                        </select>
                      </label>
                    )}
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
                      {isLabAttendance ? "Starting Time" : "Time"}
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
                            <option value={period.time}>
                              {isLabAttendance
                                ? getStartTimeLabel(period.time)
                                : period.time}
                            </option>
                            {!isLabAttendance &&
                              period.classNo === 4 &&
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
                    {isLabAttendance ? (
                      <label>
                        Hours
                        <select
                          value={attendanceLabHours}
                          disabled={
                            isAssessmentSubmitting ||
                            availablePeriods.length === 0
                          }
                          onChange={(event) => {
                            setAttendanceLabHours(Number(event.target.value));
                            setSubjectFormStatus("");
                          }}
                        >
                          <option value={1}>1</option>
                          <option value={2}>2</option>
                          <option value={3}>3</option>
                        </select>
                      </label>
                    ) : (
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
                    )}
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
                              ? isLabAttendance
                                ? `Lab (${attendanceLabHours} ${
                                    Number(attendanceLabHours) === 1
                                      ? "Hour"
                                      : "Hours"
                                  })`
                                : `Period ${attendancePeriod}`
                              : "No period available"}
                            <small>
                              {hasAvailablePeriod
                                ? isLabAttendance
                                  ? getStartTimeLabel(attendanceTime)
                                  : attendanceTime
                                : ""}
                            </small>
                            {activePracticalBatch && (
                              <small>{activePracticalBatch.batchName}</small>
                            )}
                            {hasTheoryAndLab && !isLabSession && (
                              <small>{attendanceSessionType}</small>
                            )}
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
                        ) : attendanceRoster.length === 0 ? (
                          <tr>
                            <td colSpan="5">
                              {activePracticalBatch
                                ? `No students are assigned to ${activePracticalBatch.batchName} yet.`
                                : "No students match this subject's department, academic year, semester, and section."}
                            </td>
                          </tr>
                        ) : (
                          attendanceRoster.map((record, index) => {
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
                        ? isLabAttendance
                          ? `Lab (${attendanceLabHours} ${
                              Number(attendanceLabHours) === 1
                                ? "Hour"
                                : "Hours"
                            })${activePracticalBatch ? ` · ${activePracticalBatch.batchName}` : ""} | ${getStartTimeLabel(attendanceTime)}`
                          : `Period ${attendancePeriod} | ${attendanceTime}`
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
                      const displayedPlannedTopic =
                        activePlannedEntry?.plannedTopic || lesson.plannedTopic;
                      const displayedPlanSubtitle = activePlannedEntry
                        ? `${activeLessonSessionType} · ${activePlannedEntry.moduleLabel} · Hour ${activePlannedEntry.hourNo} of ${generatedEntries.length}`
                        : `Approved Lesson Plan: Unit ${index + 1}`;
                      return (
                        <article className="lesson-plan-card" key={index}>
                          <div className="lesson-card-header">
                            <strong>
                              {isLabAttendance
                                ? `Lab (${attendanceLabHours} ${
                                    Number(attendanceLabHours) === 1
                                      ? "Hour"
                                      : "Hours"
                                  })`
                                : `Class ${index + 1}`}
                            </strong>
                            <span>
                              {isLabAttendance
                                ? getStartTimeLabel(attendanceTime)
                                : CLASS_SCHEDULE[index].time}
                            </span>
                          </div>
                          <div className="lesson-approved-plan">
                            <span>Planned Topic</span>
                            {generatedEntries.length > 0 && (
                              <select
                                className="lesson-planned-hour-select"
                                aria-label="Select planned lesson hour"
                                value={selectedPlannedHourNo}
                                onChange={(event) =>
                                  setSelectedPlannedHourNo(
                                    Number(event.target.value),
                                  )
                                }
                              >
                                {generatedEntries.map((entry) => (
                                  <option
                                    key={entry.hourNo}
                                    value={entry.hourNo}
                                  >
                                    Lecture {entry.hourNo} — {entry.moduleLabel}
                                  </option>
                                ))}
                              </select>
                            )}
                            <strong>{displayedPlannedTopic}</strong>
                            <small>{displayedPlanSubtitle}</small>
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
                      attendanceRoster.length === 0 ||
                      Boolean(subjectRosterError)
                    }
                  >
                    {isSubmittingAttendance
                      ? "Saving Attendance..."
                      : "Submit Attendance & Report"}
                  </button>
                </div>
              </form>
            ) : subjectAssessmentTab === "cis" ? (
              <form
                className="cis-entry-form"
                onSubmit={(event) => {
                  event.preventDefault();
                  if (!selectedSubject) return;
                  saveCourseInformationSheet(
                    facultyId,
                    selectedSubject,
                    cisDraft,
                  );
                  setCisStatus(
                    "Course Information Sheet (CIS) saved successfully.",
                  );
                }}
              >
                <section className="subject-entry-section cis-entry-section">
                  <div className="subject-entry-heading">
                    <div>
                      <span className="subject-entry-kicker">
                        Course Information Sheet
                      </span>
                      <h3>CIS Details</h3>
                    </div>
                    <span className="delivery-period-pill">
                      {selectedSubject.code} ·{" "}
                      {selectedSubjectTeachingHours || "L:T:P:S"}
                    </span>
                  </div>

                  <div className="cis-form-grid">
                    <label className="cis-form-field">
                      <span>Prerequisites</span>
                      <input
                        type="text"
                        value={cisDraft.prerequisites}
                        placeholder="e.g. Basic Electronics, Engineering Mathematics"
                        onChange={(event) => {
                          setCisDraft((prev) => ({
                            ...prev,
                            prerequisites: event.target.value,
                          }));
                          setCisStatus("");
                        }}
                      />
                    </label>

                    <label className="cis-form-field">
                      <span>Assessment / CIE Overview</span>
                      <input
                        type="text"
                        value={cisDraft.assessmentPlan}
                        placeholder="e.g. IA1 (25) + IA2 (25) + Assignments/Lab (25)"
                        onChange={(event) => {
                          setCisDraft((prev) => ({
                            ...prev,
                            assessmentPlan: event.target.value,
                          }));
                          setCisStatus("");
                        }}
                      />
                    </label>

                    <label className="cis-form-field cis-full-width">
                      <span>Course Objectives</span>
                      <textarea
                        rows={3}
                        value={cisDraft.courseObjectives}
                        placeholder="Enter course objectives for this subject..."
                        onChange={(event) => {
                          setCisDraft((prev) => ({
                            ...prev,
                            courseObjectives: event.target.value,
                          }));
                          setCisStatus("");
                        }}
                      />
                    </label>

                    <label className="cis-form-field cis-full-width">
                      <span>Course Outcomes (COs)</span>
                      <textarea
                        rows={3}
                        value={cisDraft.courseOutcomes}
                        placeholder="CO1: ...&#10;CO2: ..."
                        onChange={(event) => {
                          setCisDraft((prev) => ({
                            ...prev,
                            courseOutcomes: event.target.value,
                          }));
                          setCisStatus("");
                        }}
                      />
                    </label>

                    <label className="cis-form-field cis-full-width">
                      <span>Textbooks &amp; Reference Books</span>
                      <textarea
                        rows={3}
                        value={cisDraft.textbooks}
                        placeholder="List prescribed textbooks and reference materials..."
                        onChange={(event) => {
                          setCisDraft((prev) => ({
                            ...prev,
                            textbooks: event.target.value,
                          }));
                          setCisStatus("");
                        }}
                      />
                    </label>
                  </div>

                  {cisStatus && (
                    <p
                      className="lesson-generator-notice is-success"
                      role="status"
                    >
                      {cisStatus}
                    </p>
                  )}
                </section>

                <div className="subject-form-actions">
                  <button type="submit" className="subject-submit-button">
                    Save CIS
                  </button>
                </div>
              </form>
            ) : subjectAssessmentTab === "ia" ? (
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
                          {IA_MARK_COLUMNS.map(({ field, label }) => (
                            <th key={field} scope="col">
                              {label}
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
            ) : (
              <div className="lesson-plan-tab-panel">
                <section className="subject-entry-section lesson-generator-section">
                  <div className="subject-entry-heading">
                    <div>
                      <span className="subject-entry-kicker">
                        Lesson Plan Setup
                      </span>
                      <h3>Syllabus Lesson Plan Generator</h3>
                    </div>
                    <span className="delivery-period-pill">
                      {generatedEntries.length > 0
                        ? `${activeLessonSessionType} · ${generatedEntries.length} Hours Generated`
                        : `${activeLessonSessionType} Plan`}
                    </span>
                  </div>

                  {hasTheoryAndLab && (
                    <label className="lesson-generator-field">
                      <span>Class Type</span>
                      <select
                        value={lessonSessionType}
                        disabled={
                          isAssessmentSubmitting || isGeneratingLessonPlan
                        }
                        onChange={(event) => {
                          const nextType = event.target.value;
                          setLessonSessionType(nextType);
                          applyLoadedGeneratedPlan(selectedSubject, nextType);
                        }}
                      >
                        <option value="Theory">Theory</option>
                        <option value="Lab">Lab</option>
                      </select>
                    </label>
                  )}

                  {!lessonPlanLocked && (
                    <div className="lesson-generator-card">
                      <p className="lesson-generator-subtext">
                        {activeLessonSessionType === "Theory"
                          ? "Upload the syllabus PDF or TXT (up to 5 MB) and enter the total theory hours. Generate one lecture per hour covering all five modules."
                          : "Select the class type, upload syllabus, enter total hours, and generate the hour-wise lesson plan."}
                      </p>

                      <div
                        className={`lesson-generator-controls${
                          hasTheoryAndLab ? " has-session-type" : ""
                        }`}
                      >
                        <div className="lesson-generator-field lesson-upload-field">
                          <span className="lesson-field-label">
                            Upload Syllabus
                          </span>
                          <label
                            className="lesson-file-picker"
                            htmlFor="lesson-syllabus-upload"
                          >
                            <span className="lesson-file-badge">
                              <Upload size={14} />
                              <span>Choose File</span>
                            </span>
                            <span
                              className="lesson-file-name"
                              title={
                                lessonSyllabusFileName ||
                                (activeLessonSessionType === "Theory"
                                  ? "PDF or TXT, up to 5 MB"
                                  : "PDF, DOCX, XLSX, CSV, or TXT")
                              }
                            >
                              {lessonSyllabusFileName || "No file chosen"}
                            </span>
                          </label>
                          <input
                            id="lesson-syllabus-upload"
                            type="file"
                            accept={
                              activeLessonSessionType === "Theory"
                                ? ".pdf,.txt"
                                : ".pdf,.doc,.docx,.txt,.csv,.xlsx,.xls"
                            }
                            disabled={
                              isAssessmentSubmitting ||
                              isGeneratingLessonPlan ||
                              lessonPlanLocked
                            }
                            onChange={handleLessonSyllabusUpload}
                          />
                        </div>

                        <label className="lesson-generator-field">
                          <span>No. of Hours</span>
                          <input
                            type="number"
                            min={
                              activeLessonSessionType === "Theory" ? "5" : "1"
                            }
                            max="120"
                            step="1"
                            placeholder={
                              activeLessonSessionType === "Lab"
                                ? "e.g. 12"
                                : "e.g. 40"
                            }
                            value={lessonTotalHours}
                            disabled={
                              isAssessmentSubmitting ||
                              isGeneratingLessonPlan ||
                              lessonPlanLocked
                            }
                            onChange={(event) => {
                              setLessonTotalHours(event.target.value);
                              setLessonGeneratorNotice(null);
                            }}
                          />
                        </label>

                        <div className="lesson-generator-action">
                          <span
                            className="lesson-field-label lesson-action-spacer"
                            aria-hidden="true"
                          >
                            Action
                          </span>
                          <button
                            type="button"
                            className="lesson-generate-button"
                            disabled={
                              isAssessmentSubmitting ||
                              isGeneratingLessonPlan ||
                              lessonPlanLocked
                            }
                            onClick={handleGenerateLessonPlan}
                          >
                            <Sparkles size={15} />
                            <span>
                              {isGeneratingLessonPlan
                                ? "Generating..."
                                : "Generate Lesson Plan"}
                            </span>
                          </button>
                        </div>
                      </div>

                      {lessonGeneratorNotice && (
                        <p
                          className={`lesson-generator-notice ${
                            lessonGeneratorNotice.isError
                              ? "is-error"
                              : "is-success"
                          }`}
                          role="status"
                        >
                          {lessonGeneratorNotice.message}
                        </p>
                      )}
                    </div>
                  )}

                  {generatedEntries.length > 0 && (
                    <div className="generated-plan-panel">
                      <div className="generated-plan-header">
                        <div className="generated-plan-title-group">
                          <FileText size={16} />
                          <div>
                            <strong>
                              {generatedLessonPlan.sessionType} Lesson Plan (
                              {generatedEntries.length} Hours)
                            </strong>
                            <span>
                              {completedPlannedHours} /{" "}
                              {generatedEntries.length} Completed
                              {generatedLessonPlan.fileName
                                ? ` · ${generatedLessonPlan.fileName}`
                                : ""}
                            </span>
                          </div>
                        </div>
                        <div className="generated-plan-actions">
                          <button
                            type="button"
                            className="btn-secondary-action generated-plan-toggle"
                            onClick={() =>
                              setIsLessonPlanExpanded((prev) => !prev)
                            }
                          >
                            {isLessonPlanExpanded ? (
                              <>
                                <ChevronUp size={14} />
                                <span>Hide Plan</span>
                              </>
                            ) : (
                              <>
                                <ChevronDown size={14} />
                                <span>Show Plan</span>
                              </>
                            )}
                          </button>
                          {!lessonPlanLocked && (
                            <button
                              type="button"
                              className="btn-secondary-action generated-plan-clear"
                              onClick={handleClearGeneratedLessonPlan}
                              disabled={
                                isAssessmentSubmitting || lessonPlanLocked
                              }
                              title="Clear generated lesson plan"
                            >
                              <Trash2 size={14} />
                              <span>Clear</span>
                            </button>
                          )}
                        </div>
                      </div>

                      {isLessonPlanExpanded && (
                        <div className="generated-plan-table-wrap">
                          <table
                            className={`erp-data-table generated-plan-table${activeLessonSessionType === "Theory" ? " is-theory" : ""}`}
                          >
                            <thead>
                              <tr>
                                <th>
                                  {activeLessonSessionType === "Theory"
                                    ? "Lecture hour"
                                    : "Lecture No."}
                                </th>
                                <th>Topics to be Covered</th>
                                {activeLessonSessionType === "Theory" && (
                                  <th>Teaching Mode</th>
                                )}
                                {!lessonPlanLocked && <th>Edit</th>}
                              </tr>
                            </thead>
                            <tbody>
                              {displayedPlanRows.map((entry) => {
                                const rowKey = entry.isActivity
                                  ? entry.rowId
                                  : entry.hourNo;
                                const isEditingRow =
                                  editingLectureNo === rowKey;
                                return (
                                  <tr
                                    key={rowKey}
                                    className={
                                      isEditingRow ? "is-selected-hour" : ""
                                    }
                                  >
                                    <td className="cell-code">
                                      {activeLessonSessionType === "Theory"
                                        ? entry.isActivity
                                          ? entry.label
                                          : `L${entry.hourNo}`
                                        : entry.hourNo}
                                      {entry.isActivity && isEditingRow && (
                                        <select
                                          aria-label={`Position of ${entry.plannedTopic}`}
                                          value={entry.afterLecture}
                                          onChange={(event) =>
                                            updatePlanRow(
                                              entry,
                                              "afterLecture",
                                              Number(event.target.value),
                                            )
                                          }
                                        >
                                          <option value={0}>Before L1</option>
                                          {generatedEntries.map((lecture) => (
                                            <option
                                              key={lecture.hourNo}
                                              value={lecture.hourNo}
                                            >
                                              After L{lecture.hourNo}
                                            </option>
                                          ))}
                                        </select>
                                      )}
                                    </td>
                                    <td className="generated-topic-cell">
                                      {isEditingRow ? (
                                        <textarea
                                          rows={2}
                                          className="generated-topic-input"
                                          value={editingTopicDraft}
                                          autoFocus
                                          aria-label={`Topics to be covered for ${entry.isActivity ? entry.plannedTopic : `L${entry.hourNo}`}`}
                                          onChange={(event) =>
                                            setEditingTopicDraft(
                                              event.target.value,
                                            )
                                          }
                                          onKeyDown={(event) => {
                                            if (
                                              event.key === "Enter" &&
                                              !event.shiftKey
                                            ) {
                                              event.preventDefault();
                                              handleSaveEditLecture(rowKey);
                                            } else if (event.key === "Escape") {
                                              event.preventDefault();
                                              handleCancelEditLecture();
                                            }
                                          }}
                                        />
                                      ) : (
                                        <span className="generated-topic-text">
                                          {entry.plannedTopic}
                                        </span>
                                      )}
                                    </td>
                                    {activeLessonSessionType === "Theory" && (
                                      <td>
                                        <input
                                          className="generated-topic-input"
                                          aria-label={`Teaching mode for ${entry.isActivity ? entry.plannedTopic : `L${entry.hourNo}`}`}
                                          value={entry.teachingMode || ""}
                                          maxLength={120}
                                          placeholder="Enter teaching mode"
                                          disabled={
                                            isAssessmentSubmitting ||
                                            lessonPlanLocked
                                          }
                                          onChange={(event) =>
                                            updatePlanRow(
                                              entry,
                                              "teachingMode",
                                              event.target.value,
                                            )
                                          }
                                        />
                                      </td>
                                    )}
                                    {!lessonPlanLocked && (
                                      <td>
                                        <div className="plan-row-actions">
                                          {isEditingRow ? (
                                            <>
                                              <button
                                                type="button"
                                                className="plan-row-action-btn is-save"
                                                disabled={
                                                  !editingTopicDraft.trim() ||
                                                  lessonPlanLocked
                                                }
                                                onClick={() =>
                                                  handleSaveEditLecture(rowKey)
                                                }
                                              >
                                                <Check size={13} />
                                                <span>Save</span>
                                              </button>
                                              <button
                                                type="button"
                                                className="plan-row-action-btn is-cancel"
                                                onClick={
                                                  handleCancelEditLecture
                                                }
                                              >
                                                <X size={13} />
                                                <span>Cancel</span>
                                              </button>
                                            </>
                                          ) : (
                                            <button
                                              type="button"
                                              className="plan-row-action-btn"
                                              onClick={() =>
                                                handleStartEditLecture(entry)
                                              }
                                            >
                                              <Pencil size={13} />
                                              <span>Edit</span>
                                            </button>
                                          )}
                                        </div>
                                      </td>
                                    )}
                                  </tr>
                                );
                              })}
                            </tbody>
                          </table>
                        </div>
                      )}
                      {generatedLessonPlan.hodRemarks && (
                        <p className="lesson-generator-subtext">
                          <strong>HOD remarks:</strong>{" "}
                          {generatedLessonPlan.hodRemarks}
                        </p>
                      )}
                      <div className="generated-plan-footer">
                        <span
                          className={`generated-plan-hod-status${
                            generatedLessonPlan.hodStatus ? " is-submitted" : ""
                          }`}
                        >
                          {generatedLessonPlan.hodStatus
                            ? `Status: ${generatedLessonPlan.hodStatus === "Submitted" ? "Pending Approval" : generatedLessonPlan.hodStatus}`
                            : "Review or edit any lecture topics above, then submit to HOD."}
                        </span>
                        {!lessonPlanLocked && (
                          <button
                            type="button"
                            className="lesson-submit-hod-button"
                            disabled={
                              isAssessmentSubmitting || lessonPlanLocked
                            }
                            onClick={handleSubmitLessonPlanToHod}
                          >
                            <Send size={14} />
                            <span>
                              {isSubmittingLessonPlan
                                ? "Submitting to HOD..."
                                : generatedLessonPlan.hodStatus
                                  ? "Resubmit to HOD"
                                  : "Submit"}
                            </span>
                          </button>
                        )}
                      </div>
                    </div>
                  )}
                </section>
              </div>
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
