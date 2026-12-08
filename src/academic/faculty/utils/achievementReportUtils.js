import {
  createReportDoc,
  drawNarrativeBlock,
  drawSectionHeader,
  finalizeAndSavePdf,
  parseAmountValue,
  pdfSafe,
  renderStyledTable,
  sanitizeFilePart,
} from "./pdfReportBuilder";

/**
 * Normalize a date string or ISO timestamp to YYYY-MM-DD when valid.
 */
export const normalizeDateIso = (raw) => {
  if (!raw) return "";
  const str = String(raw).trim();
  const isoMatch = /^(\d{4}-\d{2}-\d{2})/.exec(str);
  if (isoMatch) return isoMatch[1];

  const parsed = new Date(str);
  if (Number.isNaN(parsed.getTime())) return "";
  const year = parsed.getFullYear();
  const month = String(parsed.getMonth() + 1).padStart(2, "0");
  const day = String(parsed.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
};

/**
 * Check whether an achievement item falls inside [fromDate, toDate].
 * extractRange returns { start, end, fallbackYear }.
 */
export const matchesDateRange = (item, extractRange, fromDate, toDate) => {
  if (!fromDate && !toDate) return true;
  if (fromDate && toDate && fromDate > toDate) return false;

  const { start = "", end = "", fallbackYear = "" } = extractRange(item) || {};
  const startIso = normalizeDateIso(start);
  const endIso = normalizeDateIso(end) || startIso;

  if (startIso) {
    const effectiveEnd = endIso >= startIso ? endIso : startIso;
    if (fromDate && effectiveEnd < fromDate) return false;
    if (toDate && startIso > toDate) return false;
    return true;
  }

  const yearMatch = /^(\d{4})/.exec(String(fallbackYear || "").trim());
  if (yearMatch) {
    const itemYear = Number(yearMatch[1]);
    const fromYr = fromDate ? Number(fromDate.slice(0, 4)) : null;
    const toYr = toDate ? Number(toDate.slice(0, 4)) : null;
    if (fromYr && itemYear < fromYr) return false;
    if (toYr && itemYear > toYr) return false;
    return true;
  }

  return false;
};

export const achievementDateExtractors = {
  publication: (pub) => ({
    start: pub?.createdAt || "",
    fallbackYear: pub?.year || pub?.academicYear || "",
  }),
  patent: (pat) => ({
    start: pat?.filedDate || pat?.publishedDate || pat?.grantedDate || pat?.createdAt || "",
    end: pat?.grantedDate || pat?.publishedDate || pat?.filedDate || pat?.createdAt || "",
    fallbackYear: pat?.academicYear || "",
  }),
  funding: (fund) => ({
    start: fund?.submissionDate || fund?.createdAt || "",
    fallbackYear: fund?.academicYear || "",
  }),
  research: (resItem) => ({
    start: resItem?.researchDate || resItem?.createdAt || "",
    fallbackYear: resItem?.year || resItem?.academicYear || "",
  }),
  awards: (awd) => ({
    start: awd?.awardDate || awd?.createdAt || "",
    fallbackYear: awd?.academicYear || "",
  }),
  workshops: (ws) => ({
    start: ws?.fromDate || ws?.createdAt || "",
    end: ws?.toDate || ws?.fromDate || ws?.createdAt || "",
    fallbackYear: ws?.academicYear || "",
  }),
  fdp: (fdp) => ({
    start: fdp?.fromDate || fdp?.createdAt || "",
    end: fdp?.toDate || fdp?.fromDate || fdp?.createdAt || "",
    fallbackYear: fdp?.academicYear || "",
  }),
  universityResponsibility: (ur) => ({
    start: ur?.fromDate || ur?.createdAt || "",
    end: ur?.toDate || ur?.fromDate || ur?.createdAt || "",
    fallbackYear: ur?.academicYear || "",
  }),
};

const formatDateScopeLabel = (fromDate, toDate) => {
  if (fromDate && toDate) return `${fromDate} to ${toDate}`;
  if (fromDate) return `From ${fromDate}`;
  if (toDate) return `Up to ${toDate}`;
  return "All Dates";
};

/**
 * Generates section-specific analytical insights so Achievements PDF reports
 * convey meaningful portfolio context rather than bare fields alone.
 */
const buildSectionNarrative = (sectionLabel, rows, scopeSummary) => {
  const key = String(sectionLabel || "").toLowerCase();
  const years = [
    ...new Set(rows.map((r) => r.academicYear).filter(Boolean)),
  ].sort();
  const yearNote =
    years.length > 0 ? `Academic years represented: ${years.join(", ")}.` : "";

  if (key.includes("publication")) {
    const intlCount = rows.filter(
      (r) => String(r.nationalOrInternational || "").toLowerCase() === "international",
    ).length;
    const journalCount = rows.filter((r) =>
      String(r.publicationType || "").toLowerCase().includes("journal"),
    ).length;
    const withDoi = rows.filter((r) => r.doiLink).length;
    const withDoc = rows.filter((r) => r.documentName).length;
    const indexingList = [...new Set(rows.map((r) => r.indexing).filter(Boolean))];
    return [
      `This publication dossier captures ${rows.length} research paper(s) under ${scopeSummary}. ${intlCount} publication(s) are International and ${journalCount} appeared in Journals.`,
      `${withDoi} record(s) carry verified DOI links, ${withDoc} include uploaded publication documents${indexingList.length ? `, and indexing tiers include ${indexingList.join(", ")}` : ""}. ${yearNote}`,
    ];
  }

  if (key.includes("patent")) {
    const granted = rows.filter((r) =>
      String(r.status || "").toLowerCase().includes("grant"),
    ).length;
    const published = rows.filter((r) =>
      String(r.status || "").toLowerCase().includes("publish"),
    ).length;
    const certs = rows.filter((r) => r.certificateName).length;
    return [
      `This intellectual property register documents ${rows.length} patent record(s) under ${scopeSummary}, including ${granted} Granted and ${published} Published application(s).`,
      `${certs} entry/entries include supporting patent certificates on file. ${yearNote}`,
    ];
  }

  if (key.includes("funding")) {
    const totalGrant = rows.reduce(
      (sum, r) => sum + parseAmountValue(r.fundAmount),
      0,
    );
    const sanctioned = rows.filter((r) =>
      String(r.status || "").toLowerCase().includes("sanction"),
    ).length;
    const agencies = [...new Set(rows.map((r) => r.agency).filter(Boolean))];
    return [
      `This sponsored research report details ${rows.length} grant proposal(s) under ${scopeSummary}, with ${sanctioned} sanctioned and cumulative funding value of Rs. ${totalGrant.toLocaleString("en-IN")}.`,
      `${agencies.length ? `Funding agencies engaged: ${agencies.join(", ")}.` : ""} ${yearNote}`,
    ];
  }

  if (key.includes("research")) {
    const milestones = [...new Set(rows.map((r) => r.status).filter(Boolean))];
    const docs = rows.filter((r) => r.documentName).length;
    return [
      `This research guidance log covers ${rows.length} scholar/milestone record(s) under ${scopeSummary}.`,
      `${milestones.length ? `Recorded milestones: ${milestones.join(", ")}. ` : ""}${docs} entry/entries have supporting milestone documents attached. ${yearNote}`,
    ];
  }

  if (key.includes("award")) {
    const agencies = [
      ...new Set(
        rows.map((r) => r.awardAgency || r.conferringBody).filter(Boolean),
      ),
    ];
    const certs = rows.filter((r) => r.certificateName).length;
    return [
      `This honors dossier lists ${rows.length} institutional and external award recognition(s) under ${scopeSummary}.`,
      `${agencies.length ? `Conferring bodies: ${agencies.join(", ")}. ` : ""}${certs} entry/entries include uploaded award certificates. ${yearNote}`,
    ];
  }

  if (key.includes("workshop") || key.includes("fdp")) {
    const totalDays = rows.reduce(
      (sum, r) => sum + (Number(r.totalDays) || 0),
      0,
    );
    const organizers = [
      ...new Set(
        rows.map((r) => r.conductedBy || r.organizingInstitute).filter(Boolean),
      ),
    ];
    return [
      `This faculty upskilling record presents ${rows.length} ${sectionLabel} entry/entries totaling ${totalDays} instructional day(s) under ${scopeSummary}.`,
      `${organizers.length ? `Conducting/organizing institutions: ${organizers.join(", ")}.` : ""} ${yearNote}`,
    ];
  }

  if (key.includes("responsibility")) {
    const roles = [
      ...new Set(rows.map((r) => r.responsibility).filter(Boolean)),
    ];
    const letters = rows.filter((r) => r.documentName).length;
    return [
      `This statutory service report records ${rows.length} university responsibility appointment(s) under ${scopeSummary}.`,
      `${roles.length ? `Roles represented: ${roles.join(", ")}. ` : ""}${letters} entry/entries include appointment letters. ${yearNote}`,
    ];
  }

  return [
    `This detailed PDF report presents ${rows.length} verified ${sectionLabel} record(s) matching ${scopeSummary}. ${yearNote}`,
  ];
};

/**
 * Export filtered achievement records to a detailed institutional PDF report.
 */
export function exportAchievementSectionReport({
  sectionLabel,
  sheetName,
  fileNamePrefix,
  facultyId,
  facultyProfile = {},
  yearFilter,
  fromDate,
  toDate,
  rows,
  mapRow,
  showToast,
}) {
  if (fromDate && toDate && toDate < fromDate) {
    showToast?.("To Date must be on or after From Date.");
    return;
  }
  if (!rows || rows.length === 0) {
    showToast?.(
      `No ${sectionLabel} records found for the selected filters to download.`,
    );
    return;
  }

  const yearScope = yearFilter && yearFilter !== "All" ? yearFilter : "All Academic Years";
  const dateScope = formatDateScopeLabel(fromDate, toDate);
  const scopeSummary = `${yearScope} (${dateScope})`;

  const resolvedProfile = {
    fullName: facultyProfile.fullName || "Faculty Member",
    facultyId: facultyProfile.facultyId || facultyId || "-",
    department: facultyProfile.department || "-",
    designation: facultyProfile.designation || "-",
  };

  const { doc, cursorY: initY } = createReportDoc({
    title: `Faculty ${sheetName || sectionLabel} Detailed Report`,
    subtitle: `Official Institutional Achievement Register & Analytical Summary (${scopeSummary})`,
    facultyProfile: resolvedProfile,
    criteriaPairs: [
      { label: "Achievement Category", value: sheetName || sectionLabel },
      { label: "Academic Year Filter", value: yearScope },
      { label: "Date Range", value: dateScope },
      { label: "Filtered Record Count", value: `${rows.length} Record(s)` },
    ],
  });

  let y = drawNarrativeBlock(
    doc,
    initY,
    `${sheetName || sectionLabel} Portfolio Overview & Analysis`,
    buildSectionNarrative(sectionLabel, rows, scopeSummary),
  );

  const mappedRecords = rows.map((row) => mapRow(row));
  const fieldHeaders = Object.keys(mappedRecords[0] || {});
  const tableHead = ["Sl.", ...fieldHeaders];
  const tableBody = mappedRecords.map((record, index) => [
    index + 1,
    ...fieldHeaders.map((header) => pdfSafe(record[header], "-")),
  ]);

  y = drawSectionHeader(
    doc,
    y,
    `Detailed ${sheetName || sectionLabel} Records (${rows.length})`,
    `Complete record-by-record breakdown exported for ${resolvedProfile.fullName} (${resolvedProfile.facultyId}).`,
  );

  renderStyledTable(
    doc,
    y,
    tableHead,
    tableBody,
    { 0: { cellWidth: 9, halign: "center" } },
    tableHead.length >= 12 ? 6.8 : tableHead.length >= 9 ? 7.3 : 7.8,
  );

  const safeFaculty = sanitizeFilePart(resolvedProfile.facultyId || "FACULTY");
  const dateTag =
    fromDate && toDate
      ? `${fromDate}_to_${toDate}`
      : fromDate
        ? `from_${fromDate}`
        : toDate
          ? `upto_${toDate}`
          : yearFilter && yearFilter !== "All"
            ? yearFilter
            : "All";

  const fileName = `${safeFaculty}_${fileNamePrefix}_${dateTag}.pdf`;
  finalizeAndSavePdf(
    doc,
    fileName,
    `${sheetName || sectionLabel} Report (${scopeSummary})`,
  );
  showToast?.(
    `Downloaded ${rows.length} ${sectionLabel} ${rows.length === 1 ? "record" : "records"} as detailed PDF.`,
  );
}
