export function matchesAttendanceRange(percentages, range, subjectCount) {
  if (range === 'all') return true;
  if (!subjectCount) return false;
  let lowest = Infinity;
  for (let index = 0; index < subjectCount; index++) {
    const value = Number(percentages?.[index] ?? 0);
    lowest = Math.min(lowest, Number.isFinite(value) ? value : 0);
  }
  if (range === 'below75') return lowest < 75;
  if (range === '75to85') return lowest >= 75 && lowest <= 85;
  if (range === 'above75') return lowest > 75;
  return false;
}
