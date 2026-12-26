import assert from 'node:assert/strict';
import test from 'node:test';
import pool from '../config/db.js';
import { salaryController } from '../controllers/salaryController.js';
import { EmployeeModel } from '../models/employee.js';
import { SalaryModel } from '../models/salary.js';

const invoke = async (handler, req) => {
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
  await handler(req, res);
  return response;
};

test('employee salary slip lookup only requests published slips for its own account', async () => {
  const original = SalaryModel.getByPeriod;
  let args;
  SalaryModel.getByPeriod = async (...values) => {
    args = values;
    return null;
  };

  try {
    const response = await invoke(salaryController.getEmployeeSlip, {
      query: { month: '11', year: '2026' },
      user: { role: 'employee', employee_id: 'employee-1' },
    });

    assert.deepEqual(args, ['employee-1', 11, 2026, { publishedOnly: true }]);
    assert.equal(response.status, 200);
    assert.equal(response.body.data, null);
  } finally {
    SalaryModel.getByPeriod = original;
  }
});

test('employee history is limited to published slips', async () => {
  const original = SalaryModel.getHistory;
  let args;
  SalaryModel.getHistory = async (options) => {
    args = options;
    return [];
  };

  try {
    const response = await invoke(salaryController.getHistory, {
      user: { role: 'employee', employee_id: 'employee-1' },
    });

    assert.deepEqual(args, { employeeDbId: 'employee-1', publishedOnly: true });
    assert.equal(response.status, 200);
    assert.deepEqual(response.body.data, []);
  } finally {
    SalaryModel.getHistory = original;
  }
});

test('employee cannot retrieve a generated but unpublished salary slip', async () => {
  const original = SalaryModel.getByPeriod;
  let args;
  SalaryModel.getByPeriod = async (...values) => {
    args = values;
    return null;
  };

  try {
    const response = await invoke(salaryController.generate, {
      body: { salaryMonth: 1, salaryYear: 2026 },
      user: { role: 'employee', employee_id: 'employee-1' },
    });

    assert.deepEqual(args, ['employee-1', 1, 2026, { publishedOnly: true }]);
    assert.equal(response.status, 404);
  } finally {
    SalaryModel.getByPeriod = original;
  }
});

test('admin publishing targets only the requested employee and month', async () => {
  const original = SalaryModel.publishByPeriod;
  let args;
  SalaryModel.publishByPeriod = async (...values) => {
    args = values;
    return { employee_id: values[0], salaryMonth: values[1], salaryYear: values[2], isPublished: true };
  };

  try {
    const response = await invoke(salaryController.publishMonthlySlip, {
      body: { employee_id: 'employee-1', salaryMonth: 1, salaryYear: 2026 },
      user: { role: 'admin' },
    });

    assert.deepEqual(args, ['employee-1', 1, 2026]);
    assert.equal(response.status, 200);
    assert.equal(response.body.data.isPublished, true);
  } finally {
    SalaryModel.publishByPeriod = original;
  }
});

test('admin bonus update targets the employee period and returns the recalculated slip', async () => {
  const original = SalaryModel.updateMonthlyBonus;
  let args;
  SalaryModel.updateMonthlyBonus = async (...values) => {
    args = values;
    return {
      employee_id: values[0],
      salaryMonth: values[1],
      salaryYear: values[2],
      monthlyBonus: values[3],
      finalPay: 27400,
    };
  };

  try {
    const response = await invoke(salaryController.updateMonthlyBonus, {
      body: { employee_id: 'employee-1', salaryMonth: 1, salaryYear: 2026, bonus: 1500 },
      user: { role: 'admin' },
    });

    assert.deepEqual(args, ['employee-1', 1, 2026, 1500]);
    assert.equal(response.status, 200);
    assert.equal(response.body.data.finalPay, 27400);
  } finally {
    SalaryModel.updateMonthlyBonus = original;
  }
});

