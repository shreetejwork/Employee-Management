import assert from 'node:assert/strict';
import test from 'node:test';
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
