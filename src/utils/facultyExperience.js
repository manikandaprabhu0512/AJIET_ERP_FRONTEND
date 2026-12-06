export const EXPERIENCE_CATEGORIES = [
  { value: 'teachingExpProf', label: 'Professor' },
  { value: 'teachingExpAssocProf', label: 'Associate Professor' },
  { value: 'teachingExpLecturerAsstProf', label: 'Lecturer / Assistant Professor' },
  { value: 'industryExpYears', label: 'Industry' },
  { value: 'researchExpYears', label: 'Research' },
  { value: 'otherExpYears', label: 'Other' },
];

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
