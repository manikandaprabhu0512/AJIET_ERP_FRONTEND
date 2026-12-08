export const getDefaultAcademicYear = () => String(new Date().getFullYear());

export const parseYearNumber = (value, fallbackYear = new Date().getFullYear()) => {
  if (!value || value === "All") return fallbackYear;
  const match = /^(\d{4})/.exec(String(value).trim());
  if (!match) return fallbackYear;
  const parsed = Number(match[1]);
  return Number.isFinite(parsed) && parsed >= 1900 && parsed <= 2999
    ? parsed
    : fallbackYear;
};

export const matchesAcademicYearFilter = (recordYear, filterYear) => {
  if (!filterYear || filterYear === "All") return true;
  const normalizedRecord = String(recordYear || "").trim();
  const normalizedFilter = String(filterYear).trim();
  if (!normalizedRecord) return false;
  return (
    normalizedRecord === normalizedFilter ||
    normalizedRecord.startsWith(`${normalizedFilter}-`)
  );
};
