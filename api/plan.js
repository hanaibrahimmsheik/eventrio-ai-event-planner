/**
 * Vercel-style Serverless Function: POST /api/plan
 * Streams NDJSON events as Mastermind, Workhorse, and Devil's Advocate collaborate,
 * enforcing deterministic code-level checks and a max of 2 revision rounds.
 */

import { runMastermind, runWorkhorse, runDevilsAdvocate } from './_lib/agents.js';
import {
  validateEventInput,
  validatePlanOutput,
  reconcileBudgetExact,
} from './_lib/validators.js';

const MAX_REVISION_ROUNDS = 2;

async function readJsonBody(req) {
  if (req.body && typeof req.body === 'object') {
    return req.body;
  }
  if (typeof req.body === 'string' && req.body.trim()) {
    return JSON.parse(req.body);
  }

  const chunks = [];
  for await (const chunk of req) {
    chunks.push(typeof chunk === 'string' ? Buffer.from(chunk) : chunk);
  }
  const raw = Buffer.concat(chunks).toString('utf8').trim();
  if (!raw) return {};
  return JSON.parse(raw);
}

function sendJson(res, statusCode, payload) {
  res.statusCode = statusCode;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.end(JSON.stringify(payload));
}

function writeStreamEvent(res, event) {
  res.write(`${JSON.stringify({ ...event, timestamp: new Date().toISOString() })}\n`);
}

