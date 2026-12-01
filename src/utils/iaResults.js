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
