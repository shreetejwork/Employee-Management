import test from 'node:test';
import assert from 'node:assert/strict';
import {
  getCurrentMonthValue,
  leaveOverlapsMonth,
  salarySlipMatchesMonth,
} from '../src/utils/monthFilter.js';

test('current month value is formatted for a month input', () => {
  assert.equal(getCurrentMonthValue(new Date(2026, 11, 23)), '2026-12');
});

test('leave month filter includes overlapping date ranges and excludes other months', () => {
  assert.equal(
    leaveOverlapsMonth({ startDate: '2026-11-30', endDate: '2026-12-02' }, '2026-12'),
    true
  );
  assert.equal(
    leaveOverlapsMonth({ startDate: '2027-01-01', endDate: '2027-01-03' }, '2026-12'),
    false
  );
});

test('salary slip month filter uses the stored zero-based month and year', () => {
  assert.equal(salarySlipMatchesMonth({ salaryMonth: 11, salaryYear: 2026 }, '2026-12'), true);
  assert.equal(salarySlipMatchesMonth({ salaryMonth: 0, salaryYear: 2026 }, '2026-12'), false);
});
