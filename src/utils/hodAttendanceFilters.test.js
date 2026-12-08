import { test } from 'node:test';
import assert from 'node:assert/strict';
import { matchesAttendanceRange } from './hodAttendanceFilters.js';

test('below 75 catches a shortage in even one subject', () => {
  assert.equal(matchesAttendanceRange([99, 99, 74], 'below75', 3), true);
  assert.equal(matchesAttendanceRange([75, 99], 'below75', 2), false);
});

test('75–85 includes both boundaries and uses the weakest subject', () => {
  for (const lowest of [75, 80, 85]) assert.equal(matchesAttendanceRange([99, lowest], '75to85', 2), true);
  for (const lowest of [74.99, 85.01]) assert.equal(matchesAttendanceRange([99, lowest], '75to85', 2), false);
  assert.equal(matchesAttendanceRange([80, 74], '75to85', 2), false);
});

test('existing above-75 filter still requires every subject to exceed 75', () => {
  assert.equal(matchesAttendanceRange([99, 76], 'above75', 2), true);
  assert.equal(matchesAttendanceRange([99, 75], 'above75', 2), false);
});

test('handles unrecorded attendance as zero and excludes empty subject lists from ranges', () => {
  assert.equal(matchesAttendanceRange([90], 'below75', 2), true);
  assert.equal(matchesAttendanceRange([0, 90], 'below75', 2), true);
  for (const range of ['below75', '75to85', 'above75']) assert.equal(matchesAttendanceRange([], range, 0), false);
  assert.equal(matchesAttendanceRange([], 'all', 0), true);
});
