const cell = (value) => value == null ? '' : typeof value === 'number' ? value : String(value);
const generated = (report) => new Date(report.generatedAt).toLocaleString('en-GB', { timeZone: 'Asia/Kolkata' });
const filterText = (report) => Object.entries(report.filters || {}).filter(([, value]) => value).map(([key, value]) => `${key}: ${value}`).join(' | ') || 'All department records';

export async function createReportWorkbook(report) {
  const XLSX = await import('xlsx');
  const workbook = XLSX.utils.book_new();
  for (const table of report.tables) {
    const data = [
      [report.title], [report.department.dept_name], [`Generated: ${generated(report)} (IST)`], [filterText(report)],
      ...(report.note ? [[report.note]] : []), [], table.columns.map((column) => column.label),
      ...table.rows.map((row) => table.columns.map(({ key }) => cell(row[key]))),
    ];
    const sheet = XLSX.utils.aoa_to_sheet(data);
    sheet['!cols'] = table.columns.map(({ key, label }) => ({ wch: Math.min(42, Math.max(label.length + 2, ...table.rows.slice(0, 100).map((row) => String(row[key] ?? '').length + 2), 12)) }));
    XLSX.utils.book_append_sheet(workbook, sheet, table.name.slice(0, 31));
  }
  return { workbook, XLSX };
}

export async function createReportPdf(report) {
  const [{ jsPDF }, { autoTable }] = await Promise.all([import('jspdf'), import('jspdf-autotable')]);
  const doc = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a3' });
  const width = doc.internal.pageSize.getWidth();
  const height = doc.internal.pageSize.getHeight();
  report.tables.forEach((table, index) => {
    if (index) doc.addPage();
    autoTable(doc, {
      head: [table.columns.map((column) => column.label)],
      body: table.rows.length ? table.rows.map((row) => table.columns.map(({ key }) => cell(row[key]))) : [table.columns.map((_, index) => index ? '' : 'No matching records')],
      startY: 43, margin: { top: 43, left: 12, right: 12, bottom: 16 },
      styles: { fontSize: 7, cellPadding: 2, overflow: 'linebreak', minCellWidth: 15, valign: 'middle' },
      headStyles: { fillColor: [4, 45, 87], textColor: 255 },
      alternateRowStyles: { fillColor: [245, 248, 252] },
      showHead: 'everyPage', rowPageBreak: 'avoid',
      horizontalPageBreak: true, horizontalPageBreakRepeat: [0, 1],
      didDrawPage: () => {
        doc.setTextColor(4, 45, 87);
        doc.setFontSize(14);
        doc.text(`AJIET | ${report.title} - ${table.name}`, 12, 12);
        doc.setFontSize(9);
        doc.text(report.department.dept_name, 12, 18);
        doc.setTextColor(80);
        doc.setFontSize(8);
        doc.text(`Generated: ${generated(report)} (IST) | ${table.rows.length} records`, 12, 24);
        doc.text(doc.splitTextToSize(filterText(report), width - 24).slice(0, 2), 12, 29);
        if (report.note) doc.text(doc.splitTextToSize(report.note, width - 24).slice(0, 1), 12, 38);
      },
    });
  });
  const pages = doc.getNumberOfPages();
  for (let page = 1; page <= pages; page++) {
    doc.setPage(page);
    doc.setFontSize(8);
    doc.setTextColor(100);
    doc.text(`Page ${page} of ${pages}`, width - 12, height - 8, { align: 'right' });
  }
  return doc;
}

export async function downloadReport(report, format) {
  const name = `AJIET_${report.category}_${report.department.dept_code}_${report.generatedAt.slice(0, 10)}`;
  if (format === 'excel') {
    const { workbook, XLSX } = await createReportWorkbook(report);
    XLSX.writeFile(workbook, `${name}.xlsx`);
  } else {
    const doc = await createReportPdf(report);
    doc.save(`${name}.pdf`);
  }
}
