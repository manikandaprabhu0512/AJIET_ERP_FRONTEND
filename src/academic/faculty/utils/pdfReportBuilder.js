import { jsPDF } from "jspdf";
import { autoTable } from "jspdf-autotable";

export const PDF_COLORS = {
  navy: [4, 45, 87],
  blue: [13, 92, 156],
  softBg: [248, 250, 252],
  accentBg: [239, 246, 255],
  warnBg: [254, 242, 242],
  warnText: [153, 27, 27],
  border: [203, 213, 225],
  textDark: [15, 23, 42],
  textMuted: [71, 85, 105],
  white: [255, 255, 255],
};

export const PDF_PAGE_MARGIN = 14;

/**
 * Normalizes text so standard Type1 PDF fonts (Helvetica) never render garbled glyphs.
 */
export const pdfSafe = (value, fallback = "-") => {
  if (value === null || value === undefined) return fallback;
  const normalized = String(value)
    .replace(/\u20B9/g, "Rs. ")
    .replace(/[\u2013\u2014]/g, "-")
    .replace(/\u2022/g, "|")
    .replace(/\u00B7/g, "|")
    .replace(/\u2265/g, ">=")
    .replace(/\u2264/g, "<=")
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u201C\u201D]/g, '"')
    .replace(/\s+/g, " ")
    .trim();
  return normalized || fallback;
};

export const sanitizeFilePart = (val) =>
  String(val || "")
    .trim()
    .replace(/[^a-zA-Z0-9_-]/g, "_") || "ALL";

export const formatGeneratedTimestamp = () =>
  new Date().toLocaleString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });

export const parseAmountValue = (raw) => {
  const cleaned = String(raw || "").replace(/[^0-9.]/g, "");
  const num = Number(cleaned);
  return Number.isFinite(num) ? num : 0;
};

export const formatRupeesText = (raw) => {
  const val = parseAmountValue(raw);
  if (!val && !String(raw || "").trim()) return "-";
  if (!val) return pdfSafe(raw);
  return `Rs. ${val.toLocaleString("en-IN")}`;
};

/**
 * Ensures enough vertical space remains before drawing a section or callout.
 */
export const ensureSpace = (doc, y, requiredHeight) => {
  const pageHeight = doc.internal.pageSize.getHeight();
  if (y + requiredHeight > pageHeight - 16) {
    doc.addPage();
    return PDF_PAGE_MARGIN + 2;
  }
  return y;
};

/**
 * Creates a landscaped A4 jsPDF document with an institutional header banner
 * and faculty profile metadata card.
 */
