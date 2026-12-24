const roundMoney = (amount) => Math.round((amount + Number.EPSILON) * 100) / 100;

export const getMonthlySalaryBreakdownFromLpa = (annualPackageLpa) => {
  const lpa = Number(annualPackageLpa);
  if (!Number.isFinite(lpa) || lpa <= 0) return null;

  const monthlyGross = roundMoney((lpa * 100000) / 12);
  if (!Number.isFinite(monthlyGross) || monthlyGross > 9999999999.99) return null;

  const basicPay = roundMoney(monthlyGross * 0.5);
  const hra = roundMoney(monthlyGross * 0.2);
  const conveyance = roundMoney(monthlyGross * 0.05);
  const medicalAllowance = roundMoney(monthlyGross * 0.05);
  const fixedAllowance = roundMoney(
    monthlyGross - basicPay - hra - conveyance - medicalAllowance,
  );

  return {
    basicPay,
    da: 0,
    hra,
    fixedAllowance,
    medicalAllowance,
    conveyance,
    fba: 0,
    otherAllowances: 0,
  };
};
