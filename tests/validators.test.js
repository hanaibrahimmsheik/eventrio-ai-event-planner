import test from 'node:test';
import assert from 'node:assert/strict';
import {
  isValidCalendarDate,
  validateEventInput,
  validateSchedule,
  validateBudgetSum,
  reconcileBudgetExact,
  validatePlanOutput,
} from '../api/_lib/validators.js';

test('isValidCalendarDate rejects impossible calendar dates', () => {
  assert.equal(isValidCalendarDate('2026-12-25'), true);
  assert.equal(isValidCalendarDate('2028-02-29'), true);
  assert.equal(isValidCalendarDate('2026-02-29'), false);
  assert.equal(isValidCalendarDate('2026-04-31'), false);
  assert.equal(isValidCalendarDate('2026-13-01'), false);
  assert.equal(isValidCalendarDate('not-a-date'), false);
});

test('validateEventInput enforces future date, valid budget, and positive integer guests', () => {
  const fixedNow = new Date(2026, 11, 9, 10, 0, 0); // 2026-12-09

  const valid = validateEventInput(
    { eventType: 'Birthday Party', date: '2026-12-10', budgetInr: 50000, guests: 40 },
    fixedNow
  );
  assert.equal(valid.valid, true);
  assert.deepEqual(valid.normalized, {
    eventType: 'Birthday Party',
    date: '2026-12-10',
    budgetInr: 50000,
    guests: 40,
  });

  const sameDay = validateEventInput(
    { eventType: 'Birthday Party', date: '2026-12-09', budgetInr: 50000, guests: 40 },
    fixedNow
  );
  assert.equal(sameDay.valid, false);
  assert.match(sameDay.errors[0], /strictly in the future/i);

  const pastDay = validateEventInput(
    { eventType: 'Birthday Party', date: '2026-12-01', budgetInr: 50000, guests: 40 },
    fixedNow
  );
  assert.equal(pastDay.valid, false);

  const badGuests = validateEventInput(
    { eventType: 'Birthday Party', date: '2026-12-20', budgetInr: 50000, guests: 12.5 },
    fixedNow
  );
  assert.equal(badGuests.valid, false);
});

test('validateSchedule allows back-to-back slots and rejects overlapping slots', () => {
  const clean = validateSchedule([
    { startTime: '11:00', endTime: '12:30', title: 'Main Event', owner: 'Host', notes: '' },
    { startTime: '09:00', endTime: '11:00', title: 'Setup', owner: 'Decor', notes: '' },
  ]);
  assert.equal(clean.valid, true);
  assert.equal(clean.sortedSchedule[0].title, 'Setup');

  const overlapping = validateSchedule([
    { startTime: '09:00', endTime: '11:15', title: 'Setup', owner: 'Decor', notes: '' },
    { startTime: '11:00', endTime: '12:30', title: 'Main Event', owner: 'Host', notes: '' },
  ]);
  assert.equal(overlapping.valid, false);
  assert.equal(overlapping.overlaps.length, 1);

  const reversed = validateSchedule([
    { startTime: '14:00', endTime: '13:00', title: 'Broken', owner: 'Host', notes: '' },
  ]);
  assert.equal(reversed.valid, false);
});

test('validateBudgetSum and reconcileBudgetExact guarantee exact INR match', () => {
  const exact = validateBudgetSum(
    [
      { category: 'Venue', amountInr: 60000 },
      { category: 'Food', amountInr: 40000 },
    ],
    100000
  );
  assert.equal(exact.valid, true);

  const off = validateBudgetSum(
    [
      { category: 'Venue', amountInr: 60000 },
      { category: 'Food', amountInr: 39995 },
    ],
    100000
  );
  assert.equal(off.valid, false);
  assert.equal(off.diff, -5);

  const { reconciled, adjusted } = reconcileBudgetExact(
    [
      { category: 'Venue', amountInr: 60000 },
      { category: 'Food', amountInr: 39995 },
    ],
    100000
  );
  assert.equal(adjusted, true);
  assert.equal(validateBudgetSum(reconciled, 100000).valid, true);
});

test('validatePlanOutput checks both schedule and budget together', () => {
  const result = validatePlanOutput(
    {
      schedule: [
        { startTime: '10:00', endTime: '11:00', title: 'Welcome', owner: 'Host', notes: '' },
      ],
      budget: [{ category: 'All', amountInr: 25000, notes: '' }],
    },
    25000
  );
  assert.equal(result.valid, true);
});
