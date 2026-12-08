import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createReportPdf, createReportWorkbook } from './reportExports.js';

const report = {
  title: 'Subject Report', category: 'subjects', generatedAt: '2026-12-07T08:00:00Z',
  department: { dept_code: 'EC', dept_name: 'Electronics & Communication Engineering' }, filters: { semester: '3' },
  tables: [{ name: 'Subjects', columns: [{ key: 'code', label: 'Subject Code' }, { key: 'name', label: 'Subject Name' }, { key: 'credits', label: 'Credits' }],
    rows: Array.from({ length: 120 }, (_, index) => ({ code: `CUSTOM-${index}`, name: index === 0 ? '=1+1' : `Sample Subject ${index}`, credits: 4 })) }],
};

test('Excel exports every row and keeps user text as text, not formulas', async () => {
  const { workbook, XLSX } = await createReportWorkbook(report);
  const reopened = XLSX.read(XLSX.write(workbook, { type: 'buffer', bookType: 'xlsx' }), { type: 'buffer' });
  const sheet = reopened.Sheets.Subjects;
  const rows = XLSX.utils.sheet_to_json(sheet, { header: 1 });
  assert.equal(rows.filter((row) => row[0]?.startsWith?.('CUSTOM-')).length, 120);
  const formulaLikeCell = Object.values(sheet).find((cell) => cell?.v === '=1+1');
  assert.equal(formulaLikeCell.t, 's');
  assert.equal(formulaLikeCell.f, undefined);
});

test('PDF paginates the complete report and produces a valid PDF document', async () => {
  const doc = await createReportPdf(report);
  assert.ok(doc.getNumberOfPages() > 1);
  const text = doc.output();
  assert.ok(text.startsWith('%PDF-'));
  assert.ok(text.includes('CUSTOM-119'));
  assert.ok(text.includes('Page 1 of'));
});
