# Job Pipeline Tracker

**One calm desk for every application, follow-up and resume version.**

[![CI](https://github.com/ccarvalho-jp/job-pipeline-tracker/actions/workflows/ci.yml/badge.svg)](https://github.com/ccarvalho-jp/job-pipeline-tracker/actions/workflows/ci.yml)

> **Local demo account:** `demo@jobtracker.dev` / `demo-password-123` (available after starting the app with Docker Compose below). No hosted demo is configured yet.
>
> The demo contains fictional data. Visitors share the demo account, so its records may be changed or reset.

<p align="center">
  <img src="docs/screenshots/pipeline.png" alt="Job Pipeline Tracker Kanban board with applications across five stages" width="100%" />
</p>

## Why I built this

I was tracking more than 150 job applications across 20+ portals in spreadsheets. Dates, recruiter conversations, resume versions and follow-ups ended up scattered across tabs. I built this to keep the whole search in one private, searchable pipeline—and to make the next action obvious. The sample account is populated with fictional applications so the workflow is easy to explore.

## What it does

- **Private accounts:** each person can only read and change their own applications, resumes, reminders and alerts.
- **Five-stage pipeline:** move applications through Applied, Screening, Interview, Offer and Rejected. Each move is timestamped in the application's history; reopening a closed application is explicit.
- **Resume versions:** upload and version PDF resumes (maximum 5 MB), then record which version was used for each role.
- **Follow-ups and stale alerts:** schedule reminders and flag active applications with no status change for 14 days. A daily job generates alerts; email is optional.
- **Careful URL import:** paste a public job URL to read its page title for company and role. No portal login, scraping, or block bypass; manual entry remains available.
- **Search and metrics:** track totals by stage, response rate, portal response rate, average time to first response and weekly application volume.

## Screenshots

<!-- Generated with `npm run screenshots` after starting the app with the demo seed. -->

| Dashboard | Application detail |
| --- | --- |
| ![Dashboard metrics and alerts](docs/screenshots/dashboard.png) | ![Application history, resume and follow-up details](docs/screenshots/application.png) |

## Architecture

```mermaid
flowchart TD
  Browser[Next.js App Router UI] --> Routes[Route handlers]
  Routes --> Services[Server services]
  Pages[Server-rendered pages] --> Services
  Services --> Domain[Pure domain rules]
  Services --> Prisma[Prisma ORM]
  Prisma --> Postgres[(PostgreSQL)]
  Routes --> Auth[Auth.js credentials]
  Auth --> Postgres
  Cron[Vercel Cron / scheduler] --> Alerts[Protected daily alert endpoint]
  Alerts --> Postgres
  Alerts -. optional digest .-> Resend[Resend HTTP API]
  Browser --> PDF[Authenticated PDF download]
  PDF --> Postgres
```

### Important trade-offs

- **Next.js full-stack instead of a separate API:** the MVP has one deployable app, shared TypeScript types and fewer services to operate. Server-side domain rules remain separate from route handlers so they can be tested independently.
- **Manual URL import instead of portal scraping:** importing reads only a public page title with time, size, redirect and SSRF protections. It avoids portal credentials, brittle scraping and bypassing access controls; users can always finish the form manually.
- **PDFs in PostgreSQL for the MVP:** this keeps local Docker and free-tier deployment simple. A dedicated object store could be considered later if file volume becomes a demonstrated constraint.
- **SVG charts instead of a charting dependency:** the dashboard only needs a few simple charts, so native SVG keeps the client bundle and dependency surface small.

## Stack

- Next.js 16 App Router, React 19, TypeScript
- PostgreSQL 16 and Prisma 6
- Auth.js credentials provider with per-user ownership checks
- Tailwind CSS 4
- Vitest (domain and service/route integration tests) and Playwright (browser flows)
- Docker Compose and GitHub Actions

## Run locally

Requirements: Node.js 22+, npm and Docker Compose.

```bash
git clone https://github.com/ccarvalho-jp/job-pipeline-tracker.git
cd job-pipeline-tracker
cp .env.example .env
npm ci
docker compose up --build
```

Open [http://localhost:3000](http://localhost:3000). Compose starts PostgreSQL, applies migrations, seeds a demo account with 40 fictional applications, then starts the app. Stop with `Ctrl+C`; use `docker compose down -v` only when you want to delete the local database volume and all its data.

If port 3000 is occupied, set `APP_PORT=3010` in `.env` and update `AUTH_URL` to `http://localhost:3010`. The database host port defaults to 5433; change `POSTGRES_PORT` if needed.

For a non-Docker local app, start the database first, then:

```bash
npm run db:up
npm run db:migrate
npm run db:seed
npm run dev
```

## Environment variables

| Variable | Required | Purpose |
| --- | --- | --- |
| `DATABASE_URL` | Yes | PostgreSQL connection string |
| `AUTH_SECRET` | Yes | Auth.js encryption secret; generate with `openssl rand -base64 32` |
| `AUTH_URL` | Yes in deployment | Public app URL; local default is `http://localhost:3000` |
| `AUTH_TRUST_HOST` | Deployment-dependent | Set `true` behind trusted proxies (Compose sets it) |
| `DEMO_MODE` | No | Set `true` to enable the public one-click demo login |
| `DEMO_USER_NAME`, `DEMO_USER_EMAIL`, `DEMO_USER_PASSWORD` | No | Demo seed/login identity; defaults match the README demo credentials |
| `CRON_SECRET` | Recommended for scheduled alerts | Bearer secret required by `GET /api/cron/alerts`; empty disables the endpoint |
| `RESEND_API_KEY`, `ALERT_EMAIL_FROM` | No | Both are needed to send optional daily email digests; without them alerts remain in-app |
| `IMPORT_TIMEOUT_MS` | No | URL-import timeout in milliseconds (default 5000) |
| `POSTGRES_USER`, `POSTGRES_PASSWORD`, `POSTGRES_DB`, `POSTGRES_PORT`, `APP_PORT` | Compose only | Local database credentials and published ports |

Never commit `.env` or production secrets. `.env.example` contains placeholders and the intentionally public demo credentials. Use unique production values, and set `DEMO_MODE=false` if the demo should not be available.

## Tests and checks

```bash
npm run lint
npm run typecheck
npm test
npm run test:e2e
```

The integration and E2E suites require PostgreSQL. Configure `TEST_DATABASE_URL` to a disposable test database; the E2E command migrates and seeds it before building and running Chromium tests. Playwright may need `npx playwright install --with-deps chromium` on a fresh Linux machine.

Run the scheduled alert generator manually:

```bash
npm run alerts:run -- --dry-run
# or, with email configured:
npm run alerts:run
```

## Deployment (free-tier path)

The app can be deployed to Vercel with a PostgreSQL provider such as Neon. Free-tier limits and availability can change; verify the provider's current plan before deploying. No paid service is required for local development or the core app.

1. Create a Vercel project connected to this repository and a PostgreSQL database.
2. Add `DATABASE_URL`, a generated `AUTH_SECRET`, `AUTH_URL` (the deployed HTTPS URL), `AUTH_TRUST_HOST=true`, and `DEMO_MODE=true` in the deployment environment.
3. Set the demo identity variables if you want to change the public demo credentials. Run `npx prisma migrate deploy` and `npm run db:seed` against the deployment database.
4. To send email, configure a Resend API key and verified sender as `RESEND_API_KEY` and `ALERT_EMAIL_FROM`. Otherwise, alerts still appear in the dashboard.
5. Set `CRON_SECRET` to a long random value for a scheduler calling `/api/cron/alerts` with `Authorization: Bearer <CRON_SECRET>`. `vercel.json` configures the daily Vercel Cron schedule.

The public demo account is shared and is not a private workspace. Seed data is fictional; re-running the seed replaces only the configured demo user's records.

## Roadmap

Not implemented in this MVP:

- Browser extension for saving jobs directly from a listing
- WhatsApp follow-up notifications

## License

[MIT](LICENSE)
