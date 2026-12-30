const toUtcDate = (value) => {
  if (value instanceof Date) {
    return new Date(Date.UTC(value.getFullYear(), value.getMonth(), value.getDate()));
  }
  const [year, month, day] = String(value).slice(0, 10).split('-').map(Number);
  return new Date(Date.UTC(year, month - 1, day));
};

export const isWorkingDate = (date, publishedHolidayDates = new Set()) => {
  const dateKey = `${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(2, '0')}-${String(date.getUTCDate()).padStart(2, '0')}`;
  return date.getUTCDay() !== 0 &&
    !publishedHolidayDates.has(dateKey);
};

export const countWorkingDays = (startValue, endValue, publishedHolidayDates = new Set()) => {
  const start = toUtcDate(startValue);
  const end = toUtcDate(endValue);
  if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime()) || start > end) return 0;

  let days = 0;
  for (const date = new Date(start); date <= end; date.setUTCDate(date.getUTCDate() + 1)) {
    if (isWorkingDate(date, publishedHolidayDates)) days += 1;
  }
  return days;
};

export const getMonthlyWorkCalendar = (monthIndex, year, publishedHolidayDates = new Set()) => {
  const totalDays = new Date(year, monthIndex + 1, 0).getDate();
  let workingDays = 0;
  let sundays = 0;
  for (let day = 1; day <= totalDays; day += 1) {
    const date = new Date(Date.UTC(year, monthIndex, day));
    if (date.getUTCDay() === 0) sundays += 1;
    if (isWorkingDate(date, publishedHolidayDates)) workingDays += 1;
  }
  return { totalDays, sundays, workingDays };
};
