import test from "node:test";
import assert from "node:assert/strict";
import {
  buildLessonPlanEntries,
  extractSyllabusTopics,
} from "./lessonPlanGenerator.js";

const SAMPLE_IPCC_SYLLABUS = `
Module 1: Introduction to Microcontrollers
Architecture of ARM Cortex-M; Registers and Memory Map; Pipelining Concepts
Module 2: Instruction Set and Assembly
Data Processing Instructions; Branch and Loop Programming
Practical Component / List of Experiments:
1. Interface LED blinking using GPIO registers
2. Stepper motor rotation control using timer delay
`;

test("extracts separate Theory and Lab topics from IPCC syllabus text", () => {
  const theoryTopics = extractSyllabusTopics(SAMPLE_IPCC_SYLLABUS, {
    sessionType: "Theory",
  });
  assert.equal(theoryTopics.length, 7);
  assert.equal(theoryTopics[0].moduleLabel, "Module 1");
  assert.equal(theoryTopics[0].topic, "Introduction to Microcontrollers");
  assert.equal(theoryTopics[4].moduleLabel, "Module 2");

  const labTopics = extractSyllabusTopics(SAMPLE_IPCC_SYLLABUS, {
    sessionType: "Lab",
  });
  assert.equal(labTopics.length, 2);
  assert.match(labTopics[0].topic, /LED blinking/i);
  assert.match(labTopics[1].topic, /Stepper motor/i);
});

test("distributes topics evenly across requested number of hours", () => {
  const theoryTopics = extractSyllabusTopics(SAMPLE_IPCC_SYLLABUS, {
    sessionType: "Theory",
  });
  const expanded = buildLessonPlanEntries({
    topics: theoryTopics,
    totalHours: 10,
    sessionType: "Theory",
    subjectName: "Microcontrollers",
  });
  assert.equal(expanded.entries.length, 10);
  assert.equal(expanded.usedFallback, false);
  assert.equal(expanded.entries[0].hourNo, 1);
  assert.equal(expanded.entries[9].hourNo, 10);

  const condensed = buildLessonPlanEntries({
    topics: theoryTopics,
    totalHours: 3,
    sessionType: "Theory",
    subjectName: "Microcontrollers",
  });
  assert.equal(condensed.entries.length, 3);
  assert.match(condensed.entries[0].plannedTopic, /;/);
});

test("builds editable fallback slots when no text is extracted", () => {
  const fallback = buildLessonPlanEntries({
    topics: [],
    totalHours: 6,
    sessionType: "Lab",
    subjectName: "Analog Circuits",
  });
  assert.equal(fallback.usedFallback, true);
  assert.equal(fallback.entries.length, 6);
  assert.equal(fallback.entries[0].moduleLabel, "Experiment 1");
});

test("filters out repeated watermarks and symbol stamps like @#Nov2024", () => {
  const noisy = [
    "@#Nov2024",
    "@#Nov2024",
    "@#Nov2024",
    "@#Nov2024",
    "Page 1",
    "Module 1: Signal Processing",
    "Discrete Fourier Transform; Fast Fourier Transform",
  ].join("\n");
  const topics = extractSyllabusTopics(noisy, { sessionType: "Theory" });
  assert.equal(topics.length, 3);
  assert.ok(topics.every((item) => !item.topic.includes("@#Nov2024")));
});
