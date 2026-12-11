import { test } from "node:test";
import assert from "node:assert/strict";
import {
  computeCoAttainmentRows,
  computeImpactAnalytics,
  computePoAttainmentSummary,
  createDefaultAttainmentConfig,
  resolveStudentAssessmentRows,
} from "./obeAnalytics.js";

test("CO & PO attainment calculations compute levels and weighted PO summary accurately", () => {
  const roster = [
    {
      studentId: "4JK25EC001",
      studentName: "Alice",
      iaMarks: { ia1: 22, ia2: 24, task1: 20, task2: 20, external: 42 },
    },
    {
      studentId: "4JK25EC002",
      studentName: "Bob",
      iaMarks: { ia1: 18, ia2: 14, task1: 18, task2: 18, external: 34 },
    },
    {
      studentId: "4JK25EC003",
      studentName: "Charlie",
      iaMarks: { ia1: 10, ia2: 8, task1: 10, task2: 10, external: 14 },
    },
  ];
  const rows = resolveStudentAssessmentRows("subj-1", roster, {});
  const config = createDefaultAttainmentConfig();
  config.outcomes = [
    {
      code: "CO1",
      description: "Test CO1",
      source: "ia1",
      indirectScore: "3",
      mapping: { PO1: 3, PO2: 0 },
    },
  ];

  const coRows = computeCoAttainmentRows(rows, config);
  assert.equal(coRows[0].assessedCount, 3);
  assert.equal(coRows[0].targetAchievedCount, 2); // >= 15/25 (60%)
  assert.equal(coRows[0].achievedPercent, 66.7);
  assert.equal(coRows[0].directLevel, 2);
  assert.equal(coRows[0].overallLevel, 2.2); // 0.8 * 2 + 0.2 * 3

  const poSummary = computePoAttainmentSummary(coRows);
  const po1 = poSummary.find((item) => item.code === "PO1");
  const po2 = poSummary.find((item) => item.code === "PO2");
  assert.equal(po1.attainedLevel, 2.2);
  assert.equal(po2.attainedLevel, null);
});

test("Impact analytics tracks progression, pass rate, grade distribution, and at-risk students", () => {
  const roster = [
    {
      studentId: "4JK25EC001",
      studentName: "Alice",
      iaMarks: { ia1: 20, ia2: 24, task1: 20, task2: 22, external: 45 },
    },
    {
      studentId: "4JK25EC002",
      studentName: "Charlie",
      iaMarks: { ia1: 15, ia2: 8, task1: 10, task2: 10, external: 15 },
    },
  ];
  const rows = resolveStudentAssessmentRows("subj-1", roster, {});
  const analytics = computeImpactAnalytics(rows, 40);

  assert.equal(analytics.totalStudents, 2);
  assert.equal(analytics.assessedTotalCount, 2);
  assert.equal(analytics.passedCount, 1);
  assert.equal(analytics.passRate, 50);
  assert.equal(analytics.distinctionCount, 1);
  assert.equal(analytics.progression.improvedCount, 1);
  assert.equal(analytics.progression.declinedCount, 1);
  assert.equal(analytics.atRiskStudents.length, 1);
  assert.equal(analytics.atRiskStudents[0].studentId, "4JK25EC002");
});
