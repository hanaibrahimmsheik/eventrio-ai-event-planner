import { useState } from 'react';
import { formatDisplayDate, formatInr, formatPlanForCopy } from '../utils/formatters.js';
import { CheckCircleIcon, CopyIcon } from './Icons.jsx';

const CHART_COLORS = [
  '#6366f1', // indigo
  '#0ea5e9', // sky
  '#10b981', // emerald
  '#f59e0b', // amber
  '#ec4899', // pink
  '#8b5cf6', // violet
  '#14b8a6', // teal
  '#f97316', // orange
];

const PRIORITY_STYLES = {
  high: 'bg-rose-100 text-rose-800 dark:bg-rose-950 dark:text-rose-300',
  medium: 'bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300',
  low: 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300',
};

export function PlanTabs({ result, isLoading }) {
  const [activeTab, setActiveTab] = useState('schedule');
  const [checkedIds, setCheckedIds] = useState(() => new Set());
  const [copied, setCopied] = useState(false);

  // Reset checklist state when a new result object arrives by tracking key
  const resultKey = result
    ? `${result.event.eventType}-${result.event.date}-${result.event.budgetInr}-${result.plan.checklist.length}`
    : '';
  const [lastKey, setLastKey] = useState('');
  if (resultKey && resultKey !== lastKey) {
    setLastKey(resultKey);
    setCheckedIds(new Set());
  }

  function toggleChecklistItem(id) {
    setCheckedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) {
        next.delete(id);
      } else {
        next.add(id);
      }
      return next;
    });
  }

  async function handleCopy() {
    if (!result) return;
    const text = formatPlanForCopy(result, checkedIds);
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Fallback for restricted clipboard contexts
      const textarea = document.createElement('textarea');
      textarea.value = text;
      textarea.style.position = 'fixed';
      textarea.style.opacity = '0';
      document.body.appendChild(textarea);
      textarea.select();
      document.execCommand('copy');
      document.body.removeChild(textarea);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  }

  if (isLoading && !result) {
    return (
      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900">
        <div className="animate-pulse space-y-4">
          <div className="flex items-center justify-between">
            <div className="h-5 w-40 rounded bg-slate-200 dark:bg-slate-800" />
            <div className="h-8 w-24 rounded-lg bg-slate-200 dark:bg-slate-800" />
          </div>
          <div className="flex gap-2">
            <div className="h-9 w-24 rounded-lg bg-slate-200 dark:bg-slate-800" />
            <div className="h-9 w-24 rounded-lg bg-slate-200 dark:bg-slate-800" />
            <div className="h-9 w-24 rounded-lg bg-slate-200 dark:bg-slate-800" />
          </div>
          <div className="space-y-3 pt-2">
            <div className="h-16 rounded-xl bg-slate-100 dark:bg-slate-800/70" />
            <div className="h-16 rounded-xl bg-slate-100 dark:bg-slate-800/70" />
            <div className="h-16 rounded-xl bg-slate-100 dark:bg-slate-800/70" />
          </div>
        </div>
      </section>
    );
  }

  if (!result) {
    return (
      <section className="rounded-2xl border border-dashed border-slate-300 bg-white/70 p-8 text-center dark:border-slate-800 dark:bg-slate-900/50">
        <h2 className="text-base font-semibold text-slate-900 dark:text-white">
          Your Verified Event Plan Will Appear Here
        </h2>
        <p className="mx-auto mt-1.5 max-w-md text-xs leading-relaxed text-slate-500 dark:text-slate-400">
          Enter your event details above. Mastermind will break down the work, Workhorse will draft
          your schedule, INR budget, and checklist, and Devil&apos;s Advocate will audit it before
          code-level checks verify every rupee and time slot.
        </p>
      </section>
    );
  }

  const { event, plan, codeChecks, revisionRoundsUsed } = result;
  const totalBudget = event.budgetInr;
  const budgetSum = plan.budget.reduce((acc, b) => acc + b.amountInr, 0);
  const completedCount = plan.checklist.filter((c) => checkedIds.has(c.id)).length;

  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-6 dark:border-slate-800 dark:bg-slate-900">
      {/* Header + Copy button */}
      <div className="flex flex-col gap-3 border-b border-slate-200 pb-4 sm:flex-row sm:items-center sm:justify-between dark:border-slate-800">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="text-lg font-bold text-slate-900 dark:text-white">
              {event.eventType}
            </h2>
            <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300">
              <CheckCircleIcon className="h-3 w-3" />
              Verified ({revisionRoundsUsed} revision{revisionRoundsUsed === 1 ? '' : 's'})
            </span>
          </div>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            {formatDisplayDate(event.date)} • {event.guests.toLocaleString('en-IN')} guests •{' '}
            <span className="font-semibold text-slate-700 dark:text-slate-200">
              {formatInr(totalBudget)}
            </span>{' '}
            ({formatInr(Math.round(totalBudget / event.guests))}/guest)
          </p>
        </div>

        <button
          type="button"
          onClick={handleCopy}
          className="inline-flex items-center justify-center gap-1.5 self-start rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 shadow-2xs transition hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
        >
          {copied ? (
            <>
              <CheckCircleIcon className="h-4 w-4 text-emerald-500" />
              <span>Copied!</span>
            </>
          ) : (
            <>
              <CopyIcon className="h-4 w-4" />
              <span>Copy Plan</span>
            </>
          )}
        </button>
      </div>

      {/* Tabs */}
      <div className="mt-4 flex gap-1 rounded-xl bg-slate-100 p-1 dark:bg-slate-950">
        {[
          { id: 'schedule', label: `Schedule (${plan.schedule.length})` },
          { id: 'budget', label: `Budget (${plan.budget.length})` },
          { id: 'checklist', label: `Checklist (${completedCount}/${plan.checklist.length})` },
        ].map((tab) => {
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`flex-1 rounded-lg px-3 py-2 text-xs font-semibold transition sm:text-sm ${
                active
                  ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-800 dark:text-white'
                  : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white'
              }`}
            >
              {tab.label}
            </button>
          );
        })}
      </div>

      {/* Tab Content */}
      <div className="mt-4">
        {activeTab === 'schedule' && (
          <div className="space-y-2.5">
            <div className="mb-2 flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
              <span>Event-day timeline ({event.date})</span>
              <span className="font-medium text-emerald-600 dark:text-emerald-400">
                {codeChecks?.noOverlappingSlots ? '✓ 0 overlapping slots' : ''}
              </span>
            </div>
            {plan.schedule.map((slot, idx) => (
              <div
                key={`${slot.startTime}-${slot.title}-${idx}`}
                className="flex flex-col gap-2 rounded-xl border border-slate-100 bg-slate-50/70 p-3.5 sm:flex-row sm:items-start sm:gap-4 dark:border-slate-800/80 dark:bg-slate-950/60"
              >
                <div className="shrink-0">
                  <span className="inline-block rounded-lg bg-indigo-50 px-2.5 py-1 font-mono text-xs font-semibold text-indigo-700 dark:bg-indigo-950 dark:text-indigo-300">
                    {slot.startTime} – {slot.endTime}
                  </span>
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                      {slot.title}
                    </h3>
                    <span className="rounded-md bg-slate-200/70 px-2 py-0.5 text-[11px] font-medium text-slate-700 dark:bg-slate-800 dark:text-slate-300">
                      {slot.owner}
                    </span>
                  </div>
                  {slot.notes && (
                    <p className="mt-1 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                      {slot.notes}
                    </p>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}

        {activeTab === 'budget' && (
          <div className="space-y-5">
            {/* Simple Stacked Bar + Category Bars Chart */}
            <div className="rounded-xl border border-slate-100 bg-slate-50/70 p-4 dark:border-slate-800/80 dark:bg-slate-950/60">
              <div className="mb-2 flex items-center justify-between text-xs">
                <span className="font-semibold text-slate-700 dark:text-slate-200">
                  Budget Allocation Share
                </span>
                <span className="font-medium text-emerald-600 dark:text-emerald-400">
                  ✓ Exact sum: {formatInr(budgetSum)}
                </span>
              </div>

              {/* Stacked Proportion Bar */}
              <div className="flex h-4 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-slate-800">
                {plan.budget.map((item, idx) => {
                  const pct = totalBudget > 0 ? (item.amountInr / totalBudget) * 100 : 0;
                  return (
                    <div
                      key={item.category}
                      title={`${item.category}: ${formatInr(item.amountInr)} (${pct.toFixed(1)}%)`}
                      style={{
                        width: `${pct}%`,
                        backgroundColor: CHART_COLORS[idx % CHART_COLORS.length],
                      }}
                    />
                  );
                })}
              </div>

              {/* Individual Category Bars */}
              <div className="mt-4 space-y-3">
                {plan.budget.map((item, idx) => {
                  const pct = totalBudget > 0 ? (item.amountInr / totalBudget) * 100 : 0;
                  const color = CHART_COLORS[idx % CHART_COLORS.length];
                  return (
                    <div key={item.category} className="space-y-1">
                      <div className="flex items-baseline justify-between gap-2 text-xs">
                        <div className="flex items-center gap-2 font-medium text-slate-800 dark:text-slate-200">
                          <span
                            className="inline-block h-2.5 w-2.5 shrink-0 rounded-full"
                            style={{ backgroundColor: color }}
                          />
                          <span>{item.category}</span>
                        </div>
                        <div className="shrink-0 font-semibold text-slate-900 dark:text-white">
                          {formatInr(item.amountInr)}{' '}
                          <span className="font-normal text-slate-500 dark:text-slate-400">
                            ({pct.toFixed(1)}%)
                          </span>
                        </div>
                      </div>
                      <div className="h-2 w-full overflow-hidden rounded-full bg-slate-200/80 dark:bg-slate-800">
                        <div
                          className="h-full rounded-full transition-all duration-300"
                          style={{ width: `${Math.max(pct, 1)}%`, backgroundColor: color }}
                        />
                      </div>
                      {item.notes && (
                        <p className="text-[11px] text-slate-500 dark:text-slate-400">
                          {item.notes}
                        </p>
                      )}
                    </div>
                  );
                })}
              </div>

              <div className="mt-4 flex items-center justify-between border-t border-slate-200 pt-3 text-xs font-bold text-slate-900 dark:border-slate-800 dark:text-white">
                <span>Total Verified Budget</span>
                <span>{formatInr(budgetSum)}</span>
              </div>
            </div>
          </div>
        )}

        {activeTab === 'checklist' && (
          <div className="space-y-3">
            <div className="flex items-center justify-between gap-3">
              <span className="text-xs text-slate-500 dark:text-slate-400">
                {completedCount} of {plan.checklist.length} tasks completed
              </span>
              <div className="h-2 w-32 overflow-hidden rounded-full bg-slate-200 dark:bg-slate-800">
                <div
                  className="h-full rounded-full bg-emerald-500 transition-all"
                  style={{
                    width: `${
                      plan.checklist.length > 0
                        ? (completedCount / plan.checklist.length) * 100
                        : 0
                    }%`,
                  }}
                />
              </div>
            </div>

            <ul className="space-y-2">
              {plan.checklist.map((item) => {
                const checked = checkedIds.has(item.id);
                return (
                  <li key={item.id}>
                    <label
                      className={`flex cursor-pointer items-start gap-3 rounded-xl border p-3 transition ${
                        checked
                          ? 'border-emerald-200/70 bg-emerald-50/40 dark:border-emerald-900/50 dark:bg-emerald-950/20'
                          : 'border-slate-100 bg-slate-50/70 hover:bg-slate-100/70 dark:border-slate-800/80 dark:bg-slate-950/60 dark:hover:bg-slate-900'
                      }`}
                    >
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() => toggleChecklistItem(item.id)}
                        className="mt-0.5 h-4 w-4 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
                      />
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span
                            className={`text-xs font-medium sm:text-sm ${
                              checked
                                ? 'text-slate-400 line-through dark:text-slate-500'
                                : 'text-slate-900 dark:text-white'
                            }`}
                          >
                            {item.task}
                          </span>
                          <span
                            className={`rounded-md px-2 py-0.5 text-[10px] font-bold uppercase ${
                              PRIORITY_STYLES[item.priority] || PRIORITY_STYLES.medium
                            }`}
                          >
                            {item.priority}
                          </span>
                        </div>
                        <div className="mt-1 flex flex-wrap gap-2 text-[11px] text-slate-500 dark:text-slate-400">
                          <span>{item.category}</span>
                          <span>•</span>
                          <span>Due: {item.dueTiming}</span>
                        </div>
                      </div>
                    </label>
                  </li>
                );
              })}
            </ul>
          </div>
        )}
      </div>
    </section>
  );
}
