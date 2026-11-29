# CareCycle — Personal Treatment & Daily Care Reminder

CareCycle is a responsive, full-stack web application designed to help users track daily treatments, medications, lotions, and conditional hair-care routines with independent countdown timers, reminders, and completion history.

> **Disclaimer:** Initial sample tasks and timer durations in CareCycle are user-configurable placeholders, not medical advice or recommendations.

---

## Features

- **Daily Dashboard**: Greeting, current date, completion percentage, progress bar, next reminder time, Daily Treatment & Hair-Care checklists, and Upcoming / Missed / Completed status panels.
- **Unique Shampoo Date Strip**: 7-day strip with colored circles for Shampoo days, neutral circles for Normal days, an upward `Today` arrow, and instant updates from your **Shampoo Start Date** (alternate days by default, or flexible weekly/daily modes).
- **Smart Conditional Hair-Care Scheduling**:
  - **Shampoo** appears on scheduled shampoo mornings.
  - **Overnight Lotion** appears automatically on the night *before* a scheduled shampoo day.
  - **Daily Care Lotion** appears daily after your morning bath.
  - **Dandrid Hair Lotion** appears *only* on the night of a day when **Shampoo** has been marked completed (never auto-completed).
- **Mini Adjustable Timers**: Every lotion card has an independent `MM:SS` countdown timer with Start, Pause, Resume, Reset, Minutes/Seconds adjustment, tab-inactivity accuracy (`Date.now()` timestamps), chime alerts, and separate task completion.
- **Task Management (`My Routine`)**: Add, edit, enable/disable, filter (`All`, `Pending`, `Completed`, `Disabled`), and delete tasks.
- **Reminders & Notifications**: Permission-first browser notifications, in-app reminder toast fallback, snooze support, and Service Worker (`public/sw.js`) + optional Web Push when configured on the backend.
- **History & Analytics (`History`)**: Truthful daily completion records, 7-day bar chart, monthly calendar, weekly/monthly completion percentages, and streak counter (never fabricates missing days).
- **Accounts, Sync & Backup (`Settings`)**: Offline-first `localStorage` mode, optional account registration/login with SQLite persistence (`node:sqlite`), strict per-user data isolation, automatic cloud sync, and manual `.json` backup export/restore.

---

## Tech Stack

- **Frontend**: React 19, Vite, plain CSS (white & soft green design system), Lucide Icons
- **Backend**: Node.js 22+, Express, `node:sqlite` (built-in SQLite), `web-push`
- **Testing**: Vitest, React Testing Library, `jsdom`

---

## Prerequisites

- **Node.js `>= 22.0.0`** (required for built-in `node:sqlite`)
- **npm** (`>= 10`)

Verify your versions:
```bash
node -v
npm -v
```

---

## Installation & Local Setup

1. **Clone the repository**:
   ```bash
   git clone https://github.com/MudeDineshNaik/CareCycle.git
   cd CareCycle
   ```

2. **Install dependencies**:
   ```bash
   npm install
   ```

3. **Configure environment variables**:
   ```bash
   cp .env.example .env
   ```
   Open `.env` and set a strong secret for `AUTH_SECRET`:
   ```env
   PORT=3001
   AUTH_SECRET=replace-with-a-long-random-secret
   DATABASE_PATH=./server/data/carecycle.db
   CORS_ORIGIN=*
   ```

4. *(Optional)* **Enable closed-browser Web Push notifications**:
   Generate VAPID keys once:
   ```bash
   npx web-push generate-vapid-keys
   ```
   Paste the output into `.env`:
   ```env
   VAPID_PUBLIC_KEY=your-generated-public-key
   VAPID_PRIVATE_KEY=your-generated-private-key
   VAPID_SUBJECT=mailto:your-email@example.com
   ```
   > Never commit `.env` or expose `AUTH_SECRET` / `VAPID_PRIVATE_KEY` in frontend code.

---

## Running Locally

### Development Mode (Frontend + Backend)
Run the backend API server in one terminal:
```bash
npm run server
```
Run the Vite frontend dev server in a second terminal:
```bash
npm run dev
```
Open **http://localhost:5173/** in your browser (Vite proxies `/api/*` requests to `http://localhost:3001`).

### Automated Tests
Run all frontend and backend automated tests:
```bash
npm test
```

### Production Build & Local Production Preview
Build the React app into `dist/` and serve the full-stack production app from Express:
```bash
npm run build
npm start
```
Then open **http://localhost:3001/**.

---

## Deploying to Production (100% Free)

### Option A: Vercel (Recommended — Free Hobby Plan, No Credit Card)
1. Sign in to [Vercel](https://vercel.com) using your GitHub account.
2. Click **Add New... → Project** and import **`MudeDineshNaik/CareCycle`**.
3. Vercel automatically detects `vercel.json` (`npm run build` → `dist/`, `/api/*` → `api/index.js`).
   - Open **Settings → General → Node.js Version** and select **22.x** (required for `node:sqlite`).
   - Open **Environment Variables** and add:
     - `AUTH_SECRET`: any long random secret string (at least 32 characters).
   - *(Optional)* Add `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`, and `VAPID_SUBJECT` if testing Web Push.
4. Click **Deploy**. In ~1 minute, Vercel gives you a live `https://<your-app>.vercel.app` public URL!

> **Note about Vercel Free Tier Storage:** CareCycle stores your daily routine, timers, completions, history, and settings reliably in your browser (`localStorage`) plus downloadable `.json` backups (`Settings → Export Backup`). Because Vercel's serverless `/api/*` functions use temporary `/tmp` storage and sleep when idle, SQLite data inside `/tmp/carecycle.db` is temporary across serverless restarts and closed-browser 1-minute push loops require an always-on server or external database.

### Option B: Render (Free Plan via `render.yaml`)
1. Sign in to [Render](https://render.com) → **New + → Blueprint** and connect `MudeDineshNaik/CareCycle`.
2. `render.yaml` uses `plan: free` (no paid disk). For permanent multi-device cloud SQLite storage across restarts, attach a persistent disk or run via Docker on a VPS.

### Option B: Docker (Railway, Fly.io, or VPS)
Build and run the included `Dockerfile`:
```bash
docker build -t carecycle .
docker run -p 3001:3001 \
  -e AUTH_SECRET="your-strong-random-secret" \
  -v carecycle_data:/app/server/data \
  carecycle
```

---

## Using the Public URL

- Open your deployed `https://...` URL on desktop or mobile (HTTPS is automatically provided by Render/Railway and is required by browsers for Service Worker Web Push notifications).
- Use CareCycle immediately in **offline browser mode**, or open **Settings → Account, Cloud Sync & Backup** to create an account and sync your routine and history across your phone and computer.
- On mobile (iOS Safari / Android Chrome), use **Add to Home Screen** to launch CareCycle like a native mobile app.

