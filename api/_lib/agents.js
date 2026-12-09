/**
 * Three Gemini-powered Eventrio agents with separate prompts and structured JSON schemas:
 * 1. Mastermind
 * 2. Workhorse
 * 3. Devil's Advocate
 */

import { callGeminiStructured } from './gemini.js';

const MASTERMIND_SCHEMA = {
  type: 'OBJECT',
  properties: {
    strategySummary: {
      type: 'STRING',
      description: 'Concise 2-3 sentence overall strategy for executing this event within the budget and guest count.',
    },
    steps: {
      type: 'ARRAY',
      description: '4 to 6 ordered planning steps assigned to the Workhorse.',
      items: {
        type: 'OBJECT',
        properties: {
          stepNumber: { type: 'INTEGER' },
          title: { type: 'STRING' },
          assignedTo: { type: 'STRING', enum: ['Workhorse'] },
          objective: { type: 'STRING' },
          deliverableHint: { type: 'STRING' },
        },
        required: ['stepNumber', 'title', 'assignedTo', 'objective', 'deliverableHint'],
      },
    },
    constraints: {
      type: 'ARRAY',
      description: 'Key Indian-market budget, logistics, and timing guardrails for the Workhorse.',
      items: { type: 'STRING' },
    },
  },
  required: ['strategySummary', 'steps', 'constraints'],
};

const WORKHORSE_SCHEMA = {
  type: 'OBJECT',
  properties: {
    executionSummary: {
      type: 'STRING',
      description: 'Brief 1-2 sentence summary of what was planned or revised in this pass.',
    },
    schedule: {
      type: 'ARRAY',
      description: 'Chronological, non-overlapping event day schedule using 24-hour HH:MM times.',
      items: {
        type: 'OBJECT',
        properties: {
          startTime: { type: 'STRING', description: '24-hour HH:MM format, e.g. 09:00' },
          endTime: { type: 'STRING', description: '24-hour HH:MM format, e.g. 10:30' },
          title: { type: 'STRING' },
          owner: { type: 'STRING', description: 'Role or team responsible, e.g. Catering Lead' },
          notes: { type: 'STRING' },
        },
        required: ['startTime', 'endTime', 'title', 'owner', 'notes'],
      },
    },
    budget: {
      type: 'ARRAY',
      description: 'Budget breakdown by category in whole INR integers that sum EXACTLY to the total budget.',
      items: {
        type: 'OBJECT',
        properties: {
          category: { type: 'STRING' },
          amountInr: { type: 'INTEGER', description: 'Whole number in Indian Rupees (INR)' },
          notes: { type: 'STRING' },
        },
        required: ['category', 'amountInr', 'notes'],
      },
    },
    checklist: {
      type: 'ARRAY',
      description: 'Actionable preparation and event-day checklist items.',
      items: {
        type: 'OBJECT',
        properties: {
          id: { type: 'STRING' },
          task: { type: 'STRING' },
          category: { type: 'STRING' },
          priority: { type: 'STRING', enum: ['high', 'medium', 'low'] },
          dueTiming: { type: 'STRING', description: 'When to complete, e.g. 2 weeks before, Event morning' },
        },
        required: ['id', 'task', 'category', 'priority', 'dueTiming'],
      },
    },
    resolutions: {
      type: 'ARRAY',
      description: 'During revision rounds, list how each Devil\'s Advocate issue ID was resolved. Empty array on initial draft.',
      items: {
        type: 'OBJECT',
        properties: {
          issueId: { type: 'STRING' },
          fixApplied: { type: 'STRING' },
        },
        required: ['issueId', 'fixApplied'],
      },
    },
  },
  required: ['executionSummary', 'schedule', 'budget', 'checklist', 'resolutions'],
};

