import { CheckCircleIcon, SpinnerIcon } from './Icons.jsx';

const AGENT_STYLES = {
  Mastermind: {
    badge: 'bg-violet-100 text-violet-800 dark:bg-violet-950 dark:text-violet-300',
    dot: 'bg-violet-500',
  },
  Workhorse: {
    badge: 'bg-sky-100 text-sky-800 dark:bg-sky-950 dark:text-sky-300',
    dot: 'bg-sky-500',
  },
  "Devil's Advocate": {
    badge: 'bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300',
    dot: 'bg-amber-500',
  },
  'Code Check': {
    badge: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300',
    dot: 'bg-emerald-500',
  },
};

export function AgentTimeline({ activities, isLoading }) {
  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5 dark:border-slate-800 dark:bg-slate-900">
      <div className="mb-3 flex items-center justify-between gap-2">
        <div>
          <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
            Agent Activity
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Live handoffs between Mastermind, Workhorse, and Devil&apos;s Advocate
          </p>
        </div>
        {isLoading && (
          <span className="inline-flex items-center gap-1.5 rounded-full bg-indigo-50 px-2.5 py-1 text-[11px] font-medium text-indigo-700 dark:bg-indigo-950 dark:text-indigo-300">
            <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-indigo-500" />
            Live
          </span>
        )}
      </div>

      {activities.length === 0 ? (
        <div className="rounded-xl border border-dashed border-slate-200 p-6 text-center dark:border-slate-800">
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Submit an event brief above to watch the three agents collaborate in real time.
          </p>
        </div>
      ) : (
        <ol className="relative space-y-3 border-l border-slate-200 pl-4 dark:border-slate-800">
          {activities.map((item, idx) => {
            const style = AGENT_STYLES[item.agent] || AGENT_STYLES['Code Check'];
            const isWorking = item.status === 'working';

            return (
              <li key={`${item.agent}-${item.phase}-${idx}`} className="relative">
                <span
                  className={`absolute -left-[21px] top-1.5 flex h-2.5 w-2.5 rounded-full ring-4 ring-white dark:ring-slate-900 ${
                    isWorking ? 'animate-pulse bg-indigo-500' : style.dot
                  }`}
                />
                <div className="rounded-xl border border-slate-100 bg-slate-50/70 p-3 dark:border-slate-800/80 dark:bg-slate-950/60">
                  <div className="mb-1 flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className={`rounded-md px-2 py-0.5 text-[11px] font-semibold ${style.badge}`}>
                        {item.agent}
                      </span>
                      <span className="text-xs font-medium text-slate-600 dark:text-slate-300">
                        {item.phase}
                      </span>
                    </div>
                    {isWorking ? (
                      <SpinnerIcon className="h-3.5 w-3.5 animate-spin text-indigo-500" />
                    ) : (
                      <CheckCircleIcon className="h-3.5 w-3.5 text-emerald-500" />
                    )}
                  </div>
                  <p className="text-xs leading-relaxed text-slate-700 dark:text-slate-300">
                    {item.message}
                  </p>

                  {item.detail?.steps?.length > 0 && (
                    <details className="mt-2 text-xs">
                      <summary className="cursor-pointer font-medium text-indigo-600 hover:underline dark:text-indigo-400">
                        View {item.detail.steps.length} steps assigned to Workhorse
                      </summary>
                      <ul className="mt-2 space-y-1.5 border-t border-slate-200 pt-2 dark:border-slate-800">
                        {item.detail.steps.map((step) => (
                          <li key={step.stepNumber} className="text-slate-600 dark:text-slate-400">
                            <span className="font-semibold text-slate-800 dark:text-slate-200">
                              {step.stepNumber}. {step.title}:
                            </span>{' '}
                            {step.objective}
                          </li>
                        ))}
                      </ul>
                    </details>
                  )}
                </div>
              </li>
            );
          })}
        </ol>
      )}
    </section>
  );
}
