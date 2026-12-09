import { CLASS_SCHEDULE } from "../../../utils/attendancePeriods";
export { CLASS_SCHEDULE };

const DEFAULT_PLANNED_TOPICS = [
  "Introduction",
  "Open-loop system",
  "Closed-loop system",
  "Feedback system",
  "Applications",
  "Revision",
  "Tutorial / Practice",
];

export const createDefaultLessonExecution = () =>
  CLASS_SCHEDULE.map((slot, index) => ({
    unitNo: index + 1,
    classNo: slot.classNo,
    time: slot.time,
    plannedTopic: DEFAULT_PLANNED_TOPICS[index] || `Topic ${index + 1}`,
    actualTopic: "",
    status: "",
    remarks: "",
  }));

export const getLessonPlanStorageKey = (facultyId, subject) => {
  if (!facultyId || !subject) return "";
  const code = subject.subject_code || subject.code || "";
  const sem = subject.semester ?? "";
  const section = subject.section || "";
  const year = subject.academic_year || "";
  return `ajiet_lesson_plan_${String(facultyId).trim().toUpperCase()}_${code}_${sem}_${section}_${year}`;
};

export const loadLessonExecution = (facultyId, subject) => {
  const defaults = createDefaultLessonExecution();
  const key = getLessonPlanStorageKey(facultyId, subject);
  if (!key) return defaults;
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return defaults;
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return defaults;
    return defaults.map((item, idx) => ({
      ...item,
      ...(parsed[idx] || {}),
      unitNo: idx + 1,
      classNo: item.classNo,
      time: item.time,
      plannedTopic: parsed[idx]?.plannedTopic || item.plannedTopic,
    }));
  } catch {
    return defaults;
  }
};

export const saveLessonExecution = (facultyId, subject, entries) => {
  const key = getLessonPlanStorageKey(facultyId, subject);
  if (!key || !Array.isArray(entries)) return;
  try {
    localStorage.setItem(key, JSON.stringify(entries));
  } catch {
    // Ignore storage quota errors silently
  }
};

export const getGeneratedLessonPlanStorageKey = (
  facultyId,
  subject,
  sessionType = "Theory",
) => {
  const baseKey = getLessonPlanStorageKey(facultyId, subject);
  if (!baseKey) return "";
  const normalizedType =
    String(sessionType || "Theory").trim().toUpperCase() === "LAB"
      ? "LAB"
      : "THEORY";
  return `${baseKey}_generated_${normalizedType}`;
};

export const loadGeneratedLessonPlan = (
  facultyId,
  subject,
  sessionType = "Theory",
) => {
  const key = getGeneratedLessonPlanStorageKey(facultyId, subject, sessionType);
  if (!key) return null;
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!parsed || !Array.isArray(parsed.entries) || parsed.entries.length === 0) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
};

export const saveGeneratedLessonPlan = (
  facultyId,
  subject,
  sessionType = "Theory",
  planData,
) => {
  const key = getGeneratedLessonPlanStorageKey(facultyId, subject, sessionType);
  if (!key || !planData) return;
  try {
    localStorage.setItem(key, JSON.stringify(planData));
  } catch {
    // Ignore storage quota errors silently
  }
};

export const clearGeneratedLessonPlan = (
  facultyId,
  subject,
  sessionType = "Theory",
) => {
  const key = getGeneratedLessonPlanStorageKey(facultyId, subject, sessionType);
  if (!key) return;
  try {
    localStorage.removeItem(key);
  } catch {
    // Ignore storage errors silently
  }
};

export const createDefaultCourseInformationSheet = () => ({
  prerequisites: "",
  courseObjectives: "",
  courseOutcomes: "",
  textbooks: "",
  assessmentPlan: "",
});

export const loadCourseInformationSheet = (facultyId, subject) => {
  const defaults = createDefaultCourseInformationSheet();
  const baseKey = getLessonPlanStorageKey(facultyId, subject);
  if (!baseKey) return defaults;
  try {
    const raw = localStorage.getItem(`${baseKey}_cis`);
    if (!raw) return defaults;
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === "object"
      ? { ...defaults, ...parsed }
      : defaults;
  } catch {
    return defaults;
  }
};

export const saveCourseInformationSheet = (facultyId, subject, cisData) => {
  const baseKey = getLessonPlanStorageKey(facultyId, subject);
  if (!baseKey || !cisData) return;
  try {
    localStorage.setItem(`${baseKey}_cis`, JSON.stringify(cisData));
  } catch {
    // Ignore storage quota errors silently
  }
};
