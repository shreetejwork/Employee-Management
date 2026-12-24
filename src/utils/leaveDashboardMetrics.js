const formatDateOnly = (value) => {
  if (value instanceof Date) return value.toISOString().slice(0, 10);
  return typeof value === 'string' ? value.slice(0, 10) : '';
};

export const getLeaveDashboardMetrics = (leaves, currentDate = new Date()) => {
  const year = currentDate.getFullYear();
  const month = currentDate.getMonth();
  const monthStart = `${year}-${String(month + 1).padStart(2, '0')}-01`;
  const monthEnd = `${year}-${String(month + 1).padStart(2, '0')}-${String(
    new Date(year, month + 1, 0).getDate()
  ).padStart(2, '0')}`;
  const employeesWithLeaveThisMonth = new Set();

  for (const leave of leaves) {
    if (
      leave.status !== 'Rejected' &&
      formatDateOnly(leave.startDate) <= monthEnd &&
      formatDateOnly(leave.endDate) >= monthStart
    ) {
      const employeeId = leave.employee_id ?? leave.employeeId;
      if (employeeId) employeesWithLeaveThisMonth.add(employeeId);
    }
  }

  return {
    pendingLeaves: leaves.filter((leave) => leave.status === 'Pending').length,
    employeesWithLeaveThisMonth: employeesWithLeaveThisMonth.size,
  };
};
