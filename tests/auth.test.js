import assert from 'node:assert/strict';
import bcrypt from 'bcryptjs';
import test from 'node:test';
import { authController } from '../controllers/authController.js';
import { EmployeeModel } from '../models/employee.js';
import { UserModel } from '../models/user.js';

test('inactive employees cannot log in with valid credentials', async () => {
  const originalGetByUsername = UserModel.getByUsername;
  const originalGetEmployee = EmployeeModel.getById;
  UserModel.getByUsername = async () => ({
    id: 'user-1',
    username: 'EMP-SW-202601',
    password: await bcrypt.hash('valid-password', 4),
    role: 'employee',
    employee_id: 'employee-1',
  });
  EmployeeModel.getById = async () => ({ status: 'Inactive' });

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

    await authController.login({
      body: { username: 'EMP-SW-202601', password: 'valid-password' },
    }, res);

    assert.equal(response.status, 403);
    assert.equal(response.body.message, 'This employee account is inactive');
    assert.equal(response.body.token, undefined);
  } finally {
    UserModel.getByUsername = originalGetByUsername;
    EmployeeModel.getById = originalGetEmployee;
  }
});
