export const getCurrentMonthValue = (date = new Date()) =>
  `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;

const toDateOnly = (value) => {
  if (value instanceof Date) return value.toISOString().slice(0, 10);
  return typeof value === 'string' ? value.slice(0, 10) : '';
};

export const leaveOverlapsMonth = (leave, monthValue) => {
  if (!/^\d{4}-\d{2}$/.test(monthValue || '')) return false;

  const [year, month] = monthValue.split('-').map(Number);
  const monthStart = `${monthValue}-01`;
  const monthEnd = `${year}-${String(month).padStart(2, '0')}-${String(
    new Date(year, month, 0).getDate()
  ).padStart(2, '0')}`;
  const startDate = toDateOnly(leave.startDate);
  const endDate = toDateOnly(leave.endDate);

  return Boolean(startDate && endDate && startDate <= monthEnd && endDate >= monthStart);
};

export const salarySlipMatchesMonth = (slip, monthValue) => {
  if (!/^\d{4}-\d{2}$/.test(monthValue || '')) return false;

  const [year, month] = monthValue.split('-').map(Number);
  return Number(slip.salaryYear) === year && Number(slip.salaryMonth) === month - 1;
};
