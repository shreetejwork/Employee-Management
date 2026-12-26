import assert from 'node:assert/strict';
import test from 'node:test';
import {
  formatEmployeeId,
  getEmployeeIdSequence,
  getJoiningYear,
} from '../utils/employeeId.js';

test('employee IDs use department code, joining year, and padded department-year sequence', () => {
  assert.equal(formatEmployeeId('Human Resources', '2026-03-14', 1), 'EMP-HR-202601');
  assert.equal(formatEmployeeId('Engineering', '2026-03-14', 12), 'EMP-ENG-202612');
  assert.equal(formatEmployeeId('Customer Support', '2025-09-01', 123), 'EMP-CS-2025123');
});

test('new departments use distinct employee ID codes', () => {
  const departments = [
    ['Mechanical Design', 'MD'],
    ['Mechanical Engineering', 'ME'],
    ['Electrical', 'ELEC'],
    ['Electronics', 'ELX'],
    ['Software', 'SW'],
    ['HR', 'HR'],
    ['Accounts', 'ACC'],
    ['Sales & Marketing', 'SM'],
    ['Other', 'OTH'],
  ];

  const ids = departments.map(([department, code]) => (
    formatEmployeeId(department, '2026-03-14', 1).startsWith(`EMP-${code}-`)
  ));
  assert.ok(ids.every(Boolean));
  assert.equal(new Set(departments.map(([department]) => (
    formatEmployeeId(department, '2026-03-14', 1)
  ))).size, departments.length);
});

test('employee ID sequences only match the same department and joining year', () => {
  assert.equal(getEmployeeIdSequence('EMP-HR-202601', 'Human Resources', '2026-03-14'), 1);
  assert.equal(getEmployeeIdSequence('EMP-ENG-202601', 'Human Resources', '2026-03-14'), 0);
  assert.equal(getEmployeeIdSequence('EMP-HR-202501', 'Human Resources', '2026-03-14'), 0);
});

test('joining year requires a valid calendar date', () => {
  assert.equal(getJoiningYear('2026-02-28'), '2026');
  assert.throws(() => getJoiningYear('2026-02-30'), /valid joining date/);
});
