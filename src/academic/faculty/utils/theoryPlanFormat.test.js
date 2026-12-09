import { test } from 'node:test';
import assert from 'node:assert/strict';
import { defaultTheoryActivities, theoryPlanRows } from './theoryPlanFormat.js';

test('40 lectures retain numbering and progress count alongside five supplementary rows', () => {
  const entries = Array.from({ length: 40 }, (_, index) => ({ hourNo: index + 1, moduleLabel: `Module ${Math.floor(index / 8) + 1}`, plannedTopic: `Topic ${index + 1}` }));
  const activities = defaultTheoryActivities(40);
  const rows = theoryPlanRows(entries, activities);
  assert.equal(rows.length, 45);
  assert.equal(entries.length, 40);
  assert.equal(rows[0].plannedTopic, 'Introduction to Course');
  assert.equal(rows.at(-1).label, 'I2');
  assert.deepEqual(rows.filter(row => row.startsModule).map(row => row.hourNo), [1, 9, 17, 25, 33]);
  for (const [label, lecture] of [['A1', 22], ['I1', 28], ['A2', 35], ['I2', 40]]) {
    const position = rows.findIndex(row => row.label === label);
    assert.equal(rows[position - 1].hourNo, lecture);
  }
  assert.equal(new Set(rows.map(row => row.rowId)).size, 45);
});

test('shorter plans and edited activity positions preserve every row without consuming hours', () => {
  const entries = Array.from({ length: 5 }, (_, index) => ({ hourNo: index + 1, moduleLabel: `Module ${index + 1}` }));
  const activities = defaultTheoryActivities(5);
  activities[1] = { ...activities[1], afterLecture: 0, teachingMode: 'Written Assignment', plannedTopic: 'Updated assignment' };
  const restored = JSON.parse(JSON.stringify({ entries, supplementaryRows: activities }));
  const rows = theoryPlanRows(restored.entries, restored.supplementaryRows);
  assert.equal(rows.length, 10);
  assert.equal(rows[1].plannedTopic, 'Updated assignment');
  assert.equal(rows[1].teachingMode, 'Written Assignment');
  assert.equal(rows.filter(row => !row.isActivity).length, 5);
});
