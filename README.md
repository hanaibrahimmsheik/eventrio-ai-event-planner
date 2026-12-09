# Eventrio

AI Event Planner web app powered by three collaborating Gemini agents (**Mastermind**, **Workhorse**, and **Devil's Advocate**) with deterministic code-level checks, live activity streaming, and a mobile-first UI.

## How It Works

1. **Mastermind**: Breaks the event brief into ordered steps and assigns them to the Workhorse.
2. **Workhorse**: Produces a time-slotted schedule, an INR budget breakdown, and a preparation checklist.
3. **Devil's Advocate**: Audits the plan for overspending, clashing times, forgotten items, and unrealistic assumptions, sending issues back to Workhorse to fix (max 2 revision rounds).
4. **Code-Level Checks**: Verifies in code (not LLM) that the date is a valid future date, schedule slots do not overlap, and budget categories sum **exactly** to the total INR budget.

## How to Run Locally

1. **Install dependencies**
   ```bash
   npm install
   ```

2. **Configure your Gemini API key**

   Copy `.env.example` to `.env` and add your real key:
   ```bash
   cp .env.example .env
   ```

   Edit `.env`:
   ```env
   GEMINI_API_KEY=your_real_gemini_api_key
   ```

   *(Never commit `.env`. All Gemini calls run through `/api/plan` on the server so your key is never exposed in the browser.)*

3. **Start the development server**
   ```bash
   npm run dev
   ```

   Open the local URL printed by Vite (e.g. `http://localhost:5173`). Vite serves both the React app and the `/api/plan` serverless function locally.

4. **Run tests and production build**
   ```bash
   npm test
   npm run build
   ```

## Deploying to Vercel

1. Push the project (excluding `.env`, `node_modules`, and `dist`) or run `vercel`.
2. Set `GEMINI_API_KEY` in your Vercel Project Environment Variables.
3. Vercel automatically deploys the Vite frontend and `api/plan.js` at `/api/plan`.