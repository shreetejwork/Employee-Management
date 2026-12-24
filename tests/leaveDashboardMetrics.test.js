import test from 'node:test';
import assert from 'node:assert/strict';
import { getLeaveDashboardMetrics } from '../src/utils/leaveDashboardMetrics.js';

test('leave dashboard counts pending requests and distinct employees with leave this month', () => {
  const leaves = [
    { employee_id: 'emp-1', status: 'Pending', startDate: '2026-11-30', endDate: '2026-12-02' },
    { employee_id: 'emp-1', status: 'Approved', startDate: '2026-12-10', endDate: '2026-12-11' },
    { employee_id: 'emp-2', status: 'Approved', startDate: '2026-12-31', endDate: '2027-01-02' },
    { employee_id: 'emp-3', status: 'Rejected', startDate: '2026-12-05', endDate: '2026-12-06' },
    { employee_id: 'emp-4', status: 'Approved', startDate: '2027-01-01', endDate: '2027-01-02' },
  ];

  assert.deepEqual(
    getLeaveDashboardMetrics(leaves, new Date(2026, 11, 15)),
    { pendingLeaves: 1, employeesWithLeaveThisMonth: 2 }
  );
});
