export const CLASS_SCHEDULE = [
  { classNo: 1, time: '9:00am - 9:55am', start: 540 },
  { classNo: 2, time: '9:55am - 10:50am', start: 595 },
  { classNo: 3, time: '11:10am - 12:05pm', start: 670 },
  { classNo: 4, time: '12:05pm - 1:00pm', start: 725 },
  { classNo: 5, time: '2:00pm - 2:55pm', start: 840 },
  { classNo: 6, time: '3:05pm - 4:00pm', start: 905 },
  { classNo: 7, time: '4:00pm - 4:55pm', start: 960 },
];

export function attendanceClock(now = new Date()) {
  const parts = Object.fromEntries(new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Asia/Kolkata', year: 'numeric', month: '2-digit', day: '2-digit',
    hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
  }).formatToParts(now).map(({ type, value }) => [type, value]));
  return { date: `${parts.year}-${parts.month}-${parts.day}`, minutes: Number(parts.hour) * 60 + Number(parts.minute) };
}

export function availableAttendancePeriods(date, now = new Date()) {
  const clock = attendanceClock(now);
  if (!date || date > clock.date) return [];
  return date < clock.date ? CLASS_SCHEDULE : CLASS_SCHEDULE.filter((period) => period.start <= clock.minutes);
}
