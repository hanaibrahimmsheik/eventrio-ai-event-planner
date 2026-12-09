import { useState } from 'react';
import { getDefaultFutureDateString, getTomorrowDateString, formatInr } from '../utils/formatters.js';
import { SparklesIcon, SpinnerIcon } from './Icons.jsx';

const EVENT_PRESETS = [
  'Birthday Party',
  'Corporate Offsite',
  'Engagement Ceremony',
  'Tech Meetup',
];

export function EventForm({ onSubmit, isLoading }) {
  const [eventType, setEventType] = useState('Birthday Party');
  const [date, setDate] = useState(getDefaultFutureDateString);
  const [budgetInr, setBudgetInr] = useState('150000');
  const [guests, setGuests] = useState('60');
  const [localError, setLocalError] = useState('');

  const minDate = getTomorrowDateString();

  function handleSubmit(e) {
    e.preventDefault();
    setLocalError('');

    const trimmedType = eventType.trim();
    if (trimmedType.length < 2) {
      setLocalError('Please enter an event type (at least 2 characters).');
      return;
    }

    if (!date || date < minDate) {
      setLocalError('Event date must be a valid calendar date strictly in the future.');
      return;
    }

    const parsedBudget = Number(budgetInr);
    if (!Number.isFinite(parsedBudget) || parsedBudget < 1000) {
      setLocalError('Please enter a valid budget of at least ₹1,000.');
      return;
    }

    const parsedGuests = Number(guests);
    if (!Number.isInteger(parsedGuests) || parsedGuests < 1) {
      setLocalError('Number of guests must be a positive whole number.');
      return;
    }

    onSubmit({
      eventType: trimmedType,
      date,
      budgetInr: Math.round(parsedBudget),
      guests: parsedGuests,
    });
  }

  return (
    <form
      onSubmit={handleSubmit}
      className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-6 dark:border-slate-800 dark:bg-slate-900"
    >
      <div className="mb-4 flex items-center justify-between gap-2">
        <div>
          <h2 className="text-base font-semibold text-slate-900 dark:text-white">
            Event Brief
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Three Gemini agents will plan, audit, and verify your event.
          </p>
        </div>
      </div>

      <div className="mb-3 flex flex-wrap gap-1.5">
        {EVENT_PRESETS.map((preset) => {
          const active = eventType.trim().toLowerCase() === preset.toLowerCase();
          return (
            <button
              key={preset}
              type="button"
              disabled={isLoading}
              onClick={() => setEventType(preset)}
              className={`rounded-full px-3 py-1 text-xs font-medium transition ${
                active
                  ? 'bg-indigo-600 text-white shadow-xs dark:bg-indigo-500'
                  : 'bg-slate-100 text-slate-700 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700'
              } disabled:opacity-50`}
            >
              {preset}
            </button>
          );
        })}
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <label className="block">
          <span className="mb-1.5 block text-xs font-medium text-slate-700 dark:text-slate-300">
            Event Type
          </span>
          <input
            type="text"
            value={eventType}
            onChange={(e) => setEventType(e.target.value)}
            disabled={isLoading}
            placeholder="e.g. Wedding Sangeet"
            required
            className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-sm text-slate-900 outline-none transition focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 disabled:opacity-60 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
          />
        </label>

        <label className="block">
          <span className="mb-1.5 block text-xs font-medium text-slate-700 dark:text-slate-300">
            Event Date
          </span>
          <input
            type="date"
            value={date}
            min={minDate}
            onChange={(e) => setDate(e.target.value)}
            disabled={isLoading}
            required
            className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-sm text-slate-900 outline-none transition focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 disabled:opacity-60 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
          />
        </label>

        <label className="block">
          <span className="mb-1.5 block text-xs font-medium text-slate-700 dark:text-slate-300">
            Total Budget (INR)
          </span>
          <div className="relative">
            <span className="pointer-events-none absolute inset-y-0 left-3 flex items-center text-sm font-medium text-slate-500 dark:text-slate-400">
              ₹
            </span>
            <input
              type="number"
              min="1000"
              step="1"
              value={budgetInr}
              onChange={(e) => setBudgetInr(e.target.value)}
              disabled={isLoading}
              placeholder="150000"
              required
              className="w-full rounded-xl border border-slate-300 bg-white py-2.5 pr-3 pl-7 text-sm text-slate-900 outline-none transition focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 disabled:opacity-60 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
            />
          </div>
          {Number(budgetInr) >= 1000 && (
            <span className="mt-1 block text-[11px] text-slate-400 dark:text-slate-500">
              {formatInr(Math.round(Number(budgetInr)))}
            </span>
          )}
        </label>

        <label className="block">
          <span className="mb-1.5 block text-xs font-medium text-slate-700 dark:text-slate-300">
            Number of Guests
          </span>
          <input
            type="number"
            min="1"
            max="100000"
            step="1"
            value={guests}
            onChange={(e) => setGuests(e.target.value)}
            disabled={isLoading}
            placeholder="60"
            required
            className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-sm text-slate-900 outline-none transition focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 disabled:opacity-60 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
          />
        </label>
      </div>

      {localError && (
        <p className="mt-3 rounded-lg bg-rose-50 px-3 py-2 text-xs font-medium text-rose-700 dark:bg-rose-950/60 dark:text-rose-300">
          {localError}
        </p>
      )}

      <div className="mt-4 flex flex-col items-stretch justify-between gap-3 sm:flex-row sm:items-center">
        <p className="text-xs text-slate-500 dark:text-slate-400">
          Enforces future date, exact INR sum, and zero schedule overlaps in code.
        </p>
        <button
          type="submit"
          disabled={isLoading}
          className="inline-flex items-center justify-center gap-2 rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-indigo-700 focus:ring-2 focus:ring-indigo-500/40 focus:outline-none disabled:cursor-not-allowed disabled:opacity-60 dark:bg-indigo-500 dark:hover:bg-indigo-600"
        >
          {isLoading ? (
            <>
              <SpinnerIcon className="h-4 w-4 animate-spin" />
              <span>Agents Collaborating...</span>
            </>
          ) : (
            <>
              <SparklesIcon className="h-4 w-4" />
              <span>Generate Event Plan</span>
            </>
          )}
        </button>
      </div>
    </form>
  );
}
