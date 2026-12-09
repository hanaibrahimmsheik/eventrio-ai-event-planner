export function formatInr(amount) {
  const num = Number(amount) || 0;
  return `₹${num.toLocaleString('en-IN')}`;
}

export function getTomorrowDateString() {
  const dt = new Date();
  dt.setDate(dt.getDate() + 1);
  const year = dt.getFullYear();
  const month = String(dt.getMonth() + 1).padStart(2, '0');
  const day = String(dt.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function getDefaultFutureDateString() {
  const dt = new Date();
  dt.setDate(dt.getDate() + 14);
  const year = dt.getFullYear();
  const month = String(dt.getMonth() + 1).padStart(2, '0');
  const day = String(dt.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function formatDisplayDate(dateStr) {
  if (!dateStr) return '';
  const parts = dateStr.split('-').map(Number);
  if (parts.length !== 3) return dateStr;
  const dt = new Date(parts[0], parts[1] - 1, parts[2]);
  return dt.toLocaleDateString('en-IN', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

export function formatPlanForCopy(result, checkedIds = new Set()) {
  if (!result) return '';
  const { event, mastermind, plan, issues } = result;

  const lines = [
    `EVENTRIO PLAN — ${event.eventType}`,
    `Date: ${event.date} | Guests: ${event.guests} | Budget: ${formatInr(event.budgetInr)}`,
    '',
    `STRATEGY (Mastermind)`,
    mastermind.strategySummary,
    '',
    `SCHEDULE (${plan.schedule.length} non-overlapping slots)`,
    ...plan.schedule.map(
      (s) => `- ${s.startTime}–${s.endTime}: ${s.title} [${s.owner}]${s.notes ? ` — ${s.notes}` : ''}`
    ),
    '',
    `BUDGET BREAKDOWN (Total: ${formatInr(event.budgetInr)})`,
    ...plan.budget.map(
      (b) => `- ${b.category}: ${formatInr(b.amountInr)}${b.notes ? ` (${b.notes})` : ''}`
    ),
    '',
    `CHECKLIST`,
    ...plan.checklist.map((c) => {
      const mark = checkedIds.has(c.id) ? 'x' : ' ';
      return `- [${mark}] ${c.task} (${c.priority.toUpperCase()} • ${c.dueTiming})`;
    }),
  ];

  if (issues && issues.length > 0) {
    lines.push(
      '',
      `ISSUES CAUGHT & FIXED (Devil's Advocate)`,
      ...issues.map(
        (i) =>
          `- [${i.severity.toUpperCase()}] ${i.title}: ${i.description}${
            i.fixApplied ? ` -> Fix: ${i.fixApplied}` : ''
          }`
      )
    );
  }

  return lines.join('\n');
}
