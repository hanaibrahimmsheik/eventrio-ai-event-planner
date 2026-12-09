import { ShieldAlertIcon } from './Icons.jsx';

const SEVERITY_BADGE = {
  high: 'bg-rose-100 text-rose-800 dark:bg-rose-950 dark:text-rose-300',
  medium: 'bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300',
  low: 'bg-slate-200 text-slate-700 dark:bg-slate-800 dark:text-slate-300',
};

const CATEGORY_LABELS = {
  overspending: 'Overspending',
  clashing_times: 'Clashing Times',
  forgotten_items: 'Forgotten Item',
  unrealistic_assumptions: 'Unrealistic Assumption',
  validation_error: 'Code Check',
};

export function IssuesPanel({ issues, isLoading, hasResult }) {
  const fixedCount = issues.filter((i) => i.status === 'fixed').length;

  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5 dark:border-slate-800 dark:bg-slate-900">
      <div className="mb-3 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <ShieldAlertIcon className="h-4 w-4 text-amber-500" />
          <div>
            <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
              Issues Caught &amp; Fixed
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Devil&apos;s Advocate findings and Workhorse resolutions
            </p>
          </div>
        </div>
        {issues.length > 0 && (
          <span className="rounded-full bg-emerald-50 px-2.5 py-1 text-[11px] font-semibold text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300">
            {fixedCount}/{issues.length} fixed
          </span>
        )}
      </div>

      {issues.length === 0 ? (
        <div className="rounded-xl border border-dashed border-slate-200 p-6 text-center dark:border-slate-800">
          <p className="text-xs text-slate-500 dark:text-slate-400">
            {isLoading
              ? "Waiting for Devil's Advocate to audit the Workhorse draft..."
              : hasResult
                ? "Devil's Advocate found no blocking issues — the plan passed audit cleanly."
                : "Issues caught during Devil's Advocate review and their fixes will appear here."}
          </p>
        </div>
      ) : (
        <ul className="space-y-2.5">
          {issues.map((issue) => (
            <li
              key={`${issue.id}-${issue.round}`}
              className="rounded-xl border border-slate-100 bg-slate-50/70 p-3 dark:border-slate-800/80 dark:bg-slate-950/60"
            >
              <div className="mb-1.5 flex flex-wrap items-center justify-between gap-1.5">
                <div className="flex flex-wrap items-center gap-1.5">
                  <span
                    className={`rounded-md px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide ${
                      SEVERITY_BADGE[issue.severity] || SEVERITY_BADGE.medium
                    }`}
                  >
                    {issue.severity}
                  </span>
                  <span className="rounded-md bg-slate-200/70 px-2 py-0.5 text-[10px] font-medium text-slate-700 dark:bg-slate-800 dark:text-slate-300">
                    {CATEGORY_LABELS[issue.category] || issue.category}
                  </span>
                  <span className="text-[10px] text-slate-400 dark:text-slate-500">
                    Round {issue.round}
                  </span>
                </div>
                <span
                  className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                    issue.status === 'fixed'
                      ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300'
                      : issue.status === 'noted'
                        ? 'bg-slate-200 text-slate-700 dark:bg-slate-800 dark:text-slate-300'
                        : 'bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300'
                  }`}
                >
                  {issue.status === 'fixed'
                    ? 'Fixed'
                    : issue.status === 'noted'
                      ? 'Advisory'
                      : 'Fixing...'}
                </span>
              </div>

              <h3 className="text-xs font-semibold text-slate-900 dark:text-white">
                {issue.title}
              </h3>
              <p className="mt-0.5 text-xs text-slate-600 dark:text-slate-400">
                {issue.description}
              </p>

              {issue.fixApplied ? (
                <div className="mt-2 rounded-lg border border-emerald-200/70 bg-emerald-50/70 px-2.5 py-1.5 text-xs text-emerald-900 dark:border-emerald-900/60 dark:bg-emerald-950/40 dark:text-emerald-200">
                  <span className="font-semibold">Fix applied: </span>
                  {issue.fixApplied}
                </div>
              ) : (
                issue.recommendedFix && (
                  <p className="mt-1.5 text-[11px] text-slate-500 dark:text-slate-400">
                    <span className="font-medium">Suggested fix:</span> {issue.recommendedFix}
                  </p>
                )
              )}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
