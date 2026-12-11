import { calculateIaResults, readIaMark } from "../../../utils/iaResults.js";

export const PO_PSO_COLUMNS = [
  "PO1",
  "PO2",
  "PO3",
  "PO4",
  "PO5",
  "PO6",
  "PO7",
  "PO8",
  "PO9",
  "PO10",
  "PO11",
  "PO12",
  "PSO1",
  "PSO2",
];

export const ASSESSMENT_SOURCE_OPTIONS = [
  { value: "ia1", label: "IA 1", maxMarks: 25 },
  { value: "ia2", label: "IA 2", maxMarks: 25 },
  { value: "finalIa", label: "Final IA", maxMarks: 25 },
  { value: "finalTask", label: "Final Task", maxMarks: 25 },
  { value: "finalCie", label: "Final CIE", maxMarks: 50 },
  { value: "external", label: "SEE External", maxMarks: 50 },
  { value: "total", label: "Overall Total", maxMarks: 100 },
];

export const GRADE_BAND_ORDER = ["O", "A", "B", "C", "D", "E", "F"];

export function resolveStudentAssessmentRows(
  selectedSubjectId,
  subjectRoster = [],
  iaMarksDraft = {},
) {
  return (subjectRoster || []).map((record) => {
    const draftKey = `${selectedSubjectId}-${record.studentId}`;
    const draft = iaMarksDraft[draftKey] || {
      ia1: record.iaMarks?.ia1 ?? "",
      ia2: record.iaMarks?.ia2 ?? "",
      task1: record.iaMarks?.task1 ?? "",
      task2: record.iaMarks?.task2 ?? "",
      external: record.iaMarks?.external ?? "",
    };
    const computed = calculateIaResults(draft);
    return {
      studentId: record.studentId,
      studentName: record.studentName,
      ia1: readIaMark(draft.ia1),
      ia2: readIaMark(draft.ia2),
      task1: readIaMark(draft.task1),
      task2: readIaMark(draft.task2),
      external: readIaMark(draft.external),
      finalIa: computed.finalIa,
      finalTask: computed.finalTask,
      finalCie: computed.finalCie,
      total: computed.total,
      gradePoints: computed.gradePoints,
      gradeLetter: computed.gradeLetter,
    };
  });
}

export function createDefaultAttainmentConfig() {
  const defaultSources = ["ia1", "ia1", "ia2", "finalCie", "total"];
  const outcomes = Array.from({ length: 5 }, (_, index) => {
    const coCode = `CO${index + 1}`;
    const mapping = {};
    PO_PSO_COLUMNS.forEach((col, colIdx) => {
      mapping[col] = (index + colIdx) % 3 === 0 ? 2 : colIdx < 3 ? 1 : 0;
    });
    return {
      code: coCode,
      description: `Course Outcome ${index + 1}`,
      source: defaultSources[index] || "total",
      indirectScore: "2.5",
      mapping,
    };
  });

  return {
    targetPercent: 60,
    directWeightPercent: 80,
    indirectWeightPercent: 20,
    level3Threshold: 70,
    level2Threshold: 60,
    level1Threshold: 50,
    outcomes,
  };
}

export function computeAttainmentLevel(achievedPercent, config) {
  if (achievedPercent == null || Number.isNaN(achievedPercent)) return 0;
  if (achievedPercent >= Number(config.level3Threshold ?? 70)) return 3;
  if (achievedPercent >= Number(config.level2Threshold ?? 60)) return 2;
  if (achievedPercent >= Number(config.level1Threshold ?? 50)) return 1;
  return 0;
}

