import { useEffect, useState } from 'react';
import { EventForm } from './components/EventForm.jsx';
import { AgentTimeline } from './components/AgentTimeline.jsx';
import { IssuesPanel } from './components/IssuesPanel.jsx';
import { PlanTabs } from './components/PlanTabs.jsx';
import { MoonIcon, SparklesIcon, SunIcon } from './components/Icons.jsx';

function getInitialDarkMode() {
  if (typeof window === 'undefined') return false;
  const saved = localStorage.getItem('eventrio-theme');
  if (saved === 'dark') return true;
  if (saved === 'light') return false;
  return window.matchMedia?.('(prefers-color-scheme: dark)').matches ?? false;
}

export default function App() {
  const [isDark, setIsDark] = useState(getInitialDarkMode);
  const [isLoading, setIsLoading] = useState(false);
  const [activities, setActivities] = useState([]);
  const [issues, setIssues] = useState([]);
  const [result, setResult] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    document.documentElement.classList.toggle('dark', isDark);
    localStorage.setItem('eventrio-theme', isDark ? 'dark' : 'light');
  }, [isDark]);

  function upsertActivity(event) {
    setActivities((prev) => {
      const idx = prev.findIndex(
        (item) => item.agent === event.agent && item.phase === event.phase
      );
      if (idx === -1) {
        return [...prev, event];
      }
      const next = [...prev];
      next[idx] = event;
      return next;
    });
  }

  async function handlePlanSubmit(formPayload) {
    setIsLoading(true);
    setError('');
    setActivities([]);
    setIssues([]);
    setResult(null);

    try {
      const response = await fetch('/api/plan', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(formPayload),
      });

      const contentType = response.headers.get('content-type') || '';

      if (!response.ok || contentType.includes('application/json')) {
        const errData = await response.json().catch(() => ({}));
        const statusPrefix = errData.status || response.status;
        throw new Error(
          errData.error
            ? `HTTP ${statusPrefix}: ${errData.error}`
            : `Request failed with HTTP ${statusPrefix}.`
        );
      }

      if (!response.body) {
        throw new Error('Streaming response body is not available in this browser.');
      }

      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let buffer = '';

      const handleStreamEvent = (event) => {
        if (event.type === 'activity') {
          upsertActivity(event);
        } else if (event.type === 'issues') {
          setIssues(event.issues || []);
        } else if (event.type === 'result') {
          setResult(event.data);
          setIssues(event.data?.issues || []);
        } else if (event.type === 'error') {
          const msg =
            event.status && !String(event.error || '').includes(String(event.status))
              ? `HTTP ${event.status}: ${event.error}`
              : event.error || 'Agent orchestration failed.';
          throw new Error(msg);
        }
      };

      while (true) {
        const { value, done } = await reader.read();
        if (done) break;

        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split('\n');
        buffer = lines.pop() ?? '';

        for (const rawLine of lines) {
          const line = rawLine.trim();
          if (!line) continue;
          handleStreamEvent(JSON.parse(line));
        }
      }

      const trailing = buffer.trim();
      if (trailing) {
        handleStreamEvent(JSON.parse(trailing));
      }
    } catch (err) {
      setError(err?.message || 'Something went wrong while planning your event.');
    } finally {
      setIsLoading(false);
    }
  }

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 transition-colors dark:bg-slate-950 dark:text-slate-100">
      <header className="sticky top-0 z-20 border-b border-slate-200/80 bg-white/85 backdrop-blur-md dark:border-slate-800/80 dark:bg-slate-950/85">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-3 sm:px-6">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-indigo-600 text-white shadow-xs dark:bg-indigo-500">
              <SparklesIcon className="h-5 w-5" />
            </div>
            <div>
              <h1 className="text-base font-bold tracking-tight text-slate-900 sm:text-lg dark:text-white">
                Eventrio
              </h1>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                Mastermind • Workhorse • Devil&apos;s Advocate
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setIsDark((prev) => !prev)}
            aria-label={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 transition hover:bg-slate-100 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
          >
            {isDark ? <SunIcon className="h-4 w-4 text-amber-400" /> : <MoonIcon className="h-4 w-4" />}
            <span className="hidden sm:inline">{isDark ? 'Light' : 'Dark'}</span>
          </button>
        </div>
      </header>

      <main className="mx-auto max-w-6xl space-y-5 px-4 py-5 sm:px-6 sm:py-7">
        <EventForm onSubmit={handlePlanSubmit} isLoading={isLoading} />

        {error && (
          <div
            role="alert"
            className="flex items-start justify-between gap-3 rounded-2xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800 dark:border-rose-900/70 dark:bg-rose-950/60 dark:text-rose-200"
          >
            <div>
              <p className="font-semibold">Unable to complete event plan</p>
              <p className="mt-0.5 text-xs opacity-90">{error}</p>
            </div>
            <button
              type="button"
              onClick={() => setError('')}
              className="rounded-lg px-2 py-1 text-xs font-semibold hover:bg-rose-100 dark:hover:bg-rose-900/50"
            >
              Dismiss
            </button>
          </div>
        )}

        <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
          <div className="space-y-5 lg:col-span-5">
            <AgentTimeline activities={activities} isLoading={isLoading} />
            <IssuesPanel issues={issues} isLoading={isLoading} hasResult={Boolean(result)} />
          </div>

          <div className="lg:col-span-7">
            <PlanTabs result={result} isLoading={isLoading} />
          </div>
        </div>
      </main>
    </div>
  );
}