export const createReportDoc = ({
  title,
  subtitle,
  facultyProfile = {},
  criteriaPairs = [],
}) => {
  const doc = new jsPDF({
    orientation: "landscape",
    unit: "mm",
    format: "a4",
  });
  const pageWidth = doc.internal.pageSize.getWidth();
  const contentWidth = pageWidth - PDF_PAGE_MARGIN * 2;

  doc.setFillColor(...PDF_COLORS.navy);
  doc.rect(0, 0, pageWidth, 25, "F");
  doc.setFillColor(...PDF_COLORS.blue);
  doc.rect(0, 25, pageWidth, 1.5, "F");

  doc.setTextColor(...PDF_COLORS.white);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(9);
  doc.text(
    "A. J. INSTITUTE OF ENGINEERING AND TECHNOLOGY (AJIET)",
    PDF_PAGE_MARGIN,
    8.5,
  );

  doc.setFontSize(14.5);
  doc.text(pdfSafe(title).toUpperCase(), PDF_PAGE_MARGIN, 16);

  doc.setFont("helvetica", "normal");
  doc.setFontSize(8.5);
  doc.text(pdfSafe(subtitle), PDF_PAGE_MARGIN, 21.5);

  doc.text(
    `Generated: ${formatGeneratedTimestamp()}`,
    pageWidth - PDF_PAGE_MARGIN,
    8.5,
    { align: "right" },
  );

  const cursorY = 31;
  const rows = [
    [
      { label: "Faculty Name", value: facultyProfile.fullName || "Faculty Member" },
      { label: "Faculty ID", value: facultyProfile.facultyId || "-" },
      { label: "Department", value: facultyProfile.department || "-" },
      { label: "Designation", value: facultyProfile.designation || "-" },
    ],
  ];
  if (criteriaPairs.length > 0) {
    rows.push(criteriaPairs.slice(0, 4));
  }

  const boxHeight = rows.length * 10 + 4;
  doc.setFillColor(...PDF_COLORS.softBg);
  doc.setDrawColor(...PDF_COLORS.border);
  doc.roundedRect(PDF_PAGE_MARGIN, cursorY, contentWidth, boxHeight, 2, 2, "FD");

  rows.forEach((row, rowIdx) => {
    const colWidth = contentWidth / row.length;
    const baseY = cursorY + 5.5 + rowIdx * 10;
    row.forEach((item, colIdx) => {
      const x = PDF_PAGE_MARGIN + 4 + colIdx * colWidth;
      doc.setFont("helvetica", "bold");
      doc.setFontSize(7.5);
      doc.setTextColor(...PDF_COLORS.textMuted);
      doc.text(pdfSafe(item.label).toUpperCase(), x, baseY);

      doc.setFont("helvetica", "bold");
      doc.setFontSize(9);
      doc.setTextColor(...PDF_COLORS.textDark);
      const clipped = doc.splitTextToSize(pdfSafe(item.value), colWidth - 6)[0];
      doc.text(clipped || "-", x, baseY + 4.2);
    });
  });

  return { doc, cursorY: cursorY + boxHeight + 5, contentWidth };
};

/**
 * Draws a narrative commentary / analytical summary block so the report conveys
 * meaningful interpretation rather than bare numeric totals.
 */
export const drawNarrativeBlock = (doc, y, heading, paragraphs, tone = "info") => {
  const pageWidth = doc.internal.pageSize.getWidth();
  const contentWidth = pageWidth - PDF_PAGE_MARGIN * 2;
  const textWidth = contentWidth - 10;
  const lineGroups = paragraphs.map((p) =>
    doc.splitTextToSize(pdfSafe(p), textWidth),
  );
  const totalLines = lineGroups.reduce((sum, lines) => sum + lines.length, 0);
  const blockHeight = 10 + totalLines * 4.2 + (lineGroups.length - 1) * 2;

  const startY = ensureSpace(doc, y, blockHeight + 3);
  const fill = tone === "warn" ? PDF_COLORS.warnBg : PDF_COLORS.accentBg;
  const bar = tone === "warn" ? PDF_COLORS.warnText : PDF_COLORS.blue;

  doc.setFillColor(...fill);
  doc.setDrawColor(...PDF_COLORS.border);
  doc.roundedRect(PDF_PAGE_MARGIN, startY, contentWidth, blockHeight, 2, 2, "FD");
  doc.setFillColor(...bar);
  doc.rect(PDF_PAGE_MARGIN, startY, 2.2, blockHeight, "F");

  doc.setFont("helvetica", "bold");
  doc.setFontSize(9);
  doc.setTextColor(...bar);
  doc.text(pdfSafe(heading), PDF_PAGE_MARGIN + 5.5, startY + 5.5);

  doc.setFont("helvetica", "normal");
  doc.setFontSize(8.5);
  doc.setTextColor(...PDF_COLORS.textDark);

  let textY = startY + 10.2;
  lineGroups.forEach((lines) => {
    doc.text(lines, PDF_PAGE_MARGIN + 5.5, textY);
    textY += lines.length * 4.2 + 2;
  });

  return startY + blockHeight + 5;
};

/**
 * Draws a numbered section heading with a descriptive subtitle.
 */
