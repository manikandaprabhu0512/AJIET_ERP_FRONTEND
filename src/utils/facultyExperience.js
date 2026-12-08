export const EXPERIENCE_CATEGORIES = [
  { value: 'teachingExpProf', label: 'Professor' },
  { value: 'teachingExpAssocProf', label: 'Associate Professor' },
  { value: 'teachingExpLecturerAsstProf', label: 'Lecturer / Assistant Professor' },
  { value: 'industryExpYears', label: 'Industry' },
  { value: 'researchExpYears', label: 'Research' },
  { value: 'otherExpYears', label: 'Other' },
];

/**
 * Formats integer years and months as human-readable text (e.g. "4 Years 3 Months").
 */
export const formatYearsMonths = (years = 0, months = 0) => {
  const safeYears = Math.max(0, Math.trunc(Number(years) || 0));
  const safeMonths = Math.max(0, Math.trunc(Number(months) || 0));
  const carryYears = Math.floor(safeMonths / 12);
  const finalYears = safeYears + carryYears;
  const finalMonths = safeMonths % 12;
  const yearLabel = finalYears === 1 ? 'Year' : 'Years';
  const monthLabel = finalMonths === 1 ? 'Month' : 'Months';
  return `${finalYears} ${yearLabel} ${finalMonths} ${monthLabel}`;
};

/**
 * Splits a decimal year count (e.g. 4.25) into exact whole years and remaining months.
 */
export const splitYearsMonths = (decimalYears) => {
  const numeric = Number(decimalYears || 0);
  if (!Number.isFinite(numeric) || numeric <= 0) {
    return { years: 0, months: 0 };
  }
  const totalMonths = Math.round(numeric * 12);
  return {
    years: Math.floor(totalMonths / 12),
    months: totalMonths % 12,
  };
};

/**
 * Converts integer Years and Months (0-11) into fractional years for API storage.
 */
export const combineYearsMonthsToDecimal = (yearsRaw, monthsRaw) => {
  const yrs = Number(yearsRaw || 0);
  const mos = Number(monthsRaw || 0);
  if (!Number.isFinite(yrs) || !Number.isFinite(mos)) return 0;
  return Number((yrs + mos / 12).toFixed(4));
};

/**
 * Sums all six experience categories using exact integer Years and Months when present,
 * carrying every 12 months into 1 year, and returns both totals and formatted text.
 */
export const sumExperienceYearsMonths = (values = {}) => {
  let totalMonths = 0;

  for (const { value } of EXPERIENCE_CATEGORIES) {
    const yrsKey = `${value}Yrs`;
    const mosKey = `${value}Mos`;
    if (Object.hasOwn(values, yrsKey) || Object.hasOwn(values, mosKey)) {
      const yrs = Math.max(0, Math.trunc(Number(values[yrsKey] || 0)) || 0);
      const mos = Math.max(0, Math.trunc(Number(values[mosKey] || 0)) || 0);
      totalMonths += yrs * 12 + mos;
    } else {
      const { years, months } = splitYearsMonths(values[value]);
      totalMonths += years * 12 + months;
    }
  }

  const years = Math.floor(totalMonths / 12);
  const months = totalMonths % 12;
  return {
    years,
    months,
    totalMonths,
    decimalYears: Number((totalMonths / 12).toFixed(4)),
    formatted: formatYearsMonths(years, months),
  };
};

/**
 * Formats a decimal-years duration from the database into "X Years Y Months".
 */
export const formatDecimalYearsAsYearsMonths = (decimalYears) => {
  const { years, months } = splitYearsMonths(decimalYears);
  return formatYearsMonths(years, months);
};

export const totalProfessionalExperience = (values) => Number(EXPERIENCE_CATEGORIES.reduce((total, { value }) => {
  const years = Number(values[value] || 0);
  return total + (Number.isFinite(years) && years >= 0 ? years : 0);
}, 0).toFixed(2));

export const designationExperienceCategory = (designation) => ({
  'Lecturer': 'teachingExpLecturerAsstProf',
  'Assistant Professor': 'teachingExpLecturerAsstProf',
  'Associate Professor': 'teachingExpAssocProf',
  'Professor': 'teachingExpProf',
}[designation] || '');

export const experienceToday = () => new Intl.DateTimeFormat('en-CA', {
  timeZone: 'Asia/Kolkata', year: 'numeric', month: '2-digit', day: '2-digit',
}).format(new Date());

export const validExperienceDate = (value) => {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value || '')) return false;
  const date = new Date(`${value}T00:00:00Z`);
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value && value <= experienceToday();
};
