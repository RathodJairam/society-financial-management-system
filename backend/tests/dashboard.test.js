import test from 'node:test';
import assert from 'node:assert/strict';
import { validateDashboardFilters } from '../src/validators/dashboard.validator.js';

function runValidator(query) {
  let nextErr = null;
  validateDashboardFilters({ query }, {}, (err) => {
    nextErr = err || null;
  });
  return nextErr;
}

test('validateDashboardFilters accepts valid FY, date range, categoryId, wing, paymentStatus, and type', () => {
  const err = runValidator({
    financialYear: '2026-2027',
    startDate: '2026-04-01',
    endDate: '2026-06-30',
    categoryId: '1',
    wing: 'A',
    paymentStatus: 'PAID',
    type: 'MAINTENANCE_PAYMENT',
  });
  assert.equal(err, null);
});

test('validateDashboardFilters rejects startDate > endDate with 400', () => {
  const err = runValidator({
    startDate: '2026-07-01',
    endDate: '2026-06-01',
  });
  assert.ok(err);
  assert.equal(err.statusCode, 400);
});

test('validateDashboardFilters rejects invalid categoryId, paymentStatus, and type with 400', () => {
  assert.equal(runValidator({ categoryId: '-5' })?.statusCode, 400);
  assert.equal(runValidator({ paymentStatus: 'INVALID_STATUS' })?.statusCode, 400);
  assert.equal(runValidator({ type: 'FAKE_TYPE' })?.statusCode, 400);
  assert.equal(runValidator({ financialYear: '2025-2027' })?.statusCode, 400);
});
