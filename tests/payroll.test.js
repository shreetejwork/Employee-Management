import test from 'node:test';
import assert from 'node:assert/strict';
import { countWorkingDays, getMonthlyWorkCalendar } from '../utils/payroll.js';

test('working-day calculations exclude Sundays and Indian national holidays', () => {
  assert.equal(countWorkingDays('2026-01-25', '2026-01-27'), 1);
  assert.equal(countWorkingDays('2026-08-15', '2026-08-15'), 0);
  assert.equal(getMonthlyWorkCalendar(0, 2026).workingDays, 26);
});

test('working-day calculations handle invalid and reversed ranges', () => {
  assert.equal(countWorkingDays('2026-01-10', '2026-01-09'), 0);
  assert.equal(countWorkingDays('not-a-date', '2026-01-10'), 0);
});
