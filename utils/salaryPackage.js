const roundMoney = (amount) => Math.round((amount + Number.EPSILON) * 100) / 100;

const splitMonthlyGross = (monthlyGross) => {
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

export const getMonthlySalaryBreakdownFromLpa = (annualPackageLpa) => {
  const lpa = Number(annualPackageLpa);
  if (!Number.isFinite(lpa) || lpa <= 0) return null;

  return splitMonthlyGross(roundMoney((lpa * 100000) / 12));
};

export const getMonthlySalaryBreakdownFromAnnualCtc = (
  annualCtc,
  { medicalInsurance = 0, employerPfDeduction = 0, otherPerks = 0 } = {},
) => {
  const ctc = Number(annualCtc);
  const benefits = [medicalInsurance, employerPfDeduction, otherPerks].map(Number);
  if (
    !Number.isFinite(ctc) ||
    ctc <= 0 ||
    ctc > 9999999999.99 ||
    benefits.some((amount) => !Number.isFinite(amount) || amount < 0)
  ) {
    return null;
  }

  const remainingAnnualCtc = roundMoney(
    ctc - benefits.reduce((total, amount) => total + amount, 0),
  );
  if (remainingAnnualCtc <= 0) return null;

  const salary = splitMonthlyGross(roundMoney(remainingAnnualCtc / 12));
  if (!salary) return null;

  return {
    annualCtc: roundMoney(ctc),
    medicalInsurance: roundMoney(benefits[0]),
    employerPfDeduction: roundMoney(benefits[1]),
    otherPerks: roundMoney(benefits[2]),
    remainingAnnualCtc,
    ...salary,
  };
};

export const getMonthlyEmployeePfDeduction = (basicPay, percentage) => {
  if (percentage === null || percentage === undefined || percentage === '') return null;

  const basic = Number(basicPay);
  const rate = Number(percentage);
  if (
    !Number.isFinite(basic) ||
    basic <= 0 ||
    !Number.isFinite(rate) ||
    rate < 0 ||
    rate > 100
  ) {
    return null;
  }

  return roundMoney(Math.max(1800, (basic * rate) / 100));
};