function normalizeChecklist(checklist) {
  if (!Array.isArray(checklist)) return [];
  return checklist.map((item, idx) => ({
    id: typeof item?.id === 'string' && item.id.trim() ? item.id.trim() : `CHK-${idx + 1}`,
    task: typeof item?.task === 'string' ? item.task.trim() : 'Untitled task',
    category: typeof item?.category === 'string' && item.category.trim() ? item.category.trim() : 'General',
    priority: ['high', 'medium', 'low'].includes(item?.priority) ? item.priority : 'medium',
    dueTiming: typeof item?.dueTiming === 'string' && item.dueTiming.trim() ? item.dueTiming.trim() : 'Before event',
  }));
}

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return sendJson(res, 405, { error: 'Method not allowed. Use POST.' });
  }

  let body;
  try {
    body = await readJsonBody(req);
  } catch {
    return sendJson(res, 400, { error: 'Invalid JSON request body.' });
  }

  const inputCheck = validateEventInput(body);
  if (!inputCheck.valid) {
    return sendJson(res, 400, {
      error: inputCheck.errors[0],
      errors: inputCheck.errors,
    });
  }

  if (!process.env.GEMINI_API_KEY?.trim()) {
    const msg = 'GEMINI_API_KEY is not configured. Add it to your .env file (never commit .env).';
    console.error(`[Eventrio /api/plan] HTTP 500: ${msg}`);
    return sendJson(res, 500, {
      status: 500,
      error: msg,
    });
  }

  const eventDetails = inputCheck.normalized;

  res.statusCode = 200;
  res.setHeader('Content-Type', 'application/x-ndjson; charset=utf-8');
  res.setHeader('Cache-Control', 'no-cache, no-transform');
  res.setHeader('X-Accel-Buffering', 'no');
  if (typeof res.flushHeaders === 'function') {
    res.flushHeaders();
  }

  try {
    writeStreamEvent(res, {
      type: 'activity',
      agent: 'Code Check',
      phase: 'Input Validation',
      status: 'done',
      message: `Verified valid future date (${eventDetails.date}), ₹${eventDetails.budgetInr.toLocaleString('en-IN')} INR budget, and ${eventDetails.guests} guests.`,
    });

    // 1. Mastermind
    writeStreamEvent(res, {
      type: 'activity',
      agent: 'Mastermind',
      phase: 'Task Breakdown',
      status: 'working',
      message: `Analyzing ${eventDetails.eventType} requirements and assigning planning steps to Workhorse...`,
    });

    const mastermindPlan = await runMastermind(eventDetails);

    writeStreamEvent(res, {
      type: 'activity',
      agent: 'Mastermind',
      phase: 'Task Breakdown',
      status: 'done',
      message: `${mastermindPlan.strategySummary} (${mastermindPlan.steps.length} steps assigned to Workhorse.)`,
      detail: mastermindPlan,
    });

    // 2. Workhorse Initial Draft
    writeStreamEvent(res, {
      type: 'activity',
      agent: 'Workhorse',
      phase: 'Initial Plan',
      status: 'working',
      message: 'Drafting non-overlapping time slots, exact INR budget allocation, and preparation checklist...',
    });

    let currentPlan = await runWorkhorse({
      eventDetails,
      mastermindPlan,
      round: 0,
    });

    let validation = validatePlanOutput(currentPlan, eventDetails.budgetInr);

    writeStreamEvent(res, {
      type: 'activity',
      agent: 'Workhorse',
      phase: 'Initial Plan',
      status: 'done',
      message: `${currentPlan.executionSummary} (${validation.valid ? 'Code checks passed' : `${validation.errors.length} code check issue(s) flagged for review`}.)`,
    });

    const trackedIssues = [];
    let revisionRoundsUsed = 0;

    // 3. Devil's Advocate <-> Workhorse Loop (Max 2 revision rounds)
    for (let reviewRound = 1; reviewRound <= MAX_REVISION_ROUNDS; reviewRound++) {
      writeStreamEvent(res, {
        type: 'activity',
        agent: "Devil's Advocate",
        phase: `Audit Round ${reviewRound}`,
        status: 'working',
        message: 'Auditing schedule overlaps, per-guest INR spending, forgotten essentials, and logistics assumptions...',
      });

      const review = await runDevilsAdvocate({
        eventDetails,
        mastermindPlan,
        workhorsePlan: currentPlan,
        codeValidationErrors: validation.errors,
        round: reviewRound,
      });

      const roundIssues = (Array.isArray(review.issues) ? review.issues : []).map((issue, idx) => ({
        id: issue.id || `DA-R${reviewRound}-${idx + 1}`,
        round: reviewRound,
        category: issue.category || 'forgotten_items',
        severity: issue.severity || 'medium',
        title: issue.title || 'Plan issue',
        description: issue.description || '',
        recommendedFix: issue.recommendedFix || '',
        status: 'open',
        fixApplied: '',
      }));

      const hasActionableSeverity = roundIssues.some(
        (i) => i.severity === 'high' || i.severity === 'medium'
      );
      const shouldRevise =
        review.verdict === 'needs_revision' || !validation.valid || hasActionableSeverity;

      if (!shouldRevise) {
        for (const item of roundIssues) {
          item.status = 'noted';
          trackedIssues.push(item);
        }
        writeStreamEvent(res, {
          type: 'issues',
          issues: trackedIssues,
        });
        writeStreamEvent(res, {
          type: 'activity',
          agent: "Devil's Advocate",
          phase: `Audit Round ${reviewRound}`,
          status: 'done',
          message: `Approved: ${review.reviewSummary}`,
        });
        break;
      }

      for (const item of roundIssues) {
        trackedIssues.push(item);
      }

      writeStreamEvent(res, {
        type: 'issues',
        issues: trackedIssues,
      });

      writeStreamEvent(res, {
        type: 'activity',
        agent: "Devil's Advocate",
        phase: `Audit Round ${reviewRound}`,
        status: 'done',
        message: `Flagged ${roundIssues.length} issue(s) for Workhorse to fix: ${review.reviewSummary}`,
      });

      // Workhorse revision pass
      revisionRoundsUsed = reviewRound;
      writeStreamEvent(res, {
        type: 'activity',
        agent: 'Workhorse',
        phase: `Revision ${reviewRound}/${MAX_REVISION_ROUNDS}`,
        status: 'working',
        message: `Fixing ${roundIssues.length} audit issue(s)${validation.errors.length ? ' and code validation errors' : ''}...`,
      });

      currentPlan = await runWorkhorse({
        eventDetails,
        mastermindPlan,
        previousPlan: currentPlan,
        issuesToFix: roundIssues,
        codeValidationErrors: validation.errors,
        round: reviewRound,
      });

      validation = validatePlanOutput(currentPlan, eventDetails.budgetInr);

      const resolutionMap = new Map(
        (Array.isArray(currentPlan.resolutions) ? currentPlan.resolutions : []).map((r) => [
          String(r.issueId || '').trim(),
          String(r.fixApplied || '').trim(),
        ])
      );

      for (const item of roundIssues) {
        const matchedFix = resolutionMap.get(item.id);
        item.status = 'fixed';
        item.fixApplied =
          matchedFix || currentPlan.executionSummary || 'Updated schedule, budget, and checklist in revision pass.';
      }

      writeStreamEvent(res, {
        type: 'issues',
        issues: trackedIssues,
      });

      writeStreamEvent(res, {
        type: 'activity',
        agent: 'Workhorse',
        phase: `Revision ${reviewRound}/${MAX_REVISION_ROUNDS}`,
        status: 'done',
        message: `${currentPlan.executionSummary} (${validation.valid ? 'All code checks passed' : `${validation.errors.length} code check(s) remaining`}.)`,
      });
    }

    // Final deterministic code-level enforcement
    let budgetReconciled = false;
    if (!validation.budgetCheck.valid) {
      const reconciled = reconcileBudgetExact(currentPlan.budget, eventDetails.budgetInr);
      currentPlan = {
        ...currentPlan,
        budget: reconciled.reconciled,
      };
      budgetReconciled = reconciled.adjusted;
    }

    validation = validatePlanOutput(currentPlan, eventDetails.budgetInr);

    if (!validation.scheduleCheck.valid) {
      writeStreamEvent(res, {
        type: 'error',
        error: `Schedule failed code-level overlap validation after ${revisionRoundsUsed} revision rounds: ${validation.scheduleCheck.errors[0]}`,
      });
      res.end();
      return;
    }

    if (!validation.budgetCheck.valid) {
      writeStreamEvent(res, {
        type: 'error',
        error: `Budget failed code-level sum validation: ${validation.budgetCheck.errors[0]}`,
      });
      res.end();
      return;
    }

    const finalPlan = {
      executionSummary: currentPlan.executionSummary,
      schedule: validation.scheduleCheck.sortedSchedule,
      budget: currentPlan.budget,
      checklist: normalizeChecklist(currentPlan.checklist),
    };

    writeStreamEvent(res, {
      type: 'activity',
      agent: 'Code Check',
      phase: 'Final Verification',
      status: 'done',
      message: `Passed all code checks: future date (${eventDetails.date}), ${finalPlan.schedule.length} non-overlapping time slots, and budget sum exact at ₹${eventDetails.budgetInr.toLocaleString('en-IN')}${budgetReconciled ? ' (exact rupee remainder reconciled)' : ''}.`,
    });

    writeStreamEvent(res, {
      type: 'result',
      data: {
        event: eventDetails,
        mastermind: mastermindPlan,
        plan: finalPlan,
        issues: trackedIssues,
        revisionRoundsUsed,
        codeChecks: {
          futureDateValid: true,
          noOverlappingSlots: true,
          exactBudgetMatch: true,
          totalBudgetInr: eventDetails.budgetInr,
          budgetReconciled,
        },
      },
    });

    res.end();
  } catch (err) {
    const status = err?.geminiStatus || err?.statusCode || 500;
    const message =
      err?.message || 'An unexpected error occurred while orchestrating the event plan.';
    console.error(`[Eventrio /api/plan] Failed (HTTP ${status}): ${message}`);
    writeStreamEvent(res, {
      type: 'error',
      status,
      error: message,
    });
    res.end();
  }
}