export const drawSectionHeader = (doc, y, title, subtitle) => {
  const startY = ensureSpace(doc, y, 22);
  const pageWidth = doc.internal.pageSize.getWidth();

  doc.setFillColor(...PDF_COLORS.navy);
  doc.rect(PDF_PAGE_MARGIN, startY, 2.5, subtitle ? 9.5 : 6, "F");

  doc.setFont("helvetica", "bold");
  doc.setFontSize(10.5);
  doc.setTextColor(...PDF_COLORS.navy);
  doc.text(pdfSafe(title), PDF_PAGE_MARGIN + 5, startY + 4.3);

  if (subtitle) {
    doc.setFont("helvetica", "normal");
    doc.setFontSize(8);
    doc.setTextColor(...PDF_COLORS.textMuted);
    const subLines = doc.splitTextToSize(
      pdfSafe(subtitle),
      pageWidth - PDF_PAGE_MARGIN * 2 - 6,
    );
    doc.text(subLines[0] || "", PDF_PAGE_MARGIN + 5, startY + 8.6);
    return startY + 12;
  }

  return startY + 8;
};

/**
 * Renders an autoTable with consistent AJIET styling and returns the updated Y cursor.
 */
export const renderStyledTable = (
  doc,
  startY,
  head,
  body,
  columnStyles = {},
  fontSizeOverride,
) => {
  const baseFontSize =
    fontSizeOverride ?? (head.length >= 10 ? 7.2 : 7.8);

  autoTable(doc, {
    startY,
    head: [head.map((col) => pdfSafe(col))],
    body: body.map((row) => row.map((cell) => pdfSafe(cell))),
    margin: { left: PDF_PAGE_MARGIN, right: PDF_PAGE_MARGIN, bottom: 16 },
    theme: "grid",
    styles: {
      font: "helvetica",
      fontSize: baseFontSize,
      cellPadding: { top: 2.2, right: 2.2, bottom: 2.2, left: 2.2 },
      textColor: PDF_COLORS.textDark,
      lineColor: PDF_COLORS.border,
      lineWidth: 0.2,
      overflow: "linebreak",
      valign: "top",
    },
    headStyles: {
      fillColor: PDF_COLORS.navy,
      textColor: PDF_COLORS.white,
      fontStyle: "bold",
      fontSize: Math.min(baseFontSize + 0.2, 8.2),
      valign: "middle",
    },
    alternateRowStyles: {
      fillColor: PDF_COLORS.softBg,
    },
    columnStyles,
    showHead: "everyPage",
    rowPageBreak: "avoid",
  });

  return (doc.lastAutoTable?.finalY || startY) + 6;
};

/**
 * Draws an empty-section notice rather than leaving a confusing blank table.
 */
export const drawEmptySectionNotice = (doc, y, message) => {
  const startY = ensureSpace(doc, y, 10);
  doc.setFont("helvetica", "italic");
  doc.setFontSize(8.2);
  doc.setTextColor(...PDF_COLORS.textMuted);
  doc.text(pdfSafe(message), PDF_PAGE_MARGIN + 5, startY + 3.5);
  return startY + 8;
};

/**
 * Stamps page numbers and footer text across every page and triggers PDF download.
 */
export const finalizeAndSavePdf = (doc, fileName, reportFooterLabel) => {
  const totalPages = doc.getNumberOfPages();
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();

  for (let i = 1; i <= totalPages; i += 1) {
    doc.setPage(i);
    doc.setDrawColor(...PDF_COLORS.border);
    doc.line(
      PDF_PAGE_MARGIN,
      pageHeight - 11,
      pageWidth - PDF_PAGE_MARGIN,
      pageHeight - 11,
    );

    doc.setFont("helvetica", "normal");
    doc.setFontSize(7.5);
    doc.setTextColor(...PDF_COLORS.textMuted);
    doc.text(
      `AJIET ERP Software | ${pdfSafe(reportFooterLabel)}`,
      PDF_PAGE_MARGIN,
      pageHeight - 6.5,
    );
    doc.text(
      `Page ${i} of ${totalPages}`,
      pageWidth - PDF_PAGE_MARGIN,
      pageHeight - 6.5,
      { align: "right" },
    );
  }

  doc.save(fileName);
};
