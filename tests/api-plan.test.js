import test from 'node:test';
import assert from 'node:assert/strict';
import { Readable } from 'node:stream';
import handler from '../api/plan.js';

function createMockReqRes(method, bodyObj) {
  const req = Readable.from(bodyObj ? [JSON.stringify(bodyObj)] : []);
  req.method = method;

  let statusCode = 200;
  const headers = {};
  const chunks = [];

  const res = {
    set statusCode(code) {
      statusCode = code;
    },
    get statusCode() {
      return statusCode;
    },
    setHeader(k, v) {
      headers[k.toLowerCase()] = v;
    },
    write(chunk) {
      chunks.push(String(chunk));
    },
    end(chunk) {
      if (chunk) chunks.push(String(chunk));
    },
  };

  return {
    req,
    res,
    getStatus: () => statusCode,
    getHeaders: () => headers,
    getText: () => chunks.join(''),
  };
}

function geminiJsonResponse(obj) {
  return new Response(
    JSON.stringify({
      candidates: [{ content: { parts: [{ text: JSON.stringify(obj) }] } }],
    }),
    { status: 200, headers: { 'Content-Type': 'application/json' } }
  );
}

test('POST /api/plan rejects past date before calling Gemini', async () => {
  const { req, res, getStatus, getText } = createMockReqRes('POST', {
    eventType: 'Workshop',
    date: '2020-01-01',
    budgetInr: 50000,
    guests: 30,
  });

  await handler(req, res);
  assert.equal(getStatus(), 400);
  const parsed = JSON.parse(getText());
  assert.match(parsed.error, /future/i);
});

test('POST /api/plan returns 500 when GEMINI_API_KEY is missing', async () => {
  const prevKey = process.env.GEMINI_API_KEY;
  delete process.env.GEMINI_API_KEY;

  try {
    const { req, res, getStatus, getText } = createMockReqRes('POST', {
      eventType: 'Workshop',
      date: '2099-01-15',
      budgetInr: 50000,
      guests: 30,
    });

    await handler(req, res);
    assert.equal(getStatus(), 500);
    const parsed = JSON.parse(getText());
    assert.match(parsed.error, /GEMINI_API_KEY/i);
  } finally {
    if (prevKey !== undefined) {
      process.env.GEMINI_API_KEY = prevKey;
    }
  }
});