test('employee salary trend is scoped to the signed-in employee and published slips', async () => {
  const originalGetEmployee = EmployeeModel.getById;
  const originalGetTrend = SalaryModel.getSalaryTrend;
  const today = new Date();
  const endDate = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`;
  let args;
  EmployeeModel.getById = async (id) => ({ id, joiningDate: '2024-03-15' });
  SalaryModel.getSalaryTrend = async (options) => {
    args = options;
    return [];
  };

  try {
    const response = await invoke(salaryController.getMySalaryTrend, {
      query: { startDate: '2024-03-15', endDate },
      user: { role: 'employee', employee_id: 'employee-1' },
    });

    assert.equal(response.status, 200);
    assert.equal(args.employeeDbId, 'employee-1');
    assert.equal(args.startMonth, 2);
    assert.equal(args.publishedOnly, true);
  } finally {
    EmployeeModel.getById = originalGetEmployee;
    SalaryModel.getSalaryTrend = originalGetTrend;
  }
});

test('admin salary trend is scoped to the selected employee', async () => {
  const originalGetEmployee = EmployeeModel.getById;
  const originalGetTrend = SalaryModel.getSalaryTrend;
  const today = new Date();
  const endDate = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`;
  let args;
  EmployeeModel.getById = async (id) => ({ id, joiningDate: '2025-06-01' });
  SalaryModel.getSalaryTrend = async (options) => {
    args = options;
    return [];
  };

  try {
    const response = await invoke(salaryController.getEmployeeSalaryTrend, {
      params: { employeeId: 'employee-2' },
      query: { startDate: '2025-06-01', endDate },
      user: { role: 'admin' },
    });

    assert.equal(response.status, 200);
    assert.equal(args.employeeDbId, 'employee-2');
    assert.equal(args.publishedOnly, undefined);
  } finally {
    EmployeeModel.getById = originalGetEmployee;
    SalaryModel.getSalaryTrend = originalGetTrend;
  }
});

test('admin company salary trend aggregates the selected date range and department', async () => {
  const original = SalaryModel.getCompanySalaryTrend;
  const today = new Date();
  const startDate = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-01`;
  const endDate = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`;
  let args;
  SalaryModel.getCompanySalaryTrend = async (options) => {
    args = options;
    return [{
      salaryMonth: today.getMonth(),
      salaryYear: today.getFullYear(),
      finalPay: 125000,
      employeeCount: 5,
    }];
  };

  try {
    const response = await invoke(salaryController.getCompanySalaryTrend, {
      query: {
        startDate,
        endDate,
        department: 'Engineering',
      },
      user: { role: 'admin' },
    });

    assert.deepEqual(args, {
      startDate,
      endDate,
      startYear: today.getFullYear(),
      startMonth: today.getMonth(),
      endYear: today.getFullYear(),
      endMonth: today.getMonth(),
      department: 'Engineering',
    });
    assert.equal(response.status, 200);
    assert.equal(response.body.data[0].finalPay, 125000);
    assert.equal(response.body.data[0].employeeCount, 5);
  } finally {
    SalaryModel.getCompanySalaryTrend = original;
  }
});

test('company spend trend includes monthly employee benefits from prior and new joiners', async () => {
  const originalQuery = pool.query;
  let queryCount = 0;
  pool.query = async () => {
    queryCount += 1;
    if (queryCount === 1) {
      return [[{
        salaryMonth: 0,
        salaryYear: 2026,
        finalPay: 26000,
        employeeCount: 1,
      }]];
    }
    return [[
      {
        joiningYear: 2025,
        joiningMonth: 5,
        medicalInsurance: 12000,
        employerPfDeduction: 24000,
        otherPerks: 6000,
        employeeCount: 1,
      },
      {
        joiningYear: 2026,
        joiningMonth: 1,
        medicalInsurance: 6000,
        employerPfDeduction: 12000,
        otherPerks: 3000,
        employeeCount: 1,
      },
    ]];
  };

  try {
    const trend = await SalaryModel.getCompanySalaryTrend({
      startDate: '2026-01-01',
      startYear: 2026,
      startMonth: 0,
      endDate: '2026-02-28',
      endYear: 2026,
      endMonth: 1,
    });

    assert.equal(trend.length, 2);
    assert.equal(trend[0].finalPay, 26000);
    assert.equal(trend[0].medicalInsuranceSpend, 1000);
    assert.equal(trend[0].employerPfDeductionSpend, 2000);
    assert.equal(trend[0].otherPerksSpend, 500);
    assert.equal(trend[1].finalPay, null);
    assert.equal(trend[1].medicalInsuranceSpend, 1500);
    assert.equal(trend[1].benefitEmployeeCount, 2);
  } finally {
    pool.query = originalQuery;
  }
});

test('admin company salary trend rejects invalid or future date ranges', async () => {
  const original = SalaryModel.getCompanySalaryTrend;
  const today = new Date();
  const tomorrow = new Date(today.getFullYear(), today.getMonth(), today.getDate() + 1);
  const tomorrowDate = `${tomorrow.getFullYear()}-${String(tomorrow.getMonth() + 1).padStart(2, '0')}-${String(tomorrow.getDate()).padStart(2, '0')}`;
  const todayDate = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`;
  let called = false;
  SalaryModel.getCompanySalaryTrend = async () => {
    called = true;
    return [];
  };

  try {
    const response = await invoke(salaryController.getCompanySalaryTrend, {
      query: { startDate: tomorrowDate, endDate: todayDate },
      user: { role: 'admin' },
    });

    assert.equal(response.status, 400);
    assert.equal(called, false);
  } finally {
    SalaryModel.getCompanySalaryTrend = original;
  }
});
