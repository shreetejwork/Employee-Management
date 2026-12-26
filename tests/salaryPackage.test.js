import assert from 'node:assert/strict';
import test from 'node:test';
import { employeeController } from '../controllers/employeeController.js';
import { EmployeeModel } from '../models/employee.js';
import {
  getMonthlyEmployeePfDeduction,
  getMonthlySalaryBreakdownFromAnnualCtc,
  getMonthlySalaryBreakdownFromLpa,
} from '../utils/salaryPackage.js';

test('6 LPA is split into the requested monthly salary components', () => {
  const salary = getMonthlySalaryBreakdownFromLpa(6);

  assert.deepEqual(salary, {
    basicPay: 25000,
    da: 0,
    hra: 10000,
    fixedAllowance: 10000,
    medicalAllowance: 2500,
    conveyance: 2500,
    fba: 0,
    otherAllowances: 0,
  });
});

test('rounded component amounts total the monthly package and invalid LPA is rejected', () => {
  const salary = getMonthlySalaryBreakdownFromLpa(6.37);
  const total = Math.round((
    salary.basicPay + salary.hra + salary.fixedAllowance +
    salary.conveyance + salary.medicalAllowance
  ) * 100) / 100;

  assert.equal(total, Math.round((6.37 * 100000 / 12) * 100) / 100);
  assert.equal(getMonthlySalaryBreakdownFromLpa(0), null);
  assert.equal(getMonthlySalaryBreakdownFromLpa('invalid'), null);
});

test('annual CTC benefits are subtracted before monthly salary is split', () => {
  const salary = getMonthlySalaryBreakdownFromAnnualCtc(600000, {
    medicalInsurance: 12000,
    employerPfDeduction: 18000,
    otherPerks: 6000,
  });

  assert.equal(salary.remainingAnnualCtc, 564000);
  assert.equal(salary.basicPay, 23500);
  assert.equal(salary.hra, 9400);
  assert.equal(salary.fixedAllowance, 9400);
  assert.equal(salary.conveyance, 2350);
  assert.equal(salary.medicalAllowance, 2350);
  assert.equal(getMonthlySalaryBreakdownFromAnnualCtc(36000, {
    medicalInsurance: 12000,
    employerPfDeduction: 18000,
    otherPerks: 6000,
  }), null);
});

test('employee PF uses the percentage of basic pay with a monthly minimum of 1800', () => {
  assert.equal(getMonthlyEmployeePfDeduction(10000, 12), 1800);
  assert.equal(getMonthlyEmployeePfDeduction(25000, 12), 3000);
  assert.equal(getMonthlyEmployeePfDeduction(25000, null), null);
});

test('employee creation recalculates salary fields from the submitted LPA package', async () => {
  const originalCreate = EmployeeModel.create;
  let savedEmployee;
  EmployeeModel.create = async (employee) => {
    savedEmployee = employee;
    return employee;
  };

  try {
    const response = {};
    const res = {
      status(code) {
        response.status = code;
        return this;
      },
      json(body) {
        response.body = body;
        return this;
      },
    };
    await employeeController.create({
      body: {
        fullName: 'Test Employee',
        mobile: '9876543210',
        department: 'HR',
        designation: 'Manager',
        grade: 'G1',
        joiningDate: '2026-01-01',
        employmentType: 'Full-time',
        status: 'Active',
        annualPackageLpa: 6,
        basicPay: 1,
        hra: 1,
        fixedAllowance: 1,
      },
    }, res);

    assert.equal(response.status, 201);
    assert.equal(savedEmployee.basicPay, 25000);
    assert.equal(savedEmployee.hra, 10000);
    assert.equal(savedEmployee.fixedAllowance, 10000);
    assert.equal(savedEmployee.conveyance, 2500);
    assert.equal(savedEmployee.medicalAllowance, 2500);
    assert.equal(Object.hasOwn(savedEmployee, 'annualPackageLpa'), false);
  } finally {
    EmployeeModel.create = originalCreate;
  }
});

test('employee creation stores CTC benefits and the server-calculated salary breakup', async () => {
  const originalCreate = EmployeeModel.create;
  let savedEmployee;
  EmployeeModel.create = async (employee) => {
    savedEmployee = employee;
    return employee;
  };

  try {
    const response = {};
    const res = {
      status(code) {
        response.status = code;
        return this;
      },
      json(body) {
        response.body = body;
        return this;
      },
    };
    await employeeController.create({
      body: {
        fullName: 'CTC Test Employee',
        mobile: '9876543210',
        department: 'Software',
        designation: 'Software Engineer',
        grade: 'G1',
        joiningDate: '2026-01-01',
        employmentType: 'Permanent',
        status: 'Active',
        annualCtc: 600000,
        medicalInsurance: 12000,
        employerPfDeduction: 18000,
        otherPerks: 6000,
        employeePfPercentage: 12,
      },
    }, res);

    assert.equal(response.status, 201);
    assert.equal(savedEmployee.annualCtc, 600000);
    assert.equal(savedEmployee.medicalInsurance, 12000);
    assert.equal(savedEmployee.employerPfDeduction, 18000);
    assert.equal(savedEmployee.otherPerks, 6000);
    assert.equal(savedEmployee.employeePfPercentage, 12);
    assert.equal(savedEmployee.basicPay, 23500);
    assert.equal(savedEmployee.hra, 9400);
  } finally {
    EmployeeModel.create = originalCreate;
  }
});
