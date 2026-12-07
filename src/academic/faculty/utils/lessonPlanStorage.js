export const CLASS_SCHEDULE = [
  { classNo: 1, time: "9:00am - 9:55am" },
  { classNo: 2, time: "9:55am - 10:50am" },
  { classNo: 3, time: "11:10am - 12:05pm" },
  { classNo: 4, time: "12:05pm - 1:00pm" },
  { classNo: 5, time: "2:00pm - 2:55pm" },
  { classNo: 6, time: "3:05pm - 4:00pm" },
  { classNo: 7, time: "4:00pm - 4:55pm" },
];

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
