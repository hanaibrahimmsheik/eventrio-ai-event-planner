/**
 * Deterministic code-level validators for Eventrio inputs and agent outputs.
 * None of these checks rely on an LLM.
 */

const TIME_REGEX = /^([01]\d|2[0-3]):([0-5]\d)$/;
const DATE_REGEX = /^(\d{4})-(\d{2})-(\d{2})$/;

/**
 * Returns today's date in YYYY-MM-DD format in the local timezone.
 * @param {Date} [now]
 * @returns {string}
 */
export function getLocalTodayString(now = new Date()) {
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

/**
 * Checks whether a YYYY-MM-DD string represents a real calendar date.
 * @param {string} dateStr
 * @returns {boolean}
 */
export function isValidCalendarDate(dateStr) {
  if (typeof dateStr !== 'string') return false;
  const match = DATE_REGEX.exec(dateStr.trim());
  if (!match) return false;

  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);

  const dt = new Date(Date.UTC(year, month - 1, day));
  return (
    dt.getUTCFullYear() === year &&
    dt.getUTCMonth() === month - 1 &&
    dt.getUTCDate() === day
  );
}

/**
 * Validates user event input (eventType, date in future, budget in INR, guests).
 * @param {object} input
 * @param {Date} [now]
 * @returns {{ valid: boolean, errors: string[], normalized: object | null }}
 */
export function validateEventInput(input, now = new Date()) {
  const errors = [];
  const raw = input && typeof input === 'object' ? input : {};

  const eventType = typeof raw.eventType === 'string' ? raw.eventType.trim() : '';
  if (eventType.length < 2 || eventType.length > 120) {
    errors.push('Event type must be between 2 and 120 characters.');
  }

  const date = typeof raw.date === 'string' ? raw.date.trim() : '';
  const today = getLocalTodayString(now);
  if (!isValidCalendarDate(date)) {
    errors.push('Event date must be a valid calendar date (YYYY-MM-DD).');
  } else if (date <= today) {
    errors.push(`Event date (${date}) must be strictly in the future (after ${today}).`);
  }

  const budgetNum = Number(raw.budgetInr);
  if (!Number.isFinite(budgetNum) || budgetNum <= 0) {
    errors.push('Budget (INR) must be a positive number.');
  } else if (Math.round(budgetNum) < 1000) {
    errors.push('Budget (INR) must be at least ₹1,000.');
  } else if (Math.round(budgetNum) > 1000000000) {
    errors.push('Budget (INR) must not exceed ₹1,00,00,00,000.');
  }

  const guestsNum = Number(raw.guests);
  if (!Number.isInteger(guestsNum) || guestsNum < 1) {
    errors.push('Number of guests must be a positive whole number.');
  } else if (guestsNum > 100000) {
    errors.push('Number of guests must not exceed 100,000.');
  }

  if (errors.length > 0) {
    return { valid: false, errors, normalized: null };
  }

  return {
    valid: true,
    errors: [],
    normalized: {
      eventType,
      date,
      budgetInr: Math.round(budgetNum),
      guests: guestsNum,
    },
  };
}

/**
 * Parses a 24-hour "HH:MM" string (or "24:00" for end-of-day) into minutes since 00:00.
 * @param {string} timeStr
 * @param {{ allow2400?: boolean }} [opts]
 * @returns {number | null}
 */
export function parseTimeToMinutes(timeStr, { allow2400 = false } = {}) {
  if (typeof timeStr !== 'string') return null;
  const trimmed = timeStr.trim();
  if (allow2400 && trimmed === '24:00') return 24 * 60;
  const match = TIME_REGEX.exec(trimmed);
  if (!match) return null;
  return Number(match[1]) * 60 + Number(match[2]);
}

/**
 * Validates that all schedule slots have valid times, end > start, and no overlaps.
 * @param {Array} schedule
 * @returns {{ valid: boolean, errors: string[], overlaps: Array, sortedSchedule: Array }}
 */
export function validateSchedule(schedule) {
  const errors = [];
  const overlaps = [];

  if (!Array.isArray(schedule) || schedule.length === 0) {
    return {
      valid: false,
      errors: ['Schedule must contain at least one time slot.'],
      overlaps: [],
      sortedSchedule: [],
    };
  }

  const parsed = [];
  for (let i = 0; i < schedule.length; i++) {
    const slot = schedule[i] || {};
    const title = typeof slot.title === 'string' && slot.title.trim() ? slot.title.trim() : `Slot #${i + 1}`;
    const startMin = parseTimeToMinutes(slot.startTime);
    const endMin = parseTimeToMinutes(slot.endTime, { allow2400: true });

    if (startMin === null) {
      errors.push(`"${title}" has invalid startTime "${slot.startTime}". Expected 24h HH:MM.`);
      continue;
    }
    if (endMin === null) {
      errors.push(`"${title}" has invalid endTime "${slot.endTime}". Expected 24h HH:MM.`);
      continue;
    }
    if (endMin <= startMin) {
      errors.push(`"${title}" ends (${slot.endTime}) at or before it starts (${slot.startTime}).`);
      continue;
    }

    parsed.push({
      ...slot,
      title,
      startTime: slot.startTime.trim(),
      endTime: slot.endTime.trim(),
      _startMin: startMin,
      _endMin: endMin,
    });
  }

  parsed.sort((a, b) => a._startMin - b._startMin || a._endMin - b._endMin);

  for (let i = 1; i < parsed.length; i++) {
    const prev = parsed[i - 1];
    const curr = parsed[i];
    if (curr._startMin < prev._endMin) {
      overlaps.push({
        first: `${prev.title} (${prev.startTime}-${prev.endTime})`,
        second: `${curr.title} (${curr.startTime}-${curr.endTime})`,
      });
      errors.push(
        `Time overlap: "${prev.title}" (${prev.startTime}-${prev.endTime}) overlaps with "${curr.title}" (${curr.startTime}-${curr.endTime}).`
      );
    }
  }

  const sortedSchedule = parsed.map(({ _startMin, _endMin, ...rest }) => rest);

  return {
    valid: errors.length === 0,
    errors,
    overlaps,
    sortedSchedule,
  };
}

