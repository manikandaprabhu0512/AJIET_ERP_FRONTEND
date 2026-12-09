// Administrative rows never count towards theory hours or execution progress.
export function defaultTheoryActivities(totalHours) {
  return [
    { rowId: 'introduction', label: '', plannedTopic: 'Introduction to Course', afterLecture: 0 },
    { rowId: 'assignment-1', label: 'A1', plannedTopic: 'Assignment 1', afterLecture: Math.max(1, Math.round(totalHours * 22 / 40)) },
    { rowId: 'test-1', label: 'I1', plannedTopic: 'Test 1', afterLecture: Math.max(1, Math.round(totalHours * 28 / 40)) },
    { rowId: 'assignment-2', label: 'A2', plannedTopic: 'Assignment 2', afterLecture: Math.max(1, Math.round(totalHours * 35 / 40)) },
    { rowId: 'test-2', label: 'I2', plannedTopic: 'Test 2', afterLecture: totalHours },
  ].map(row => ({ ...row, teachingMode: row.rowId === 'introduction' ? 'PPT / Online' : '' }));
}

export function theoryPlanRows(entries, activities) {
  const rows = [];
  const insertActivities = hour => activities.filter(row => Number(row.afterLecture) === hour).forEach(row => rows.push({ ...row, isActivity: true }));
  insertActivities(0);
  entries.forEach((entry, index) => {
    rows.push({ ...entry, rowId: `lecture-${entry.hourNo}`, startsModule: index === 0 || entries[index - 1].moduleLabel !== entry.moduleLabel });
    insertActivities(entry.hourNo);
  });
  return rows;
}
