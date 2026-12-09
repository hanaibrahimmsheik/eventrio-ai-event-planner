<p align="center">
  <img src="logo.svg" alt="Eventrio logo" width="110" />
</p><h1 align="center">🎉 Eventrio</h1><p align="center">
  <strong>An AI-powered event planner where three Gemini agents plan, build, and challenge your event plan.</strong>
</p><p align="center">
  <a href="https://eventrio-ai-event-planner-lkk609wmm-hanaibrahimmsheik.vercel.app/">🚀 Live Demo</a> ·
  <a href="https://github.com/hanaibrahimmsheik/eventrio-ai-event-planner">💻 GitHub Repository</a> ·
  <a href="https://www.linkedin.com/feed/update/urn:li:activity:7536353765294022657/">🔗 LinkedIn</a>
</p>---

💡 About Eventrio

Eventrio is an AI-powered event planning web application designed to make organizing events easier and more structured.

Instead of relying on a single AI response, Eventrio uses three collaborating Gemini agents. Each agent has a different responsibility: planning the event, creating the details, and reviewing the result for potential problems.

From schedules to budgets and preparation checklists, Eventrio helps turn an event idea into an actionable plan.

🤖 How It Works

Eventrio uses three AI agents:

1. Mastermind — The Planner

- Breaks down the event brief into smaller tasks.
- Organizes the planning process.

2. Workhorse — The Builder

- Creates a time-based event schedule.
- Generates an INR budget breakdown.
- Prepares an event checklist.

3. Devil's Advocate — The Reviewer

- Reviews the generated plan.
- Checks for budget issues, scheduling conflicts, missing items, and unrealistic assumptions.
- Sends identified issues back for corrections, with a maximum of two revision rounds.

✅ Code-Level Validation

Eventrio also uses deterministic code-level checks rather than relying only on AI.

These checks verify:

- Whether the event date is in the future.
- Whether schedule time slots overlap.
- Whether the budget categories add up to the total budget.

✨ Features

- Three-agent AI collaboration.
- AI-generated event schedules, budgets, and checklists.
- Review and revision workflow.
- Live agent activity updates.
- Code-level validation.
- Mobile-first user interface.
- Copyable event plans.

🛠️ Tech Stack

- Frontend: React, Vite, Tailwind CSS
- AI: Google Gemini API
- Backend: Vercel serverless API
- Development: Google Antigravity
- Deployment: Vercel

🚀 Run Locally

Prerequisites

- Node.js
- npm
- Google Gemini API key

1. Clone the repository

git clone https://github.com/hanaibrahimmsheik/eventrio-ai-event-planner.git
cd eventrio-ai-event-planner

2. Install dependencies

npm install

3. Configure your API key

Copy ".env.example" to ".env" and add your Gemini API key:

GEMINI_API_KEY=your_real_gemini_api_key

Important: Never commit your ".env" file or expose your API key publicly.

4. Start the development server

npm run dev

Open the local URL displayed in your terminal.

5. Run tests and build

npm test
npm run build

🌐 Deployment

Eventrio is deployed using Vercel.

Live application:
https://eventrio-ai-event-planner-lkk609wmm-hanaibrahimmsheik.vercel.app/

The Gemini API key should be configured through the Vercel project's environment variables.

🏆 Built For

PromptWars × Syntax Squad — Hack2skill
9 December 2026

👩‍💻 Created By

Hana Sheik

Built as a solo hackathon project, exploring multi-agent AI collaboration and practical event planning.

---

<p align="center">
  Made with 💙 and AI
</p>