/**
 * Validates that budget categories are non-negative integers summing exactly to targetTotalInr.
 * @param {Array} budget
 * @param {number} targetTotalInr
 * @returns {{ valid: boolean, sum: number, diff: number, errors: string[] }}
 */
export function validateBudgetSum(budget, targetTotalInr) {
  const errors = [];

  if (!Array.isArray(budget) || budget.length === 0) {
    return {
      valid: false,
      sum: 0,
      diff: -targetTotalInr,
      errors: ['Budget must include at least one category.'],
    };
  }

  let sum = 0;
  for (let i = 0; i < budget.length; i++) {
    const item = budget[i] || {};
    const label = typeof item.category === 'string' && item.category.trim() ? item.category.trim() : `Category #${i + 1}`;
    const amount = Number(item.amountInr);
    if (!Number.isFinite(amount) || amount < 0 || !Number.isInteger(amount)) {
      errors.push(`Budget category "${label}" must have a non-negative integer amountInr (got ${item.amountInr}).`);
    } else {
      sum += amount;
    }
  }

  const diff = sum - targetTotalInr;
  if (diff !== 0) {
    errors.push(
      `Budget categories sum to ₹${sum.toLocaleString('en-IN')}, which does not match total budget ₹${targetTotalInr.toLocaleString('en-IN')} (difference: ${diff > 0 ? '+' : ''}₹${diff.toLocaleString('en-IN')}).`
    );
  }

  return {
    valid: errors.length === 0,
    sum,
    diff,
    errors,
  };
}

/**
 * Deterministically reconciles integer category amounts so they sum exactly to targetTotalInr
 * using largest-remainder proportional scaling when needed.
 * @param {Array} budget
 * @param {number} targetTotalInr
 * @returns {{ reconciled: Array, adjusted: boolean, previousSum: number }}
 */
export function reconcileBudgetExact(budget, targetTotalInr) {
  const clean = (Array.isArray(budget) ? budget : []).map((item, idx) => ({
    category: typeof item?.category === 'string' && item.category.trim() ? item.category.trim() : `Category ${idx + 1}`,
    amountInr: Math.max(0, Math.round(Number(item?.amountInr) || 0)),
    notes: typeof item?.notes === 'string' ? item.notes.trim() : '',
  }));

  if (clean.length === 0) {
    return {
      reconciled: [{ category: 'General Event Allocation', amountInr: targetTotalInr, notes: 'Auto-allocated total budget.' }],
      adjusted: true,
      previousSum: 0,
    };
  }

  const previousSum = clean.reduce((acc, item) => acc + item.amountInr, 0);
  if (previousSum === targetTotalInr && clean.every((c, i) => c.amountInr === budget[i]?.amountInr)) {
    return { reconciled: clean, adjusted: false, previousSum };
  }

  if (previousSum <= 0) {
    const base = Math.floor(targetTotalInr / clean.length);
    let rem = targetTotalInr - base * clean.length;
    const equalized = clean.map((item) => {
      const extra = rem > 0 ? 1 : 0;
      if (rem > 0) rem -= 1;
      return { ...item, amountInr: base + extra };
    });
    return { reconciled: equalized, adjusted: true, previousSum };
  }

  const exactShares = clean.map((item, index) => {
    const exact = (item.amountInr / previousSum) * targetTotalInr;
    const floored = Math.floor(exact);
    return {
      index,
      floored,
      remainder: exact - floored,
    };
  });

  let remaining = targetTotalInr - exactShares.reduce((acc, s) => acc + s.floored, 0);
  const byRemainder = [...exactShares].sort((a, b) => b.remainder - a.remainder);
  for (let i = 0; i < byRemainder.length && remaining > 0; i++) {
    byRemainder[i].floored += 1;
    remaining -= 1;
  }

  const reconciled = clean.map((item, idx) => {
    const share = exactShares.find((s) => s.index === idx);
    return {
      ...item,
      amountInr: share.floored,
    };
  });

  return { reconciled, adjusted: true, previousSum };
}

/**
 * Runs all code-level checks on a Workhorse plan output.
 * @param {object} plan
 * @param {number} targetTotalInr
 * @returns {{ valid: boolean, errors: string[], scheduleCheck: object, budgetCheck: object }}
 */
export function validatePlanOutput(plan, targetTotalInr) {
  const scheduleCheck = validateSchedule(plan?.schedule);
  const budgetCheck = validateBudgetSum(plan?.budget, targetTotalInr);
  const errors = [...scheduleCheck.errors, ...budgetCheck.errors];

  return {
    valid: errors.length === 0,
    errors,
    scheduleCheck,
    budgetCheck,
  };
}