const DEVILS_ADVOCATE_SCHEMA = {
  type: 'OBJECT',
  properties: {
    verdict: {
      type: 'STRING',
      enum: ['needs_revision', 'approved'],
      description: 'Use needs_revision if any high/medium issue or code validation error must be fixed; approved only if solid.',
    },
    reviewSummary: {
      type: 'STRING',
      description: 'Concise 2-sentence critique summarizing overall plan quality and key risks.',
    },
    issues: {
      type: 'ARRAY',
      description: 'Specific issues found across overspending, clashing times, forgotten items, unrealistic assumptions, or validation errors.',
      items: {
        type: 'OBJECT',
        properties: {
          id: { type: 'STRING', description: 'Short unique ID such as DA-1, DA-2' },
          category: {
            type: 'STRING',
            enum: [
              'overspending',
              'clashing_times',
              'forgotten_items',
              'unrealistic_assumptions',
              'validation_error',
            ],
          },
          severity: { type: 'STRING', enum: ['high', 'medium', 'low'] },
          title: { type: 'STRING' },
          description: { type: 'STRING' },
          recommendedFix: { type: 'STRING' },
        },
        required: ['id', 'category', 'severity', 'title', 'description', 'recommendedFix'],
      },
    },
  },
  required: ['verdict', 'reviewSummary', 'issues'],
};

/**
 * Agent 1: Mastermind — breaks down the event and assigns steps to the Workhorse.
 */
export async function runMastermind(eventDetails) {
  const systemInstruction =
    'You are Mastermind, the Lead Event Strategist at Eventrio. ' +
    'Your job is to break an event in India (budget in INR) into clear, logical planning steps ' +
    'and assign every step to the Workhorse agent with practical guardrails. Always return valid JSON matching the schema.';

  const userPrompt = [
    'Plan the work breakdown for this event:',
    `- Event Type: ${eventDetails.eventType}`,
    `- Event Date: ${eventDetails.date}`,
    `- Total Budget: ₹${eventDetails.budgetInr.toLocaleString('en-IN')} (${eventDetails.budgetInr} INR)`,
    `- Number of Guests: ${eventDetails.guests}`,
    '',
    'Break the planning into 4 to 6 concrete steps assigned to "Workhorse" covering venue/logistics, catering/F&B, schedule flow, decor/AV/experience, contingency, and pre-event checklist.',
    'Keep constraints grounded in realistic Indian event pricing for the given guest count and budget.',
  ].join('\n');

  return callGeminiStructured({
    systemInstruction,
    userPrompt,
    responseSchema: MASTERMIND_SCHEMA,
    temperature: 0.4,
  });
}

/**
 * Agent 2: Workhorse — produces or revises the full schedule, INR budget split, and checklist.
 */
