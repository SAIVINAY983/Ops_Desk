# OpsDesk – IT Incident and Service Request Management System

OpsDesk is a full-stack **IT Incident and Service Request Management System** built on the **MERN** stack (MongoDB, Express.js, React, Node.js) for the **Frigga Cloud Software Developer Intern** technical assessment. It provides centralized IT request tracking, server-side SLA monitoring, incident management with an Impact × Urgency priority matrix, workflow automation, CMDB asset management, deduplicated SLA escalation notifications, and service feedback analytics.

---

## 🚀 Live Demo

Try the interactive OpsDesk recruiter demo at **[https://opsdesk-demo-virid.vercel.app](https://opsdesk-demo-virid.vercel.app)**.

On the [login page](https://opsdesk-demo-virid.vercel.app/login), click any of the three role buttons to populate the corresponding demo credentials and click **Sign In**:

- **Employee Demo** — Submit support tickets, view SLA indicators, comment on requests, inspect assigned CMDB assets, and rate resolved tickets.
- **Engineer Demo** — Work assigned ticket queues, update investigation status and resolution notes, manage incidents, and log CMDB asset maintenance.
- **Admin Demo** — Monitor operations analytics, assign tickets and priorities, manage users, configure/dry-run workflow automation rules, and review feedback analytics.

> **Note:** The demo environment uses disposable demo accounts and sample data, completely isolated from the production application and database (`opsdesk_demo`).

---

## Live Deployment

- **Live Frontend (Vercel):** https://ops-desk-teal.vercel.app
- **Live Backend API (Render):** https://opsdesk-api-mkd9.onrender.com
- **API Liveness Check:** https://opsdesk-api-mkd9.onrender.com/api/health
- **API Readiness Check:** https://opsdesk-api-mkd9.onrender.com/api/health/ready
- **GitHub Repository:** https://github.com/SAIVINAY983/Ops_Desk

### Recruiter Demo Access

To evaluate all three role-based dashboards (`EMPLOYEE`, `ENGINEER`, and `ADMIN`), sign in at `/login` on a demo deployment (where `VITE_ENABLE_DEMO_LOGIN=true` enables 1-click **Employee Demo**, **Engineer Demo**, and **Admin Demo** buttons) or locally against `opsdesk_demo`:

| Role | Demo Email | Password Source | Feature Walkthrough |
|---|---|---|---|
| **EMPLOYEE** | `employee.demo@opsdesk.local` *(or self-register at `/register`)* | `DEMO_EMPLOYEE_PASSWORD` | Submit a support ticket, inspect SLA badge, add comments, view linked CMDB asset, and submit 1–5 star feedback on resolved tickets. |
| **ENGINEER** | `engineer.demo@opsdesk.local` | `DEMO_ENGINEER_PASSWORD` | View assigned ticket queue (`OPS-DEMO-01`, `OPS-DEMO-02`), update status (`In Progress` → `Resolved`), investigate Major Incident `INC-DEMO-01`, and log CMDB maintenance. |
| **ADMIN** | `admin.demo@opsdesk.local` | `DEMO_ADMIN_PASSWORD` | Inspect `Operations Control Centre` KPIs & charts, assign tickets, manage priorities, configure/dry-run workflow rules, review feedback analytics, and manage users. |

- **Isolated Demo Architecture:** The demo environment connects exclusively to `opsdesk_demo` (`DEMO_MODE=true`), leaving production `opsdesk` and `admin@opsdesk.local` completely untouched. In `DEMO_MODE=true`, core `*.demo@opsdesk.local` accounts are protected at the service layer against deactivation or role changes. The demo Vercel frontend uses `VITE_API_BASE_URL=/api` with [vercel.json](file:///c:/Users/saivi/OneDrive/Documents/OpsDesk/client/vercel.json) rewriting `/api/*` to `opsdesk-demo-api.onrender.com/api/*` so cookies (`SameSite=Lax; Secure`) remain first-party/same-origin even in Incognito browsers.
- **Safe Demo Reset:** Run `npm run reset:demo` from `server/` with `CONFIRM_DEMO_RESET=RESET_OPSDESK_DEMO` and `DEMO_MONGODB_URI` pointing to `opsdesk_demo` (the script aborts if the connected database is not `opsdesk_demo` or if the confirmation variable is missing). Never run automatically during deployment.
- **Demo Limitations:** Demo state is shared among evaluators, Render Free-tier instances may take 30–60s to wake from idle, and strict Incognito third-party cookie blocking can affect cross-origin `SameSite=None` cookies between `*.vercel.app` and `*.onrender.com`.

> **Note:** The backend runs on Render's Free tier, which spins down after 15 minutes of inactivity; the first request after an idle period may take 30–60 seconds to wake up.

---

## Table of Contents

1. [Problem Statement & Solution](#1-problem-statement--solution)
2. [Features & Capabilities](#2-features--capabilities)
3. [Role-Based Access Control](#3-role-based-access-control)
4. [Technology Stack](#4-technology-stack)
5. [Architecture](#5-architecture)
6. [Project Structure](#6-project-structure)
7. [Main Application Modules](#7-main-application-modules)
8. [Security Implementation](#8-security-implementation)
9. [API Overview](#9-api-overview)
10. [Database Models & Relationships](#10-database-models--relationships)
11. [Local Setup Instructions](#11-local-setup-instructions)
12. [Environment Variables](#12-environment-variables)
13. [Running the Application & Tests](#13-running-the-application--tests)
14. [Automated Test Results](#14-automated-test-results)
15. [Production Deployment Architecture](#15-production-deployment-architecture)
16. [Screenshots](#16-screenshots)
17. [Known Limitations & Trade-Offs](#17-known-limitations--trade-offs)
18. [AI-Assisted Development Experience](#18-ai-assisted-development-experience)
19. [Code0 Usage](#19-code0-usage)
20. [Future Improvements](#20-future-improvements)

---

## 1. Problem Statement & Solution

### Problem Statement
Organizations without a dedicated IT service desk often handle technical issues through informal emails, chat threads, and ad-hoc spreadsheets. This leads to lost requests, unclear ownership, missed SLA deadlines, lack of root-cause visibility for recurring outages, and no reliable data on support workload or service quality.

### Proposed Solution
OpsDesk replaces informal support channels with a single auditable MERN platform:
- Employees submit categorized requests with optional CMDB asset links and track real-time progress.
- Engineers work prioritized queues, investigate incidents, log asset maintenance, and record structured resolutions.
- Administrators manage assignments, priorities, workflow automation rules, CMDB inventory, SLA breaches, and feedback analytics.
- Every state change is validated on the backend and recorded in chronological activity logs.

---

## 2. Features & Capabilities

- **Role-Scoped Workspaces:** Dedicated dashboards and navigation for `EMPLOYEE`, `ENGINEER`, and `ADMIN`.
- **Ticket Lifecycle State Machine:** Sequential `OPS-XXXX` numbering, controlled transitions (`Open` → `Assigned` → `In Progress` → `Resolved` → `Closed`, plus controlled reopening), comments, and activity history.
- **Server-Side SLA Engine:** Priority-based deadlines (`Critical`: 4h, `High`: 8h, `Medium`: 24h, `Low`: 48h), automatic stop on resolution/closure, and approaching/overdue filtering.
- **Incident Management:** `Incident`, `Service Request`, and `Problem` classifications; centralized `Impact × Urgency` priority calculation; Major Incident declaration with Incident Commander assignment; ticket linking; and RCA tracking.
- **Workflow Automation:** Admin-configured rules triggered by ticket, incident, and SLA events with dry-run testing, idempotency keys, retry tracking, and loop guards (`automationDepth`).
- **IT Asset & CMDB Management:** Hardware and software asset tracking, assignment/transfer history, directed dependencies with cycle detection, and append-only maintenance records.
- **SLA Escalation Notifications:** Deduplicated in-process scheduler notifying assigned engineers of approaching SLAs and administrators of breached SLAs.
- **Feedback & Ratings:** One-per-ticket 1–5 star rating and optional comment on resolved/closed tickets, plus Admin distribution analytics.
- **Responsive Enterprise UI:** Public isometric landing page (`/`), two-column Daylight Enterprise auth pages (`/login`, `/register`), and Human-Centric Premium authenticated workspace with collapsible sidebar and Escape-accessible mobile drawer.

---

## 3. Role-Based Access Control

| Role | Permitted Operations |
|---|---|
| **EMPLOYEE** | Public registration (`EMPLOYEE` role enforced), create tickets, view/comment on own tickets, view assigned/linked CMDB assets, view safe summaries of linked or major incidents (without internal RCA), submit 1–5 star feedback on own resolved/closed tickets, view own notifications. |
| **ENGINEER** | View assigned tickets and incidents, update assigned ticket status (`In Progress` / `Resolved` with resolution notes), declare and investigate incidents (RCA, corrective/preventive actions), log CMDB asset maintenance and dependencies, receive approaching-SLA alerts. |
| **ADMIN** | View all tickets and incidents, assign/reassign engineers, change ticket priorities, declare Major Incidents and assign commanders, manage users, create/toggle/dry-run workflow automation rules, manage CMDB asset inventory and transfers, and view dashboard & feedback analytics. |

---

## 4. Technology Stack

- **Database:** MongoDB Atlas (`opsdesk`) with Mongoose (`^9.13.6`)
- **Backend:** Node.js, Express.js (`^5.3.0`), `bcryptjs` (`^3.0.3`), `jsonwebtoken` (`^9.0.3`), `cookie-parser` (`^1.4.7`), `cors` (`^2.8.6`), `dotenv` (`^18.0.10`), `express-rate-limit` (`^8.7.6`)
- **Frontend:** React (`^19.3.1`), Vite (`^8.4.5`), React Router DOM (`^7.18.8`), Axios (`^1.23.0`), custom CSS (`index.css`, `landing.css`, `auth.css`)
- **Security:** HS256 JWT in `HttpOnly` cookies (with `Bearer` fallback), signed double-submit CSRF protection (`X-CSRF-Token`), `express-rate-limit`, and backend RBAC middleware.

---

## 5. Architecture

OpsDesk is designed as a **MERN modular monolith** separating HTTP routing, request validation, business services, persistence models, and background jobs:

```mermaid
flowchart LR
  User["Browser (React + Vite SPA on Vercel)"] -->|"HTTPS + HttpOnly JWT Cookie + X-CSRF-Token"| API["Express.js API on Render (server/src/app.js)"]
  API --> MW["Middleware (CORS, Rate Limit, CSRF, Auth, RBAC)"]
  MW --> Ctrl["Controllers & Validators"]
  Ctrl --> Svc["Services & State Machines"]
  Svc --> DB[("MongoDB Atlas Replica Set (opsdesk)")]
  Svc --> Events["In-Process Domain Events"]
  Jobs["SLA Automation Scheduler"] --> Svc
```

---

## 6. Project Structure

```text
OpsDesk/
├── client/
│   ├── index.html
│   ├── package.json
│   ├── vercel.json              # SPA rewrite (/(.*) -> /index.html)
│   ├── .env.example
│   └── src/
│       ├── components/          # BarChartCard, EmptyState, LoadingSkeleton, ProtectedRoute, SlaBadge, StatCard, auth/, landing/
│       ├── context/             # AuthContext, ToastContext
│       ├── hooks/               # useAuth, useScrollReveal
│       ├── layouts/             # AppLayout (collapsible sidebar, mobile drawer, topbar)
│       ├── pages/               # Landing, Login, Register, Dashboard, Tickets, Incidents, Assets, Workflows, Feedback, Users, Notifications
│       ├── services/            # api, authService, ticketService, incidentService, assetService, workflowService, feedbackService
│       ├── styles/              # landing.css, auth.css
│       ├── utils/               # formatters.js
│       ├── App.jsx
│       ├── index.css
│       └── main.jsx
├── server/
│   ├── package.json
│   ├── .env.example
│   ├── src/
│   │   ├── config/              # db.js, env.js, incidentMatrix.js
│   │   ├── controllers/         # analytics, asset, auth, feedback, health, incident, notification, ticket, user, workflow
│   │   ├── jobs/                # automationScheduler.js
│   │   ├── middleware/          # auth, csrf, error, rateLimit
│   │   ├── models/              # Asset*, Comment, Feedback, Incident*, Notification, Ticket*, User, Workflow*
│   │   ├── routes/              # Express routers mounted under /api/*
│   │   ├── services/            # Domain logic, state machines, MongoDB aggregations
│   │   ├── utils/               # AppError, domainEvents, incidentSla, jwt, seedAdmin, sla, syncIndexes
│   │   ├── validators/          # asset, auth, feedback, incident, ticket, workflow
│   │   ├── app.js
│   │   └── server.js
│   └── tests/                   # 9 automated backend integration suites
├── .gitignore
└── README.md
```

---

## 7. Main Application Modules

1. **Authentication & Authorization:** Registration (`EMPLOYEE` only), login, logout, session hydration (`/api/auth/me`), and role/ownership middleware.
2. **Ticket Management:** Ticket creation, role-filtered listing with debounced search/pagination, status transition state machine, comments, and activity history.
3. **SLA Management & Analytics:** Priority-based SLA calculation, breach/approaching filters, and MongoDB aggregation dashboards for all 3 roles.
4. **Incident Management:** Impact × Urgency matrix, independent incident SLAs, Major Incident commander controls, ticket linking, and RCA privacy.
5. **Workflow Automation:** Rule CRUD, dry-run evaluation, idempotent execution logs, retry recovery, and loop protection.
6. **IT Asset & CMDB Management:** Hardware/Software registration, assignment/transfer/return history, dependency cycle detection, and append-only maintenance records.
7. **SLA Notifications:** Deduplicated approaching and breached alerts for tickets and incidents via `automationScheduler.js`.
8. **Feedback & Ratings:** Immutable 1–5 star ticket ratings with unique ticket constraint and Admin analytics.

---

## 8. Security Implementation

- **Password Hashing:** `bcryptjs` with validation enforcing strong passwords and bcrypt's 72-byte UTF-8 limit.
- **JWT & Cookies:** HS256-signed tokens with startup secret-length enforcement (`>= 32` chars). Stored in `HttpOnly` cookies (`SameSite=None; Secure` in production cross-origin deployments; `SameSite=Lax` in local development).
- **CSRF Protection:** Signed double-submit CSRF tokens (`GET /api/auth/csrf-token` + `X-CSRF-Token` header) verified with `crypto.timingSafeEqual` on `POST`, `PUT`, `PATCH`, and `DELETE`.
- **Rate Limiting & Headers:** `express-rate-limit` on auth and `/api` routes, `app.disable('x-powered-by')`, `TRUST_PROXY=1` behind Render, and strict `CLIENT_URL` CORS allowlist with `credentials: true`.
- **Backend RBAC & Ownership:** All role and resource-ownership checks are enforced in Express middleware and service layers.

---

## 9. API Overview

- **Health:** `GET /api/health`, `GET /api/health/ready`
- **Auth:** `GET /api/auth/csrf-token`, `POST /api/auth/register`, `POST /api/auth/login`, `POST /api/auth/logout`, `GET /api/auth/me`
- **Users:** `GET /api/users`, `PATCH /api/users/:id/role`, `PATCH /api/users/:id/status`
- **Tickets:** `POST /api/tickets`, `GET /api/tickets`, `GET /api/tickets/:id`, `PATCH /api/tickets/:id`, `PATCH /api/tickets/:id/assign`, `PATCH /api/tickets/:id/status`, `POST /api/tickets/:id/comments`
- **Analytics:** `GET /api/analytics/dashboard`
- **Incidents:** `POST /api/incidents`, `GET /api/incidents`, `GET /api/incidents/analytics`, `GET /api/incidents/:id`, `PATCH /api/incidents/:id`, `PATCH /api/incidents/:id/major`, `PATCH /api/incidents/:id/assign`, `PATCH /api/incidents/:id/status`, `POST /api/incidents/:id/tickets`, `DELETE /api/incidents/:id/tickets/:ticketId`, `PATCH /api/incidents/:id/rca`, `GET /api/incidents/:id/activity`
- **Workflows:** `POST /api/workflows`, `GET /api/workflows`, `POST /api/workflows/sla-sweep`, `GET /api/workflows/:id`, `PATCH /api/workflows/:id`, `PATCH /api/workflows/:id/toggle`, `POST /api/workflows/:id/test`, `GET /api/workflows/:id/executions`
- **Notifications:** `GET /api/notifications`, `PATCH /api/notifications/:id/read`
- **CMDB Assets:** `POST /api/assets`, `GET /api/assets`, `GET /api/assets/analytics`, `GET /api/assets/:id`, `PATCH /api/assets/:id`, `PATCH /api/assets/:id/assign`, `PATCH /api/assets/:id/status`, `POST /api/assets/:id/maintenance`, `POST /api/assets/:id/dependencies`, `DELETE /api/assets/:id/dependencies/:depId`, `GET /api/assets/:id/history`, `GET /api/assets/:id/maintenance`, `GET /api/assets/:id/tickets`, `GET /api/assets/:id/incidents`
- **Feedback:** `POST /api/feedback`, `GET /api/feedback/my`, `GET /api/feedback/ticket/:ticketId`, `GET /api/feedback/analytics`, `GET /api/feedback`, `GET /api/feedback/:id`

---

## 10. Database Models & Relationships

All 13 Mongoose models live in `server/src/models/`:
- `User`: Authentication identity, `role` (`EMPLOYEE`, `ENGINEER`, `ADMIN`), `isActive`.
- `Ticket` → references `User` (`createdBy`, `assignedTo`), `Incident` (`linkedIncident`), and `Asset` (`relatedAsset`).
- `Comment` & `TicketActivity` → reference `Ticket` and `User`.
- `Incident` → references `User` (`createdBy`, `owner`, `commander`), `Ticket[]` (`linkedTickets`), and `Asset` (`relatedAsset`).
- `IncidentActivity` → references `Incident` and `User`.
- `WorkflowRule` & `WorkflowExecution` → `WorkflowExecution` references `WorkflowRule` with unique `idempotencyKey`.
- `Notification` → references `User` (`recipient`).
- `Asset` → references `User` (`assignedTo`) and self-references `Asset[]` (`dependencies`).
- `AssetHistory` & `AssetMaintenance` → append-only audit logs referencing `Asset` and `User`.
- `Feedback` → unique `ticket` reference to `Ticket`, plus `submittedBy` (`User`).

---

## 11. Local Setup Instructions

### Prerequisites
- **Node.js** v18+ (verified on `v22.20.0`) & **npm** (`10.9.3`)
- **MongoDB** (local MongoDB Community / Compass or MongoDB Atlas)

### 1. Clone & Install

**Windows (PowerShell):**
```powershell
git clone https://github.com/SAIVINAY983/Ops_Desk.git
cd Ops_Desk
cd server; npm install
cd ..\client; npm install
```

**macOS / Linux (bash/zsh):**
```bash
git clone https://github.com/SAIVINAY983/Ops_Desk.git
cd Ops_Desk
cd server && npm install
cd ../client && npm install
```

### 2. Configure `.env` Files

**Windows (PowerShell):**
```powershell
Copy-Item server\.env.example server\.env
Copy-Item client\.env.example client\.env
```

**macOS / Linux (bash/zsh):**
```bash
cp server/.env.example server/.env
cp client/.env.example client/.env
```

Update `server/.env` with your `MONGODB_URI`, a 32+ character `JWT_SECRET`, and `ADMIN_*` values for seeding.

### 3. Seed Initial Admin & Sync Indexes

```bash
cd server
npm run seed:admin
npm run sync:indexes
```

---

## 12. Environment Variables

### Backend ([server/.env.example](file:///c:/Users/saivi/OneDrive/Documents/OpsDesk/server/.env.example))
- `NODE_ENV` (`development` / `production`), `PORT` (`5000`), `CLIENT_URL` (comma-separated frontend origins), `TRUST_PROXY` (`0` dev / `1` prod behind proxy)
- `MONGODB_URI` (Atlas or local MongoDB URI pointing to `/opsdesk`)
- `JWT_SECRET` (minimum 32 chars), `JWT_EXPIRES_IN` (`7d`), `CSRF_SECRET` (optional 32+ chars)
- `COOKIE_NAME` (`opsdesk_token`), `CSRF_COOKIE_NAME` (`opsdesk_csrf`), `COOKIE_SAME_SITE` (`lax` dev / `none` cross-origin prod), `COOKIE_SECURE` (`false` dev / `true` prod)
- `RATE_LIMIT_WINDOW_MS`, `API_RATE_LIMIT_MAX`, `ADMIN_NAME`, `ADMIN_EMAIL`, `ADMIN_PASSWORD`

### Frontend ([client/.env.example](file:///c:/Users/saivi/OneDrive/Documents/OpsDesk/client/.env.example))
- `VITE_API_BASE_URL` (e.g., `http://localhost:5000/api` locally, or `https://opsdesk-api-mkd9.onrender.com/api` in production)

---

## 13. Running the Application & Tests

### Run Backend & Frontend
```bash
# Terminal 1 — Backend (http://localhost:5000)
cd server
npm run dev

# Terminal 2 — Frontend (http://localhost:5173)
cd client
npm run dev
```

### Frontend Production Build
```bash
cd client
npm run build
```

### Backend Automated Test Suites (from `server/`)
```bash
npm run test:auth
npm run test:tickets
npm run test:phase4
npm run test:phase5a
npm run test:phase6
npm run test:phase7
npm run test:phase8
npm run test:sla-notifications
npm run test:feedback
npm run test:ticket-reopen-sla
npm run test:validators
```

---

## Docker Containerization (Local Full-Stack)

OpsDesk includes production-oriented container definitions ([`server/Dockerfile`](server/Dockerfile), [`client/Dockerfile`](client/Dockerfile), [`client/nginx.conf`](client/nginx.conf), and [`docker-compose.yml`](docker-compose.yml)) that run the React/Nginx frontend and Express API locally while connecting directly to **MongoDB Atlas**.

### Prerequisites
- Docker Desktop (Docker Engine + Docker Compose v2)
- `server/.env` configured with your MongoDB Atlas `MONGODB_URI` and `JWT_SECRET` (secrets are injected at runtime via `env_file` and never baked into images)

### Build & Start
```bash
docker compose build
docker compose up -d
```

- **Frontend (Nginx):** `http://localhost:8080` (reverse-proxies `/api/` to `http://server:5000`)
- **Backend API:** `http://localhost:5050/api/health/ready` (internal container port `5000` on `server`)

### Logs & Shutdown
```bash
docker compose ps
docker compose logs -f
docker compose down
```

### Troubleshooting
- **Windows OneDrive `invalid file request` during build:** If your repository is inside a OneDrive-synced folder, BuildKit can fail on cloud reparse points. Build with the classic context builder:
  ```powershell
  $env:DOCKER_BUILDKIT='0'; $env:COMPOSE_BAKE='false'; docker compose build
  ```
- **Server container stays `unhealthy`:** Check `docker compose logs server` and verify your current IP is allowed in MongoDB Atlas **Network Access** and `MONGODB_URI` + `JWT_SECRET` (≥ 32 chars) are set in `server/.env`.
- **Login/CSRF fails on `http://localhost:8080`:** `docker-compose.yml` sets `CLIENT_URL=http://localhost:8080`, `COOKIE_SAME_SITE=lax`, and `COOKIE_SECURE=false` for local HTTP Docker testing; ensure you access the app via `http://localhost:8080` rather than `127.0.0.1:8080`.

---

## 14. Automated Test Results

Executed against the **MongoDB Atlas replica-set test database** (`opsdesk_test`, `replicaSet: true`) across all 9 backend suites:

| Suite | Command | Passed | Failed | Skipped |
|---|---|---:|---:|---:|
| Authentication & Security | `npm run test:auth` | 19 | 0 | 0 |
| Ticket Management & RBAC | `npm run test:tickets` | 15 | 0 | 0 |
| SLA & Analytics | `npm run test:phase4` | 5 | 0 | 0 |
| Backend Hardening | `npm run test:phase5a` | 5 | 0 | 0 |
| Incident Management | `npm run test:phase6` | 8 | 0 | 0 |
| Workflow Automation | `npm run test:phase7` | 8 | 0 | 0 |
| CMDB Asset Management | `npm run test:phase8` | 7 | 0 | 0 |
| SLA Escalation Notifications | `npm run test:sla-notifications` | 4 | 0 | 0 |
| Feedback & Ratings | `npm run test:feedback` | 12 | 0 | 0 |
| **Total** | | **83** | **0** | **0** |

- **Frontend Production Build:** `npm run build` in `client/` succeeded (`✓ 124 modules transformed`, `✓ built in 662ms`).

---

## 15. Production Deployment Architecture

- **Frontend (Vercel):** Deployed from `client/` (`Vite`, `dist/`) with [vercel.json](file:///c:/Users/saivi/OneDrive/Documents/OpsDesk/client/vercel.json) SPA rewrites and `VITE_API_BASE_URL=https://opsdesk-api-mkd9.onrender.com/api` → https://ops-desk-teal.vercel.app
- **Backend (Render):** Deployed from `server/` (`npm install`, `npm start`, health check `/api/health/ready`) with `NODE_ENV=production`, `TRUST_PROXY=1`, `COOKIE_SAME_SITE=none`, `COOKIE_SECURE=true`, and `CLIENT_URL=https://ops-desk-teal.vercel.app` → https://opsdesk-api-mkd9.onrender.com
- **Database (MongoDB Atlas):** Production `opsdesk` database (`replicaSet: true`) with all 13 model indexes synchronized and initial `ADMIN` seeded.

---

## 16. Screenshots

All screenshots below were captured directly from the live production deployment (`https://ops-desk-teal.vercel.app`).

### Landing Page
![OpsDesk Enterprise Landing Page](docs/screenshots/01-landing-page.png)
*Full-page isometric enterprise landing page showcasing OpsDesk capabilities, role previews, SLA engine, and security architecture.*

### Role-Based Dashboards
![Employee Dashboard](docs/screenshots/02-employee-dashboard.png)
*Employee workspace showing personalized welcome banner, support request CTA, KPI summary cards, and recent tickets.*

![Engineer Dashboard](docs/screenshots/03-engineer-dashboard.png)
*Engineer operational workspace displaying assigned ticket counts, priority/status breakdown charts, and action queue.*

![Admin Dashboard](docs/screenshots/04-admin-dashboard.png)
*Admin operations control centre with organization-wide ticket KPIs, distribution charts, and engineer workload table.*

### Ticket Management
![Ticket Management Queue](docs/screenshots/05-ticket-management.png)
*Role-scoped ticket listing with search, category/priority/status/SLA filters, and pagination.*

![Ticket Details and Timeline](docs/screenshots/06-ticket-details.png)
*Ticket detail view featuring SLA deadline tracking, comments, chronological activity timeline, and admin/engineer controls.*

### Incident Management
![Incident Management](docs/screenshots/07-incident-management.png)
*Incident management view displaying Impact × Urgency priority calculation, Major Incident status, and SLA tracking.*

### Asset and CMDB
![IT Asset and CMDB Management](docs/screenshots/08-asset-management.png)
*CMDB asset inventory listing hardware and software assets, assignment ownership, lifecycle status, and registration controls.*

### Workflow Automation
![Workflow Automation](docs/screenshots/09-workflow-automation.png)
*Admin workflow automation console for creating trigger-condition-action rules, toggling active state, and running SLA sweeps.*

### Feedback and Analytics
![Feedback and Ratings Analytics](docs/screenshots/10-feedback-analytics.png)
*Admin service feedback management view with average rating, response count, rating distribution, and filtered feedback log.*

---

## 17. Known Limitations & Trade-Offs

- **Render Free-Tier Cold Starts:** Render's Free plan sleeps after 15 minutes of inactivity, causing initial wake-up latency and pausing background intervals while asleep.
- **In-Process Scheduler:** `automationScheduler.js` uses `setInterval` with an in-memory overlap lock inside a single Node.js process; horizontal multi-instance scaling would require an external distributed lock or job queue.
- **No Automated Frontend Unit-Test Runner:** Frontend verification relies on `npm run build`, `oxlint`, and live end-to-end browser verification rather than a Jest/Vitest unit-test suite.
- **Immutable Feedback:** Submitted employee feedback cannot be edited or deleted via application APIs.

---

## 18. AI-Assisted Development Experience

- **Antigravity:** Assisted with modular architecture planning, state-machine and SLA calculation implementation, security remediation (CSRF, rate limiting, cookie precedence), responsive UI consistency, and live browser QA verification. All generated code, API contracts, database indexes, and security controls were independently reviewed and verified against local and Atlas test runs.
- **Code0:** Used separately from Antigravity as the required VS Code extension for code review activities; genuine Code0 session records are tracked in Section 19 below.

---

## 19. Code0 Usage

### Code0 Activity 1 – Boolean Input Validation

**Task:** Review and improve boolean input validation in OpsDesk.

**Code0 contribution:** Identified that workflow `isActive` and asset `moveToMaintenance` validation could incorrectly accept string values such as `"false"`.

**Implementation:** Updated the validators to require actual JSON boolean values and added focused automated tests.

**Independent verification:** Ran focused validator tests, syntax checks and `git diff --check`. Reviewed the changes to ensure valid boolean values remain accepted and invalid string values are rejected.

**Outcome:** Improved input validation and reduced the risk of incorrect workflow and asset behaviour.

**Limitation:** Workflow retry behaviour remains unchanged because it requires a separate reliability improvement.

### Code0 Activity 2 – Resolution Note Validation

**Task:** Improve input validation for ticket resolution notes.

**Code0 contribution:** Identified that non-string values could be converted into empty strings, potentially erasing existing resolution notes.

**Implementation:** Updated ticket-update and status-update validators to reject non-string values with HTTP 400 while preserving valid strings, intentional empty strings, trimming and the 2,000-character limit.

**Independent verification:** Reviewed both validators and tested valid strings, empty strings, null, numbers, booleans, arrays and objects. Focused tests, syntax checks and git diff checks passed.

**Outcome:** Improved API input validation and prevented malformed resolution-note values from silently clearing existing data.

### Code0 Activity 3 – SLA Notification Lifecycle Fix

**Task:** Investigate and fix SLA notifications not being triggered again after ticket reopening.

**Code0 contribution:** Identified that previous SLA notification timestamps remained set after reopening resolved or closed tickets, preventing fresh notifications.

**Implementation:** Reset both SLA notification markers only when a valid transition reopens a Resolved or Closed ticket.

**Independent verification:** Reviewed the reopening logic and added database-free tests covering fresh approaching notifications, fresh breach notifications and duplicate prevention during repeated scheduler sweeps.

**Outcome:** Reopened tickets can enter a fresh SLA notification lifecycle without weakening duplicate-notification protection.

**Scope:** Incident SLA processing was left unchanged.

---

## 20. Future Improvements

- Add Vitest + React Testing Library unit/component tests in `client/`.
- Move SLA escalation sweeps to a dedicated worker or external cron trigger for multi-instance deployments.
- Add file attachments (e.g., S3-compatible object storage) for ticket screenshots and incident artifacts.
- Add custom domain mapping (`app.` and `api.` under one parent domain) to avoid third-party cookie restrictions in strict privacy browsers.