export function computeCoAttainmentRows(studentRows = [], config) {
  const sourceByValue = Object.fromEntries(
    ASSESSMENT_SOURCE_OPTIONS.map((item) => [item.value, item]),
  );
  const targetRatio = Math.max(0, Math.min(100, Number(config.targetPercent) || 60)) / 100;
  const directW = Math.max(0, Math.min(100, Number(config.directWeightPercent) || 80)) / 100;
  const indirectW = Math.max(0, Math.min(100, Number(config.indirectWeightPercent) || 20)) / 100;

  return (config.outcomes || []).map((outcome) => {
    const sourceMeta = sourceByValue[outcome.source] || ASSESSMENT_SOURCE_OPTIONS[0];
    const cutoffMarks = sourceMeta.maxMarks * targetRatio;
    const assessed = studentRows.filter((row) => typeof row[sourceMeta.value] === "number");
    const targetAchievers = assessed.filter((row) => row[sourceMeta.value] >= cutoffMarks);
    const achievedPercent = assessed.length
      ? Number(((targetAchievers.length / assessed.length) * 100).toFixed(1))
      : null;
    const directLevel = assessed.length
      ? computeAttainmentLevel(achievedPercent, config)
      : 0;
    const parsedIndirect =
      outcome.indirectScore === "" || outcome.indirectScore == null
        ? null
        : Math.max(0, Math.min(3, Number(outcome.indirectScore)));
    const overallLevel = assessed.length
      ? Number(
          (
            directW * directLevel +
            indirectW * (parsedIndirect ?? directLevel)
          ).toFixed(2),
        )
      : null;

    return {
      ...outcome,
      sourceLabel: sourceMeta.label,
      maxMarks: sourceMeta.maxMarks,
      cutoffMarks: Number(cutoffMarks.toFixed(1)),
      assessedCount: assessed.length,
      targetAchievedCount: targetAchievers.length,
      achievedPercent,
      directLevel,
      indirectLevel: parsedIndirect,
      overallLevel,
    };
  });
}

export function computePoAttainmentSummary(coRows = []) {
  return PO_PSO_COLUMNS.map((poCode) => {
    let weightedSum = 0;
    let totalWeight = 0;
    let mappedCoCount = 0;

    coRows.forEach((row) => {
      const weight = Number(row.mapping?.[poCode] ?? 0);
      if (weight > 0) {
        mappedCoCount += 1;
        if (typeof row.overallLevel === "number") {
          weightedSum += weight * row.overallLevel;
          totalWeight += weight;
        }
      }
    });

    return {
      code: poCode,
      mappedCoCount,
      averageCorrelation: mappedCoCount
        ? Number(
            (
              coRows.reduce((sum, row) => sum + Number(row.mapping?.[poCode] ?? 0), 0) /
              mappedCoCount
            ).toFixed(2),
          )
        : 0,
      attainedLevel:
        totalWeight > 0 ? Number((weightedSum / totalWeight).toFixed(2)) : null,
    };
  });
}

