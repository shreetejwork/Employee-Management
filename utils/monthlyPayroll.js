const amount = (value) => Number(value) || 0;

export const calculateMonthlyPayroll = (employee, attendance, monthIndex, bonus = 0) => {
  const workingDays = Math.max(0, amount(attendance.workingDays));
  const eligibleWorkingDays = Math.min(
    workingDays,
    Math.max(0, amount(attendance.eligibleWorkingDays ?? workingDays)),
  );
  const unpaidLeave = Math.min(
    eligibleWorkingDays,
    Math.max(0, amount(attendance.unpaidLeave)),
  );
  const presentDays = Math.max(0, eligibleWorkingDays - unpaidLeave);
  const ratio = workingDays > 0 ? presentDays / workingDays : 0;

  const basicPay = amount(employee.basicPay);
  const da = amount(employee.da);
  const hra = amount(employee.hra);
  const fixedAllowance = amount(employee.fixedAllowance) + amount(employee.otherAllowances);
  const medicalAllowance = amount(employee.medicalAllowance);
  const fba = amount(employee.fba);
  const conveyance = amount(employee.conveyance);
  const monthlySalary =
    basicPay + da + hra + fixedAllowance + medicalAllowance + fba + conveyance;
  const grossEarnings = Math.round(monthlySalary * ratio);
  const leaveDeduction = workingDays > 0
    ? Math.round((monthlySalary * unpaidLeave) / workingDays)
    : 0;
  const professionalTax = Number(monthIndex) === 1 ? 300 : 200;
  const totalDeductions = professionalTax;
  const netSalary = grossEarnings - totalDeductions;
  const monthlyBonus = Math.max(0, amount(bonus));

  return {
    monthlySalary,
    workingDays,
    eligibleWorkingDays,
    presentDays,
    unpaidLeave,
    leaveDeduction,
    bonus: monthlyBonus,
    basicPlusDA: Math.round((basicPay + da) * ratio),
    adjustedHra: Math.round(hra * ratio),
    fixedAllowance: Math.round(fixedAllowance * ratio),
    medicalAllowance: Math.round(medicalAllowance * ratio),
    fba: Math.round(fba * ratio),
    miscEarnings: 0,
    conveyance: Math.round(conveyance * ratio),
    grossEarnings,
    professionalTax,
    totalDeductions,
    netSalary,
    finalPay: netSalary + monthlyBonus,
  };
};
