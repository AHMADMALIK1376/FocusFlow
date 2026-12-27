<div align="center">

<img src="frontend/public/logo192.png" alt="FocusFlow logo" width="96" height="96" />

# FocusFlow

**A study companion for students that keeps your subjects, classes, exams, grades and reminders in one place.**

Scan your timetable or date sheet, and FocusFlow tells you when your next class is, which exam is coming up, what your GPA looks like, and whether you've handed in that assignment.

![React](https://img.shields.io/badge/React-19-61DAFB?logo=react&logoColor=white)
![Node.js](https://img.shields.io/badge/Node.js-Express-339933?logo=node.js&logoColor=white)
![PostgreSQL](https://img.shields.io/badge/PostgreSQL-Supabase-4169E1?logo=postgresql&logoColor=white)
![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-3-06B6D4?logo=tailwindcss&logoColor=white)
![PWA](https://img.shields.io/badge/PWA-installable-5A0FC8?logo=pwa&logoColor=white)
[![CI](https://github.com/AHMADMALIK1376/FocusFlow/actions/workflows/ci.yml/badge.svg)](https://github.com/AHMADMALIK1376/FocusFlow/actions/workflows/ci.yml)

</div>

---

## Contents

- [What is FocusFlow?](#what-is-focusflow)
- [Features](#features)
- [Tech stack](#tech-stack)
- [How it fits together](#how-it-fits-together)
- [Project structure](#project-structure)
- [Getting started](#getting-started)
- [Environment variables](#environment-variables)
- [Backend scripts](#backend-scripts)
- [Running the tests](#running-the-tests)
- [API overview](#api-overview)
- [How the scanner works](#how-the-scanner-works)
- [How reminders work](#how-reminders-work)
- [Security](#security)
- [Deployment](#deployment)
- [Design system](#design-system)
- [Project docs](#project-docs)
- [Roadmap](#roadmap)
- [Author](#author)

---

## What is FocusFlow?

FocusFlow started as a general productivity app and has been rebuilt around **students** at school, college and university. Everything is organised around your **subjects**. A subject ties together its class times, attendance, grades, exams, assignments, notes and flashcards.

All data is saved per account in a PostgreSQL database, so it's the same on your phone and your laptop. The app installs on a phone as a **Progressive Web App (PWA)**, so you don't need the Play Store, and it can send reminder pop-ups even when it's closed. There is also an **Android app** (`mobile/`), with the same accounts and data, and alarms that ring over the lock screen before a class, exam or deadline.

---

## Features

### Study

| Feature | What it does |
|---|---|
| **Dashboard** | A personal home screen drawn as folders: your attendance per subject (red when a subject is at risk), the class on now, your CGPA, the attendance heatmap, today's classes (course code, credit hours and attendance on each), your daily routine as a ring with what is next, the next exam and open assignments. Your mascot sits in a folder in the sidebar. Extra widgets (habits, the assignment board and more — a few are not in v1, see below) can be switched on under it. You can keep more than one dashboard. |
| **Subjects** | Your courses on a floating **3D Rubik's cube**: each face is one subject, with the code and name in the centre block and the teacher, room, class times, credits and attendance on the blocks around it. It tumbles slowly, scrambles and solves itself, and you can spin it by dragging; tap a subject's centre to open it. A **week timeline** shows each class as a coloured pill by time of day. A **Cube | Table** switch lets each student use the original periodic-table view instead; the choice is saved to their account. A **Progress graph** page shows attendance and grades as an atom chart. |
| **Subject hub** (`/subjects/:id`) | One page per subject with its schedule, attendance, grades, exams, assignments and flashcards. |
| **Exams & Deadlines** | Exams, quizzes, tests, presentations, vivas, practicals and submissions, with a countdown ("3 days left"), sorted soonest first. |
| **Assignment board** (`/projects`) | A drag-and-drop To-do / Doing / Done board for assignments and group projects. |

### Track

| Feature | What it does |
|---|---|
| **Attendance** | Mark each class Present, Absent, Late or Excused, and see the attendance % for every subject. Mark **days that are different** — a holiday, a paper period, a day the university called off, or a weekend running a lost weekday's timetable — and the questions follow what actually happened. |
| **Grades / GPA / CGPA** | Add quiz, assignment, midterm, final and project marks with weights. You get a weighted percentage, letter grade and grade points per subject, then a CGPA weighted by credit hours (default 4.0 scale). |
| **Deep Work / Focus mode** | A focus timer that saves every session and keeps a history. |
| **Study-hours log** (`/time`) | *Not in v1 — see "v1 feature flags" below.* Time your study sessions by label and see where your hours go in a chart. |
| **Budget** | *Not in v1 — see "v1 feature flags" below.* Pocket-money budgeting: monthly allowance, spending by category, money left and a savings goal (default currency PKR). |

### Learn

| Feature | What it does |
|---|---|
| **Notes** | *Not in v1 — see "v1 feature flags" below.* Quick notes with simple Markdown-style formatting. |
| **Flashcards** | Decks of question-and-answer cards, which can belong to a subject, studied with **Leitner spaced repetition**. A correct answer moves a card up a box (due again in 1, 3, 7 or 14 days); a wrong answer sends it back to box 1. |

### Share

| Feature | What it does |
|---|---|
| **Room share** (`/room-share`) | Share a sheet with the people in your room: text, photos, PDFs and other files (5 MB each), flashcards and your timetable. A six-digit code and a QR code show on your screen and change every 15 seconds; others scan or type it, and you let them in. The room closes after 10 minutes, 30 minutes or an hour, and everything in it is deleted. Needs internet. |

### Plan

| Feature | What it does |
|---|---|
| **Daily Routine** | A weekly class timetable and routine view. |
| **Study streaks** (`/habits`) | Daily study habits with current and best streaks. |
| **Goals** | *Not in v1 — see "v1 feature flags" below.* Academic goals with milestone checklists and progress. |

### v1 feature flags

The mobile app's first version ships only the core study flow: Dashboard, Subjects, Grades, Exams, Flashcards, Deep Work, Routine, Attendance, Study streaks (habits) and the assignment board (kanban). **Notes, Goals, Study-hours log and Budget are built but switched off for v1** — their nav links, dashboard widgets and pages are hidden, and their API routes (`/api/notes`, `/api/goals`, `/api/study-hours`, `/api/budget`) return 404 regardless of how they're called, so there is no setting, URL or devtools call that turns one back on. The one switch is `DISABLED_FEATURES` in `backend/config/featureFlags.js` and `frontend/src/config/featureFlags.js` — edit both and redeploy to bring a feature back. See `decision.md` (2026-12-09) and `flow.md` ("Feature flags (v1)") for the detail.

### Works across the app

- **Screenshot scanner.** Take a screenshot of your university portal's timetable, date sheet, marks or assignments list. FocusFlow reads it in the browser with OCR, shows every row on an editable review screen, and then saves only what's new or changed. [More below](#how-the-scanner-works).
- **Reminders** by phone pop-up (web push), email, and optionally WhatsApp: classes, exams, deadlines, routine items, a morning digest, plus follow-up questions like *"Did you attend?"*, *"Did you submit?"* and *"How did the quiz go?"*. In the evening before a class day it can also ask *"Anything different about tomorrow?"*, so a holiday or a week of papers can be marked before it starts. You can answer straight from the notification or email. [More below](#how-reminders-work).
- **Sign in** with email and password (with email verification and password reset codes) or with **Google**.
- **Onboarding** for new accounts.
- **26 languages** to choose from in Settings, with full translations for English, Spanish, French, German, Portuguese, Arabic, Chinese, Hindi and Urdu. The others fall back to English. Right-to-left layout works for Arabic, Urdu, Persian and Hebrew.
- **Light and dark mode.**
- **Design Studio** (Settings > Appearance): ready-made palettes and custom colours for the background, brand, accent, text, logo and icons, with a live preview and a readability check. Your colours also show on the sign-in pages (this browser remembers the last student's colours), error and offline pages, charts, sign-in illustrations, reminder emails and the answer pages opened from reminder links. Every palette in the library keeps text at WCAG AA (4.5:1) and focus rings at 3:1 (the contrast table is in `decision.md`).
- **Installable PWA** with its own icons, a home-screen shortcut and a service worker for notifications.
- **12-hour times** everywhere in the interface. Data is stored as 24-hour time underneath.

---

## Tech stack

| Layer | Technology |
|---|---|
| **Frontend** | React 19 (Create React App), React Router 7, Tailwind CSS 3, Framer Motion, Recharts, dnd-kit (drag and drop), lucide-react (icons), i18next, Tesseract.js (OCR), Lottie |
| **Backend** | Node.js, Express 4, JSON Web Tokens, bcryptjs, helmet, compression, express-rate-limit, node-cron, nodemailer (Gmail), web-push (VAPID), pngjs (recolours email icons) |
| **Database** | PostgreSQL on [Supabase](https://supabase.com), through `pg` |
| **Testing** | Jest and React Testing Library (frontend), Node's built-in `node:test` runner (backend) |
| **Hosting (plan)** | Vercel (frontend), Render (backend), Supabase (database). All free tiers. |

---

## How it fits together

```mermaid
flowchart LR
    subgraph Phone["Phone or browser (PWA)"]
        UI["React app"]
        SW["Service worker<br/>(public/sw.js)"]
        OCR["Tesseract.js OCR<br/>(runs locally)"]
    end

    subgraph API["Express API (backend/)"]
        MW["Rate limiter, then sign-in check"]
        CTRL["Controllers"]
        SCHED["Reminder scheduler<br/>(every minute)"]
    end

    DB[("PostgreSQL<br/>Supabase")]
    PUSH["Web Push"]
    MAIL["Gmail (SMTP)"]
    WA["WhatsApp<br/>(CallMeBot, optional)"]

    UI -- "fetch /api/* (same address, sign-in cookie)" --> MW --> CTRL --> DB
    OCR -. "scanned text" .-> UI
    SCHED --> DB
    SCHED --> PUSH --> SW
    SCHED --> MAIL
    SCHED --> WA
```

1. The React app calls the API through `frontend/src/services/api.js`. It calls `/api` on the app's own address, and the browser attaches the sign-in (an HttpOnly cookie, `ff_session`) by itself; the file adds the `X-Requested-With: FocusFlow` header the server asks for on every change. If the server says the sign-in is expired or the account no longer exists, it signs the user out.
2. Each request goes through the rate limiter, then `middleware/auth.js` (which checks the token and that the user still exists), then a controller, which runs SQL against Postgres.
3. Once a minute, `services/notificationScheduler.js` works out which reminders are due in each user's own timezone and sends them by push, email or WhatsApp.

For a step-by-step walkthrough of the code paths, see [`flow.md`](flow.md).

---

## Project structure

```
FocusFlow/
├── backend/                     Node + Express API
│   ├── server.js                Entry point: env checks, middleware, routes, scheduler
│   ├── config/
│   │   ├── database.js          Postgres pool (plus a layer that accepts the older Oracle-style SQL)
│   │   └── postgres-init.sql    Full database schema
│   ├── controllers/             One file per feature (subjects, exams, grades, ...)
│   ├── routes/                  Express routers, mounted under /api/*
│   ├── middleware/              auth.js (JWT), rateLimiters.js, errorHandler.js
│   ├── services/                Reminder scheduler, push/email/WhatsApp delivery, email templates and queue
│   ├── utils/                   Pure logic: gpa.js, srs.js (flashcards), reminders.js
│   ├── scripts/                 Database setup, seeding, previews and diagnostics
│   └── assets/                  Logo and line-icon PNGs used in emails
│
├── frontend/                    React app (Create React App)
│   ├── public/                  index.html, manifest.json, sw.js (service worker), icons
│   ├── scripts/                 Python helpers that generate the logo and icon art
│   └── src/
│       ├── App.js               Providers and routes
│       ├── Pages/               One component per screen
│       ├── components/          Layout, dashboard widgets, subjects, charts, UI kit
│       ├── features/            Logic and hooks per feature (scanner, grades, exams, ...)
│       ├── services/api.js      Every API call goes through here
│       ├── design/tokens.css    Default colour tokens (the theme engine in design/theme/ overrides them)
│       ├── i18n/                Translations (locales/*.json)
│       └── preferences/         Dashboard layouts and user preferences
│
├── mobile/                      Android app (React Native, Expo). Shares the study rules in frontend/src
│   ├── src/app/                 One file per screen (Expo Router)
│   ├── src/ui/, src/theme/      The phone design's parts, colours and type
│   ├── src/lib/, src/features/  Data, sign-in, reminders, sums, and pieces shared by screens
│   └── modules/text-reader/     Reads text in a picture, on the phone (Google ML Kit)
│
├── docs/mobile/                 Phone screen flow, and how to put the app on the Play Store
├── docs/superpowers/            Design specs and phase-by-phase implementation plans
├── decision.md                  Log of every design and code decision, with reasons
└── flow.md                      How execution moves through the code
```

---

## Getting started

### Prerequisites

- **Node.js 18 or newer** (20 LTS or later recommended) and npm
- A **PostgreSQL** database. A free [Supabase](https://supabase.com) project works and is what the app is built for. SSL is required.
- A **Gmail account with an App Password** for sending verification and reminder emails ([how to create one](https://support.google.com/accounts/answer/185833))

### 1. Clone the repository

```bash
git clone https://github.com/AHMADMALIK1376/FocusFlow.git
```

```bash
cd FocusFlow
```

### 2. Set up the backend

```bash
cd backend
```

```bash
npm install
```

Create `backend/.env` (see [Environment variables](#environment-variables) for what each one does):

```env
PORT=5555
NODE_ENV=development

# Auth: use a long random string, at least 32 characters
JWT_SECRET=replace-with-a-long-random-secret-of-32-plus-chars

# PostgreSQL (Supabase > Project Settings > Database)
PGHOST=your-project-host.supabase.co
PGPORT=5432
PGDATABASE=postgres
PGUSER=postgres
PGPASSWORD=your-database-password

# Email (Gmail + App Password)
EMAIL_USER=you@gmail.com
EMAIL_PASS=your-16-char-app-password

# Links used in emails and notifications
APP_URL=http://localhost:3000
PUBLIC_API_URL=http://localhost:5555

# Web push (optional; without these, phone pop-ups are turned off)
VAPID_PUBLIC_KEY=
VAPID_PRIVATE_KEY=
VAPID_SUBJECT=mailto:you@example.com

# Timezone used when a user hasn't picked one
DEFAULT_TZ=Asia/Karachi
```

Create the database tables (safe to run more than once):

```bash
node scripts/run-init.js
```

Start the API in development mode (restarts on file changes):

```bash
npm run dev
```

You should see `FocusFlow Backend running on port 5555`. Check it at <http://localhost:5555/api/health>.

### 3. Set up the frontend

In a second terminal:

```bash
cd frontend
```

```bash
npm install
```

> `frontend/.npmrc` sets `legacy-peer-deps=true`, so a plain `npm install` works with React 19.

The app calls `/api` on its own address, and the dev server passes it on to the backend on port 5555 (the `proxy` setting in `frontend/package.json`), so there is nothing to configure. Start the backend first.

Start the app:

```bash
npm start
```

Then open <http://localhost:3000>, create an account and verify it with the code sent by email.

> **Tip:** if the verification email doesn't arrive while you're developing, `node scripts/get-code.js you@example.com` (run in `backend/`) prints the current code from the database.

### 4. (Optional) Turn on phone notifications

Generate a VAPID key pair once:

```bash
npx web-push generate-vapid-keys
```

Put the two keys in `backend/.env` as `VAPID_PUBLIC_KEY` and `VAPID_PRIVATE_KEY`, then restart the backend. In the app, open **Settings > Reminders** and allow notifications. On Android, install the app with **Add to Home screen** for the most reliable pop-ups.

### 5. (Optional) Google sign-in

The Google button uses the OAuth client ID set in `frontend/src/Pages/Authpage.js`. To use your own, create an OAuth client in the [Google Cloud Console](https://console.cloud.google.com/apis/credentials), add your app's address (for example `http://localhost:3000`) to its authorised JavaScript origins, and replace the `client_id` value.

---

## Environment variables

### Backend (`backend/.env`)

| Variable | Required | Purpose |
|---|:---:|---|
| `JWT_SECRET` | Yes | Signs the sign-in. Use at least 32 characters; the server warns if it's shorter. |
| `PGHOST` | Yes | Postgres host |
| `PGUSER` | Yes | Postgres user |
| `PGPASSWORD` | Yes | Postgres password |
| `HOLIDAY_FEED_URL` | No | Public holiday iCalendar feed. Only set it if the built-in Pakistan feeds stop working — `node backend/scripts/check-holiday-feed.js` says which one does. |
| `PGPORT` | No | Defaults to `5432` |
| `PGDATABASE` | No | Defaults to `postgres` |
| `EMAIL_USER` | Yes | Gmail address that sends emails |
| `EMAIL_PROVIDER` | In production | How email leaves the server: `smtp` (default, fine on your own computer), `gmail-api` or `apps-script`. **Render's free plan blocks SMTP**, so production needs one of the other two. See [`docs/email-relay/README.md`](docs/email-relay/README.md). |
| `EMAIL_PASS` | With `smtp` | Gmail App Password (not your normal password) |
| `GMAIL_CLIENT_ID`, `GMAIL_CLIENT_SECRET`, `GMAIL_REFRESH_TOKEN` | With `gmail-api` | The Gmail API permission you grant once |
| `APPS_SCRIPT_URL`, `APPS_SCRIPT_SECRET` | With `apps-script` | The web address of your Apps Script relay and its shared secret |
| `CRON_SECRET` | Recommended in production | Private key for `/api/cron/tick` (the free keep-alive and reminder trigger) and the server's diagnostics. Unset means both are switched off. |
| `LMS_TOKEN_KEY` | To use the university LMS connection | 32 random bytes, base64 (for example `node -e "console.log(require('crypto').randomBytes(32).toString('base64'))"`). Encrypts each student's LMS key in the database. Unset means the LMS connection is switched off. Never commit it. |
| `SLOW_SQL_MS` | No | Print one line for every database query slower than this many milliseconds (for example `300`), to find what makes a page slow. Off when unset. |
| `LMS_BASE_URL` | No | The Moodle site. Defaults to `https://lms.iqra.edu.pk`. |
| `LMS_TIMEZONE` | No | Time zone for class dates from the LMS. Defaults to `Asia/Karachi`. |
| `LMS_SYNC` | No | Set to `off` to stop the 20-minute LMS refresh on this copy of the server. |
| `REMINDER_SCHEDULER` | No | Set to `off` on a copy running on your own computer, so it does not also send reminders while the real server is live. |
| `PORT` | No | API port. Defaults to `5000`, but the frontend expects `5555` locally. |
| `APP_URL` | No | Frontend address used in email links. Defaults to `http://localhost:3000`. |
| `PUBLIC_API_URL` | No | Public API address used in "answer from the email" links. Defaults to `http://localhost:5555`. |
| `VAPID_PUBLIC_KEY` / `VAPID_PRIVATE_KEY` | No | Turn on web push. Without them, push is skipped and email still works. |
| `ALLOWED_ORIGINS` | No | Extra websites allowed to call the API, comma separated. In production only these and `APP_URL` are allowed. |
| `VAPID_SUBJECT` | No | Contact for the push service, for example `mailto:you@example.com` |
| `SUPABASE_URL`, `SUPABASE_SECRET_KEY` | For files in Room share | The Supabase project address and a secret key (Project Settings, API Keys). Only on the server. Without them Room share still shares text, flashcards and timetables. Set them, then run `node scripts/migrate-room-share.js`, which also makes the private `room-share` bucket. |
| `DEFAULT_TZ` | No | Default reminder timezone. Defaults to `Asia/Karachi`. |
| `NODE_ENV` | No | `development` or `production` |

The server **refuses to start** if any required variable is missing and prints which ones.

### Frontend (`frontend/.env`)

| Variable | Purpose |
|---|---|
| `REACT_APP_API_URL` | **Leave it unset.** The app then calls `/api` on its own address, which keeps the sign-in cookie first-party. Setting it sends calls straight to another address, where the cookie is not kept. |

> Never commit `backend/.env`. It's already in `.gitignore`.

---

## Backend scripts

Run these from the `backend/` folder. All of them read `backend/.env`.

| Command | What it does |
|---|---|
| `npm start` | Starts the API (production) |
| `npm run dev` | Starts the API with nodemon (restarts on changes) |
| `npm test` | Runs the backend unit tests |
| `node scripts/run-init.js` | Creates every table in `config/postgres-init.sql` |
| `node scripts/db-status.js` | Lists the tables and their row counts |
| `node scripts/smoke-db.js` | Checks the database layer against the live database |
| `node scripts/get-code.js <email>` | Prints the current verification or reset code for an email |
| `node scripts/preview-emails.js` | Renders every email template into `backend/email-previews/{default,bold,dark}/` (three themes) so you can open them in a browser; answer pages (`page-<theme>-*.html`, in the same three themes) and WhatsApp text go in `email-previews/`. Nothing is sent. |
| `node scripts/test-email.js [to] --theme dark` | Sends a test email; with `--theme default\|bold\|dark` also a sample reminder in that theme |
| `node scripts/sync-theme-engine.js` | Refreshes the backend's copy of the app's theme engine (`services/theme/`) after the frontend one changes. A test fails when it is out of date. |
| `node scripts/seed-user.js` | Fills a demo account with sample data |
| `node scripts/reset-db.js` | **Deletes all accounts and data.** Use with care. |
| `node scripts/migrate-*.js` | Older one-off migrations kept for existing databases. A fresh database only needs `run-init.js`. |

---

## Running the tests

The same checks run automatically on GitHub for every push and pull request (`.github/workflows/ci.yml`): backend tests, frontend tests, and the production build with `CI=true`, which is how Vercel builds.

**Backend** (GPA, flashcard scheduling, reminder rules, email messages, auth, rate limiting):

```bash
cd backend
```

```bash
npm test
```

**Frontend** (scanners and parsers, timetable import, exams, grades, dashboards, UI components). Run once without watch mode:

```bash
cd frontend
```

```bash
npm test -- --watchAll=false
```

**Android app** (sums, reminders, focus timer, scanner, and that every address it calls exists on the server). `frontend` does not need to be installed:

```bash
cd mobile
```

```bash
npm ci && npm run lint && npm test
```

The scanner tests use real OCR output from university portal screenshots, stored in `src/features/scanner/__fixtures__/` and `src/features/subjects/__fixtures__/`.

---

## API overview

All routes are under `/api`. Every route except the auth routes and health checks needs the sign-in cookie, and any request that changes data also needs the header `X-Requested-With: FocusFlow` (the app adds it).

| Area | Base path | Main endpoints |
|---|---|---|
| Auth | `/api/auth` | `POST /register`, `/verify-email`, `/resend-verification`, `/login`, `/logout`, `/forgot-password`, `/verify-reset-code`, `/reset-password`, `/google`, `/delete-account`; `GET /me` |
| Subjects | `/api/subjects` | `GET /`, `POST /`, `GET /:id`, `PUT /:id`, `DELETE /:id` |
| Attendance | `/api/subject-attendance` | `GET /all`, `GET /overview`, `GET`/`POST /subjects/:subjectId`, `DELETE /records/:recordId` |
| Days that are different | `/api/calendar-overrides` | `GET /`, `POST /`, `POST /import-holidays`, `DELETE /:id` |
| Moved classes | `/api/class-moves` | `GET /`, `POST /` (answers with any clashes), `DELETE /:id` |
| Grades | `/api/grades` | `GET /`, `POST /`, `GET /gpa`, `PUT /:id`, `DELETE /:id` |
| Exams & deadlines | `/api/exams` | `GET /`, `POST /`, `PUT /:id`, `PUT /:id/toggle`, `DELETE /:id` |
| Assignments | `/api/assignments` | `GET /`, `POST /`, `PUT /:id`, `PUT /:id/move`, `DELETE /:id` |
| Flashcards | `/api/flashcards` | `GET`/`POST /decks`, `GET`/`DELETE /decks/:id`, `POST /decks/:id/cards`, `PUT`/`DELETE /cards/:cardId`, `POST /cards/:cardId/review` |
| Notes *(not in v1 — 404s)* | `/api/notes` | `GET /`, `POST /`, `PUT /:id`, `DELETE /:id` |
| Goals *(not in v1 — 404s)* | `/api/goals` | `GET /`, `POST /`, `PUT /:id`, `DELETE /:id`, `POST /:id/milestones`, `PUT /milestones/:milestoneId/toggle`, `DELETE /milestones/:milestoneId` |
| Habits | `/api/habits` | `GET /`, `POST /`, `POST /:id/toggle`, `PUT /:id`, `DELETE /:id` |
| Routine | `/api/routines` | `GET /`, `GET /today`, `POST /`, `PUT /:id`, `POST /:routineId/complete`, `DELETE /:routineId` |
| Focus sessions | `/api/focus` | `GET /sessions`, `GET /sessions/:sessionId`, `POST /sessions`, `DELETE /sessions/:sessionId` |
| Study hours *(not in v1 — 404s)* | `/api/study-hours` | `GET /`, `POST /`, `DELETE /:id` |
| Budget *(not in v1 — 404s)* | `/api/budget` | `GET /`, `POST /entries`, `DELETE /entries/:id`, `PUT /settings` |
| Dashboard | `/api/dashboard` | `GET /complete`, `GET /stats` |
| Reminders | `/api/notify` | `GET`/`PUT /settings`, `POST /subscribe`, `POST /unsubscribe`, `POST /test`, `GET`/`POST /answer` |
| Health | `/api/health` | `GET /api/health`, `GET /api/health/detailed` (database, connection pool and email queue status) |

### Database

The schema lives in [`backend/config/postgres-init.sql`](backend/config/postgres-init.sql). The main tables are:

- **Accounts:** `USERS`, `USER_STATS`
- **Subjects:** `SUBJECTS`, `SUBJECT_SCHEDULE` (class times), `SUBJECT_ATTENDANCE`
- **Academic work:** `GRADES`, `EXAMS_DEADLINES`, `ASSIGNMENTS`, `NOTES`, `FLASHCARD_DECKS`, `FLASHCARDS`
- **Personal planning:** `GOALS`, `GOAL_MILESTONES`, `HABITS`, `HABIT_LOG`, `DAILY_ROUTINE`, `FOCUS_SESSIONS`, `STUDY_HOURS`, `BUDGET_ENTRIES`, `BUDGET_SETTINGS`
- **Reminders:** `NOTIFICATION_SETTINGS`, `PUSH_SUBSCRIPTIONS`, `NOTIFICATION_LOG`, `CALENDAR_OVERRIDES` (holidays, paper periods, swapped days), `CLASS_MOVES`

Every user-owned table links to `USERS` with `ON DELETE CASCADE`, so deleting an account removes all of its data.

---

## How the scanner works

The scanner is used on the Subjects, Daily Routine, Exams, Grades and Assignments pages. It's rule-based and runs **entirely in the browser**. Nothing is sent to an AI service, it costs nothing, and it works offline once loaded.

1. **Read.** A screenshot is enlarged about 2x, turned greyscale, and read by Tesseract.js. You can also paste text instead.
2. **Parse.** A parser for that page type picks out dates, times, course codes, rooms, teachers, marks and exam types (quiz, test, midterm, final, presentation, viva, practical, project, assignment).
3. **Keep everything.** Text in a row that isn't a recognised field goes into that item's **Notes**. Lines that couldn't be used at all are listed on the review screen, so nothing is silently dropped.
4. **Compare.** `reconcile.js` compares the scan with what's already saved and marks each row as **new**, **changed** (showing which fields changed) or **same**. If fewer than half of the rows match, it asks whether you want to replace your old data.
5. **Review and save.** Every row can be edited before saving. Then only new and changed items are written.

It also handles common OCR mistakes. For example, a misread course code is matched to the right subject by name, a lab is never merged with its theory course, a missing teacher is saved as "TBA", and a scanned "TBA" never overwrites a real name.

---

## How reminders work

Once a minute, `services/notificationScheduler.js` loads each verified user's data and asks `utils/reminders.js` what is due in that user's own timezone. `NOTIFICATION_LOG` makes sure each reminder is sent only once, and reminders missed while the server was asleep or busy are still sent as soon as it is back, up to the moment the event starts, with the real time left in the wording. A failed send is retried on the next pass.

| Reminder | When (default) |
|---|---|
| Morning digest | 07:00 |
| Class starting | 60 minutes before |
| Exam, quiz or deadline (when it has a time) | 60 minutes before |
| Daily routine item | 60 minutes before |
| "Did you attend?" | When a class ends |
| "Did you submit?" | 3 hours before a deadline |
| "How did the quiz go?" (asks for marks) | 20 minutes after it ends |

Every timing and channel can be changed in **Settings > Reminders**, and some can be set per subject. Each kind of push notification has its own banner image and vibration pattern, so you can tell what it is from the buzz alone. Answers to "Did you attend?" or "Did you submit?" can be given from the notification buttons or the email links, and they're saved without opening the app.

**Channels:**

- **Web push:** free, needs VAPID keys and notification permission.
- **Email:** through Gmail, using a send queue. It leaves the server over HTTPS (Apps Script or the Gmail API) because Render's free plan blocks SMTP; see [`docs/email-relay/README.md`](docs/email-relay/README.md). **Settings > Reminders > Is it working?** shows the state and has a "Send test email" button.
- **WhatsApp:** optional, through CallMeBot's free personal API. Each user adds their own phone number and API key in Settings.

---

## Security

- Passwords are hashed with **bcrypt**.
- The sign-in is an **HttpOnly, Secure, SameSite=Lax cookie** (`ff_session`). Scripts on the page cannot read it, and it lasts 20 days, renewed whenever you use the app. Requests that change data must also carry `X-Requested-With: FocusFlow`, which other websites cannot add, so they cannot ride on a student's cookie.
- A cookie and privacy notice is shown on the first visit (`/privacy` explains everything). Google's sign-in script is loaded only if the student allows it.
- Accounts must be **verified by email code** before use. Password reset also uses an emailed code.
- **Deleted accounts are signed out.** After checking the token, the API confirms the user still exists (cached for 60 seconds). The app clears the saved login if the user is gone. A short database outage doesn't sign anyone out.
- **Rate limiting** (`middleware/rateLimiters.js`), counted per real client IP (`trust proxy` is set for Render):

  | What | Limit |
  |---|---|
  | Whole API | 2000 requests per 15 min |
  | Failed login attempts | 10 per 15 min |
  | Emails sent (sign-up, resend, forgot password) | 8 per 15 min |
  | Code guesses (verify, reset) | 10 per 15 min |

- **helmet** security headers, a 30-second request timeout, and a check at start-up that all required settings are present.
- All SQL uses bound parameters, and every query is scoped to the signed-in user's `user_id`.

---

## Deployment

The planned production setup uses free tiers only:

| Part | Host | Notes |
|---|---|---|
| Frontend | **Vercel** | Root directory `frontend`, build `npm run build`, output `build`. **Do not set `REACT_APP_API_URL`.** `frontend/vercel.json` passes `/api` on to the backend, so the app and API share one address. If your Render address is different, change it in that file. |
| Backend | **Render** (web service) | Root directory `backend`, start `npm start`. Add every variable from `backend/.env`, with `APP_URL` and `PUBLIC_API_URL` set to the real addresses. |
| Database | **Supabase** | Run `node scripts/run-init.js` once against the production database. |

> **Keep the backend awake, and make email work.** Render's free tier sleeps after about 15 minutes without traffic, which pauses the reminder job, and it blocks the ports Gmail uses, so no email can leave over SMTP. Both are fixed in the code and need a few minutes of setup: follow [`docs/email-relay/README.md`](docs/email-relay/README.md). In short: set `EMAIL_PROVIDER` (with its credentials) and `CRON_SECRET` on Render, then add a free UptimeRobot monitor for `https://YOUR-RENDER-ADDRESS/api/cron/tick?key=YOUR_CRON_SECRET` every 5 minutes. **Settings → Reminders → Is it working?** shows whether the server is awake and email works.

Once deployed, open the Vercel address on your phone and use **Add to Home screen** to install FocusFlow as an app.

### The Android app

GitHub builds an install file on every push that touches it: **Actions > Android app > a finished run > FocusFlow-(number)**. Each file has a higher number than the last, and Settings in the app shows it as the version (1.0.number). It talks to the live server through the Vercel address (`EXPO_PUBLIC_API_ORIGIN` changes that for a test build). For the store, follow [`docs/mobile/PLAY-STORE.md`](docs/mobile/PLAY-STORE.md).

---

## Design system

- **Claymorphism:** soft, raised "clay" surfaces in **cream, coral, sage and sunshine**. All colours are CSS variables in [`frontend/src/design/tokens.css`](frontend/src/design/tokens.css) and are used through Tailwind, so the palette changes in one place. Colours come from a theme (`frontend/src/design/theme/deriveTokens.js`) that is saved with the account; the default is cream, coral, sage and sunshine.
- **Line icons only.** The app, emails and notifications use [lucide](https://lucide.dev) line icons and never emoji, because emoji look different on every phone and email client. Email icons are pre-rendered PNGs in `backend/assets/icons/`, made by the scripts in `frontend/scripts/`.
- **Shared UI kit** in `frontend/src/components/ui/` (Button, Card, Modal, Badge, Toast, EmptyState, and more).

---

## Project docs

| File | What's in it |
|---|---|
| [`decision.md`](decision.md) | Every meaningful design or code decision: what was chosen, why, and what was rejected. Newest first. |
| [`flow.md`](flow.md) | How execution moves through the code: entry points, start-up order, a request from start to finish, the scanner pipeline and the reminder pipeline. |
| [`docs/mobile/PLAY-STORE.md`](docs/mobile/PLAY-STORE.md) | Signing, store build, listing and data safety answers for the Android app. |
| [`docs/superpowers/specs/`](docs/superpowers/specs/) | Design specs, including the student-focused pivot |
| [`docs/superpowers/plans/`](docs/superpowers/plans/) | Phase-by-phase implementation plans for the pivot |

---

## Roadmap

FocusFlow is being tested daily on Android before a wider release. Still planned:

- [ ] Production deployment (Vercel, Render and Supabase) with the keep-alive ping
- [ ] Replace the browser's "Are you sure you want to log out?" popup with an in-app confirmation
- [ ] Study planner and revision scheduler
- [ ] Study groups and sharing
- [ ] More complete translations for the languages that currently fall back to English

---

## Author

**Muhammad Ahmad Malik**, BS Computer Science student
GitHub: [@AHMADMALIK1376](https://github.com/AHMADMALIK1376)

Bug reports and suggestions are welcome through [GitHub Issues](https://github.com/AHMADMALIK1376/FocusFlow/issues).

> **License:** no license has been chosen yet, so all rights are reserved by default. Contact the author before reusing the code.