export function computeImpactAnalytics(studentRows = [], passMarks = 40) {
  const componentSpecs = [
    { key: "ia1", label: "IA 1", max: 25, passCutoff: 10 },
    { key: "ia2", label: "IA 2", max: 25, passCutoff: 10 },
    { key: "finalTask", label: "Final Task", max: 25, passCutoff: 10 },
    { key: "finalCie", label: "Final CIE", max: 50, passCutoff: 20 },
    { key: "external", label: "SEE External", max: 50, passCutoff: 18 },
    { key: "total", label: "Overall Total", max: 100, passCutoff: passMarks },
  ];

  const componentMetrics = componentSpecs.map((spec) => {
    const values = studentRows
      .map((row) => row[spec.key])
      .filter((val) => typeof val === "number");
    const count = values.length;
    const avg = count
      ? Number((values.reduce((sum, val) => sum + val, 0) / count).toFixed(2))
      : null;
    const highest = count ? Math.max(...values) : null;
    const lowest = count ? Math.min(...values) : null;
    const passed = values.filter((val) => val >= spec.passCutoff).length;
    return {
      ...spec,
      count,
      average: avg,
      averagePercent: avg != null ? Number(((avg / spec.max) * 100).toFixed(1)) : 0,
      highest,
      lowest,
      passRate: count ? Number(((passed / count) * 100).toFixed(1)) : null,
    };
  });

  const totalAssessed = studentRows.filter((r) => typeof r.total === "number");
  const cieAssessed = studentRows.filter((r) => typeof r.finalCie === "number");
  const passedCount = totalAssessed.filter((r) => r.total >= passMarks).length;
  const distinctionCount = totalAssessed.filter((r) => r.total >= 70).length;

  const gradeCounts = Object.fromEntries(GRADE_BAND_ORDER.map((g) => [g, 0]));
  totalAssessed.forEach((row) => {
    if (row.gradeLetter && Object.hasOwn(gradeCounts, row.gradeLetter)) {
      gradeCounts[row.gradeLetter] += 1;
    }
  });

  const iaProgression = studentRows.filter(
    (row) => typeof row.ia1 === "number" && typeof row.ia2 === "number",
  );
  const improvedCount = iaProgression.filter((r) => r.ia2 > r.ia1).length;
  const declinedCount = iaProgression.filter((r) => r.ia2 < r.ia1).length;
  const steadyCount = iaProgression.filter((r) => r.ia2 === r.ia1).length;

  const atRiskStudents = studentRows
    .map((row) => {
      const reasons = [];
      if (typeof row.finalCie === "number" && row.finalCie < 20) {
        reasons.push(`Low CIE (${Number(row.finalCie.toFixed(1))}/50)`);
      }
      if (typeof row.external === "number" && row.external < 18) {
        reasons.push(`Low SEE (${Number(row.external.toFixed(1))}/50)`);
      }
      if (typeof row.total === "number" && row.total < passMarks) {
        reasons.push(`Total below ${passMarks}% (${Number(row.total.toFixed(1))}/100)`);
      }
      if (
        typeof row.ia1 === "number" &&
        typeof row.ia2 === "number" &&
        row.ia1 - row.ia2 >= 5
      ) {
        reasons.push(`IA drop (${row.ia1} → ${row.ia2})`);
      }
      return reasons.length > 0 ? { ...row, reasons } : null;
    })
    .filter(Boolean);

  return {
    totalStudents: studentRows.length,
    assessedTotalCount: totalAssessed.length,
    assessedCieCount: cieAssessed.length,
    passRate: totalAssessed.length
      ? Number(((passedCount / totalAssessed.length) * 100).toFixed(1))
      : null,
    passedCount,
    distinctionCount,
    componentMetrics,
    gradeDistribution: GRADE_BAND_ORDER.map((letter) => ({
      letter,
      count: gradeCounts[letter],
      percent: totalAssessed.length
        ? Number(((gradeCounts[letter] / totalAssessed.length) * 100).toFixed(1))
        : 0,
    })),
    progression: {
      trackedCount: iaProgression.length,
      improvedCount,
      declinedCount,
      steadyCount,
    },
    atRiskStudents,
  };
}

const ATTAINMENT_STORAGE_KEY = "ajiet_faculty_attainment_configs_v1";
const IMPACT_STORAGE_KEY = "ajiet_faculty_impact_notes_v1";

function readStorageMap(key) {
  try {
    const raw = localStorage.getItem(key);
    const parsed = raw ? JSON.parse(raw) : {};
    return parsed && typeof parsed === "object" ? parsed : {};
  } catch {
    return {};
  }
}

function writeStorageMap(key, map) {
  try {
    localStorage.setItem(key, JSON.stringify(map));
  } catch {
    // Ignore storage quota errors
  }
}

export function loadSubjectAttainmentConfig(allocationKey) {
  const map = readStorageMap(ATTAINMENT_STORAGE_KEY);
  return map[allocationKey] || createDefaultAttainmentConfig();
}

export function saveSubjectAttainmentConfig(allocationKey, config) {
  const map = readStorageMap(ATTAINMENT_STORAGE_KEY);
  map[allocationKey] = config;
  writeStorageMap(ATTAINMENT_STORAGE_KEY, map);
}

export function createDefaultImpactNotes() {
  return {
    learningGaps: "",
    correctiveActions: "",
    expectedImpact: "",
    savedAt: "",
  };
}

export function loadSubjectImpactNotes(allocationKey) {
  const map = readStorageMap(IMPACT_STORAGE_KEY);
  return map[allocationKey] || createDefaultImpactNotes();
}

export function saveSubjectImpactNotes(allocationKey, notes) {
  const map = readStorageMap(IMPACT_STORAGE_KEY);
  map[allocationKey] = {
    ...notes,
    savedAt: new Date().toISOString(),
  };
  writeStorageMap(IMPACT_STORAGE_KEY, map);
}