export async function runWorkhorse({
  eventDetails,
  mastermindPlan,
  previousPlan = null,
  issuesToFix = [],
  codeValidationErrors = [],
  round = 0,
}) {
  const systemInstruction =
    'You are Workhorse, the Detail-Oriented Event Executor at Eventrio. ' +
    'You complete every step assigned by Mastermind to produce: ' +
    '(1) a chronological time-slotted schedule with ZERO overlapping time slots (24-hour HH:MM format, where next slot startTime >= previous slot endTime), ' +
    '(2) a realistic Indian-market budget split by category in whole INR integers whose sum equals the EXACT total budget, and ' +
    '(3) an actionable preparation checklist. ' +
    'When revising based on Devil\'s Advocate feedback or code validation errors, fix every issue thoroughly and document each fix in resolutions.';

  const lines = [
    `Event Details:`,
    `- Event Type: ${eventDetails.eventType}`,
    `- Event Date: ${eventDetails.date}`,
    `- EXACT Total Budget (INR): ${eventDetails.budgetInr} (sum of all budget[].amountInr MUST equal ${eventDetails.budgetInr} exactly)`,
    `- Number of Guests: ${eventDetails.guests}`,
    '',
    `Mastermind Plan:`,
    JSON.stringify(mastermindPlan, null, 2),
  ];

  if (round > 0 && previousPlan) {
    lines.push(
      '',
      `REVISION ROUND ${round} — Fix the previous plan below:`,
      JSON.stringify(previousPlan, null, 2)
    );

    if (codeValidationErrors.length > 0) {
      lines.push(
        '',
        'MANDATORY CODE-LEVEL VALIDATION ERRORS TO FIX:',
        ...codeValidationErrors.map((e, i) => `${i + 1}. ${e}`)
      );
    }

    if (issuesToFix.length > 0) {
      lines.push(
        '',
        'DEVIL\'S ADVOCATE ISSUES TO FIX:',
        JSON.stringify(issuesToFix, null, 2),
        '',
        'For every issue ID above, include a matching entry in "resolutions" explaining the concrete change you made.'
      );
    }
  } else {
    lines.push(
      '',
      'Rules:',
      `- Produce 6 to 10 non-overlapping schedule slots on ${eventDetails.date} in 24-hour HH:MM format (e.g. 08:30 to 10:00, next >= 10:00).`,
      `- Produce 5 to 8 budget categories in whole INR integers summing to EXACTLY ${eventDetails.budgetInr}. Include a contingency reserve.`,
      '- Produce 8 to 12 practical checklist items with clear priorities and dueTiming.',
      '- Set resolutions to [] on this initial draft.'
    );
  }

  return callGeminiStructured({
    systemInstruction,
    userPrompt: lines.join('\n'),
    responseSchema: WORKHORSE_SCHEMA,
    temperature: round > 0 ? 0.25 : 0.35,
  });
}

/**
 * Agent 3: Devil's Advocate — audits Workhorse's plan for flaws and validation issues.
 */
export async function runDevilsAdvocate({
  eventDetails,
  mastermindPlan,
  workhorsePlan,
  codeValidationErrors = [],
  round = 1,
}) {
  const systemInstruction =
    'You are Devil\'s Advocate, the Critical Event Auditor at Eventrio. ' +
    'Scrutinize the Workhorse\'s plan ruthlessly for: ' +
    '(1) overspending or unrealistic per-guest INR costs, ' +
    '(2) clashing times, missing setup/teardown buffers, or rushed transitions, ' +
    '(3) forgotten items (e.g., backup power/AV, permits, dietary accommodations, weather/parking, vendor meals, contingency), and ' +
    '(4) unrealistic assumptions. ' +
    'Always surface concrete, actionable issues with accurate severity ("high", "medium", "low"). ' +
    'On review round 1, catch real flaws so the Workhorse can strengthen the plan. ' +
    'Do not invent nitpicks if the plan is genuinely solid and passes all checks.';

  const lines = [
    `Review Round: ${round}`,
    `Event Details:`,
    `- Event Type: ${eventDetails.eventType}`,
    `- Event Date: ${eventDetails.date}`,
    `- Total Budget: ₹${eventDetails.budgetInr.toLocaleString('en-IN')} (${eventDetails.budgetInr} INR)`,
    `- Guests: ${eventDetails.guests}`,
    '',
    `Mastermind Strategy:`,
    JSON.stringify(mastermindPlan, null, 2),
    '',
    `Workhorse Draft:`,
    JSON.stringify(workhorsePlan, null, 2),
  ];

  if (codeValidationErrors.length > 0) {
    lines.push(
      '',
      'CODE-LEVEL CHECK FAILURES DETECTED:',
      ...codeValidationErrors.map((e, i) => `${i + 1}. ${e}`),
      'You MUST set verdict to "needs_revision" and include high-severity issues for these validation failures.'
    );
  } else {
    lines.push(
      '',
      'Check per-guest cost realism in India, setup/cleanup buffers, forgotten essentials, and schedule flow.',
      'If there are any high or medium severity issues, set verdict to "needs_revision". Otherwise set verdict to "approved".'
    );
  }

  return callGeminiStructured({
    systemInstruction,
    userPrompt: lines.join('\n'),
    responseSchema: DEVILS_ADVOCATE_SCHEMA,
    temperature: 0.3,
  });
}
