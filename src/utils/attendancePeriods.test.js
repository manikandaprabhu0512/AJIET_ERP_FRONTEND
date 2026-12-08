import { test } from 'node:test';
import assert from 'node:assert/strict';
import { attendanceClock, availableAttendancePeriods, CLASS_SCHEDULE } from './attendancePeriods.js';

test('shows periods 1–4 at 12:18 PM, all past periods, and no future dates', () => {
  const now = new Date('2026-12-07T06:48:00Z');
  assert.deepEqual(availableAttendancePeriods('2026-12-07', now).map((item) => item.classNo), [1, 2, 3, 4]);
  assert.equal(availableAttendancePeriods('2026-12-06', now).length, 7);
  assert.equal(availableAttendancePeriods('2026-12-08', now).length, 0);
});

test('reveals a period only when its start time is reached', () => {
  for (const period of CLASS_SCHEDULE) {
    const now = new Date(Date.UTC(2026, 11, 7, 0, period.start - 330));
    assert.equal(availableAttendancePeriods('2026-12-07', new Date(now.getTime() - 1000)).length, period.classNo - 1);
    assert.equal(availableAttendancePeriods('2026-12-07', now).length, period.classNo);
  }
});

test('handles morning, breaks and India midnight', () => {
  for (const [time, count] of [['03:29', 0], ['05:30', 2], ['08:00', 4], ['12:00', 7]]) {
    assert.equal(availableAttendancePeriods('2026-12-07', new Date(`2026-12-07T${time}:00Z`)).length, count);
  }
  assert.equal(attendanceClock(new Date('2026-12-06T20:00:00Z')).date, '2026-12-07');
});
