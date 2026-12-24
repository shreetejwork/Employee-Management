import assert from 'node:assert/strict';
import test from 'node:test';
import { calculateMonthlyPayroll } from '../utils/monthlyPayroll.js';

const employee = {
  basicPay: 20000,
  da: 1000,
  hra: 2000,
  fixedAllowance: 500,
  otherAllowances: 500,
  medicalAllowance: 500,
  fba: 500,
  conveyance: 1000,
};

test('monthly payroll deducts approved unpaid leave and January professional tax', () => {
  const payroll = calculateMonthlyPayroll(
    employee,
    { workingDays: 26, eligibleWorkingDays: 26, unpaidLeave: 2 },
    0,
  );

  assert.equal(payroll.monthlySalary, 26000);
  assert.equal(payroll.presentDays, 24);
  assert.equal(payroll.leaveDeduction, 2000);
  assert.equal(payroll.professionalTax, 200);
  assert.equal(payroll.finalPay, 23800);
});

test('monthly payroll uses February professional tax and prorates a partial joining month', () => {
  const payroll = calculateMonthlyPayroll(
    { basicPay: 10000 },
    { workingDays: 20, eligibleWorkingDays: 10, unpaidLeave: 0 },
    1,
  );

  assert.equal(payroll.grossEarnings, 5000);
  assert.equal(payroll.professionalTax, 300);
  assert.equal(payroll.finalPay, 4700);
});

test('monthly bonus increases final pay separately from net salary', () => {
  const payroll = calculateMonthlyPayroll(
    employee,
    { workingDays: 26, eligibleWorkingDays: 26, unpaidLeave: 0 },
    0,
    1500,
  );

  assert.equal(payroll.bonus, 1500);
  assert.equal(payroll.grossEarnings, 26000);
  assert.equal(payroll.netSalary, 25800);
  assert.equal(payroll.finalPay, 27300);
});
