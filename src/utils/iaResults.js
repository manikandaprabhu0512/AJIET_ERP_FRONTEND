const IA_GRADE_SCALE = [
  [90, 10, "O"],
  [80, 9, "A"],
  [70, 8, "B"],
  [60, 7, "C"],
  [50, 6, "D"],
  [45, 5, "E"],
  [40, 4, "E"],
  [0, 0, "F"],
];

export const readIaMark = (value) =>
  value == null || value === "" ? null : Number(value);

export const formatIaResult = (value) =>
  typeof value === "number" ? Number(value.toFixed(2)) : (value ?? "—");

export function calculateIaResults(marks) {
  const ia1 = readIaMark(marks.ia1);
  const ia2 = readIaMark(marks.ia2);
  const task1 = readIaMark(marks.task1);
  const task2 = readIaMark(marks.task2);
  const external = readIaMark(marks.external);
  const finalIa = ia1 == null || ia2 == null ? null : (ia1 + ia2) / 2;
  const finalTask = task1 == null || task2 == null
    ? null
    : Math.min((task1 + task2) / 2, 25);
  const finalCie = finalIa == null || finalTask == null ? null : finalIa + finalTask;
  const total = finalCie == null || external == null ? null : finalCie + external;
  const grade = total == null ? null : IA_GRADE_SCALE.find(([minimum]) => total >= minimum);

  return {
    finalIa,
    finalTask,
    finalCie,
    total,
    gradePoints: grade?.[1] ?? null,
    gradeLetter: grade?.[2] ?? null,
  };
}

/**
 * Resolves numeric course credits and final grade point for an assessment or legacy grade record.
 */
export function resolveSubjectCreditAndGradePoint(entry) {
  if (!entry) return null;
  const credits = readIaMark(entry.credits);
  if (credits == null || !Number.isFinite(credits) || credits <= 0) {
    return null;
  }

  const computed = calculateIaResults(entry);
  const directGradePoint = readIaMark(entry.gradePoint ?? entry.grade_point);
  const gradePoint = computed.gradePoints ?? directGradePoint;

  if (gradePoint == null || !Number.isFinite(gradePoint)) {
    return null;
  }

  return {
    credits,
    gradePoint,
    weightedPoints: credits * gradePoint,
  };
}

/**
 * Computes SGPA = Sum(Course Credits * Grade Points) / Sum(Course Credits)
 * for all eligible graded subjects in a single semester.
 */
export function calculateSemesterGpa(subjects = []) {
  let totalCredits = 0;
  let totalWeightedPoints = 0;
  let eligibleCount = 0;

  for (const subject of subjects) {
    const resolved = resolveSubjectCreditAndGradePoint(subject);
    if (!resolved) continue;
    eligibleCount += 1;
    totalCredits += resolved.credits;
    totalWeightedPoints += resolved.weightedPoints;
  }

  if (eligibleCount === 0 || totalCredits <= 0) {
    return {
      sgpa: null,
      totalCredits: 0,
      totalWeightedPoints: 0,
      eligibleCount: 0,
    };
  }

  return {
    sgpa: totalWeightedPoints / totalCredits,
    totalCredits,
    totalWeightedPoints,
    eligibleCount,
  };
}

/**
 * Computes CGPA across all completed/eligible semesters:
 * CGPA = Sum(Course Credits * Grade Points across semesters) / Sum(Course Credits across semesters)
 */
export function calculateCumulativeCgpa(semesterGroups = []) {
  let cumulativeCredits = 0;
  let cumulativeWeightedPoints = 0;
  let completedSemesters = 0;

  for (const subjects of semesterGroups) {
    const semStats = calculateSemesterGpa(subjects);
    if (semStats.eligibleCount > 0 && semStats.totalCredits > 0) {
      completedSemesters += 1;
      cumulativeCredits += semStats.totalCredits;
      cumulativeWeightedPoints += semStats.totalWeightedPoints;
    }
  }

  if (completedSemesters === 0 || cumulativeCredits <= 0) {
    return {
      cgpa: null,
      totalCredits: 0,
      totalWeightedPoints: 0,
      completedSemesters: 0,
    };
  }

  return {
    cgpa: cumulativeWeightedPoints / cumulativeCredits,
    totalCredits: cumulativeCredits,
    totalWeightedPoints: cumulativeWeightedPoints,
    completedSemesters,
  };
}