test('POST /api/plan streams agent activity, runs revision loop, and enforces code checks', async () => {
  const prevKey = process.env.GEMINI_API_KEY;
  const prevFetch = globalThis.fetch;
  process.env.GEMINI_API_KEY = 'test-dummy-key-never-written';

  let callCount = 0;
  globalThis.fetch = async () => {
    callCount += 1;
    // 1: Mastermind
    if (callCount === 1) {
      return geminiJsonResponse({
        strategySummary: 'Split into venue, catering, and AV milestones.',
        steps: [
          {
            stepNumber: 1,
            title: 'Venue & Schedule',
            assignedTo: 'Workhorse',
            objective: 'Create non-overlapping schedule',
            deliverableHint: 'Time slots in 24h format',
          },
        ],
        constraints: ['Stay within ₹1,00,000 INR'],
      });
    }
    // 2: Workhorse initial draft (has overlap + off-by-100 budget)
    if (callCount === 2) {
      return geminiJsonResponse({
        executionSummary: 'Initial draft created.',
        schedule: [
          { startTime: '10:00', endTime: '12:00', title: 'Setup', owner: 'Ops', notes: 'Stage' },
          { startTime: '11:30', endTime: '13:00', title: 'Lunch', owner: 'Catering', notes: 'Buffet' },
        ],
        budget: [
          { category: 'Venue', amountInr: 60000, notes: 'Hall' },
          { category: 'Catering', amountInr: 39900, notes: 'Food' },
        ],
        checklist: [
          { id: 'C1', task: 'Confirm hall', category: 'Venue', priority: 'high', dueTiming: '2 weeks prior' },
        ],
        resolutions: [],
      });
    }
    // 3: Devil's Advocate audit round 1
    if (callCount === 3) {
      return geminiJsonResponse({
        verdict: 'needs_revision',
        reviewSummary: 'Found overlapping times and missing contingency.',
        issues: [
          {
            id: 'DA-1',
            category: 'clashing_times',
            severity: 'high',
            title: 'Setup overlaps Lunch',
            description: 'Setup ends at 12:00 while Lunch starts at 11:30.',
            recommendedFix: 'Move Lunch to 12:00-13:30.',
          },
        ],
      });
    }
    // 4: Workhorse revision 1
    if (callCount === 4) {
      return geminiJsonResponse({
        executionSummary: 'Resolved time clash and balanced budget.',
        schedule: [
          { startTime: '10:00', endTime: '12:00', title: 'Setup', owner: 'Ops', notes: 'Stage' },
          { startTime: '12:00', endTime: '13:30', title: 'Lunch', owner: 'Catering', notes: 'Buffet' },
        ],
        budget: [
          { category: 'Venue', amountInr: 60000, notes: 'Hall' },
          { category: 'Catering', amountInr: 40000, notes: 'Food' },
        ],
        checklist: [
          { id: 'C1', task: 'Confirm hall', category: 'Venue', priority: 'high', dueTiming: '2 weeks prior' },
        ],
        resolutions: [{ issueId: 'DA-1', fixApplied: 'Shifted Lunch to 12:00-13:30.' }],
      });
    }
    // 5: Devil's Advocate audit round 2 (approved)
    return geminiJsonResponse({
      verdict: 'approved',
      reviewSummary: 'Schedule and budget are consistent and realistic.',
      issues: [],
    });
  };

  try {
    const { req, res, getStatus, getText } = createMockReqRes('POST', {
      eventType: 'Corporate Summit',
      date: '2099-05-20',
      budgetInr: 100000,
      guests: 50,
    });

    await handler(req, res);
    assert.equal(getStatus(), 200);

    const events = getText()
      .trim()
      .split('\n')
      .map((line) => JSON.parse(line));

    const resultEvent = events.find((e) => e.type === 'result');
    assert.ok(resultEvent, 'Expected final result stream event');
    assert.equal(resultEvent.data.revisionRoundsUsed, 1);
    assert.equal(resultEvent.data.codeChecks.exactBudgetMatch, true);
    assert.equal(resultEvent.data.codeChecks.noOverlappingSlots, true);
    assert.equal(resultEvent.data.issues[0].status, 'fixed');
    assert.equal(resultEvent.data.issues[0].fixApplied, 'Shifted Lunch to 12:00-13:30.');
  } finally {
    globalThis.fetch = prevFetch;
    if (prevKey === undefined) {
      delete process.env.GEMINI_API_KEY;
    } else {
      process.env.GEMINI_API_KEY = prevKey;
    }
  }
});

test('POST /api/plan surfaces actual Gemini HTTP status and error message', async () => {
  const prevKey = process.env.GEMINI_API_KEY;
  const prevFetch = globalThis.fetch;
  process.env.GEMINI_API_KEY = 'test-dummy-key-never-written';

  globalThis.fetch = async () =>
    new Response(
      JSON.stringify({
        error: {
          code: 404,
          status: 'NOT_FOUND',
          message: 'Model not found for this account.',
        },
      }),
      { status: 404, headers: { 'Content-Type': 'application/json' } }
    );

  try {
    const { req, res, getText } = createMockReqRes('POST', {
      eventType: 'Corporate Summit',
      date: '2099-05-20',
      budgetInr: 100000,
      guests: 50,
    });

    await handler(req, res);
    const events = getText()
      .trim()
      .split('\n')
      .map((line) => JSON.parse(line));
    const errEvent = events.find((e) => e.type === 'error');
    assert.ok(errEvent, 'Expected streamed error event');
    assert.equal(errEvent.status, 404);
    assert.match(errEvent.error, /HTTP 404/);
    assert.match(errEvent.error, /Model not found for this account/);
  } finally {
    globalThis.fetch = prevFetch;
    if (prevKey === undefined) {
      delete process.env.GEMINI_API_KEY;
    } else {
      process.env.GEMINI_API_KEY = prevKey;
    }
  }
});
