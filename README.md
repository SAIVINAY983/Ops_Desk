# OpsDesk – IT Incident and Service Request Management System

OpsDesk is a centralized, role-based **IT Incident and Service Request Management System** built on the **MERN** stack (MongoDB, Express.js, React.js, Node.js). It provides structured ticket lifecycles, server-side SLA tracking, incident management with impact × urgency prioritization, workflow automation, CMDB asset tracking, deduplicated SLA escalation notifications, and service feedback analytics inside a modular monolith architecture.

---

## Table of Contents

1. [Problem Statement](#1-problem-statement)
2. [Role-Based Capabilities](#2-role-based-capabilities)
3. [Complete Feature List](#3-complete-feature-list)
4. [Technology Stack](#4-technology-stack)
5. [Architecture](#5-architecture)
6. [Project Structure](#6-project-structure)
7. [Installation & Local Setup](#7-installation--local-setup)
8. [Environment Variables](#8-environment-variables)
9. [API Overview](#9-api-overview)
10. [Test Commands](#10-test-commands)
11. [Test Results](#11-test-results)
12. [Screenshots](#12-screenshots)
13. [Demo Links](#13-demo-links)
14. [AI-Assisted Development Experience](#14-ai-assisted-development-experience)
15. [Code0 Usage](#15-code0-usage)
16. [Known Limitations & Future Improvements](#16-known-limitations--future-improvements)

---

## 1. Problem Statement

In many organizations, internal IT support requests arrive through informal channels such as emails, chat messages, or spreadsheets. As a result, requests are frequently lost, priorities are unclear, SLA deadlines are missed without escalation, engineers lack structured context, and administrators have no reliable visibility into workload or resolution performance.

OpsDesk replaces ad-hoc tracking with a single auditable platform that enforces role-based access control on the backend, tracks every ticket and incident against server-computed SLA deadlines, links issues to CMDB assets, and preserves chronological activity histories for accountability.

---

## 2. Role-Based Capabilities

| Role | Capabilities |
|---|---|
| **EMPLOYEE** | Register publicly (`EMPLOYEE` role enforced), log in, create categorized IT support tickets (`Hardware`, `Software`, `Network`, `Access`, `Other`), view and comment on own tickets, view linked/assigned CMDB assets, view safe summaries of linked or major incidents, submit 1–5 star feedback on resolved/closed tickets, and view own notifications. |
| **ENGINEER** | View assigned tickets and incidents, transition assigned ticket statuses (`Assigned` → `In Progress` → `Resolved`) with resolution notes, add troubleshooting comments, declare and investigate incidents (RCA, corrective/preventive actions), log append-only CMDB asset maintenance records, and receive approaching-SLA notifications. |
| **ADMIN** | Full operational oversight across all tickets and incidents, assign/reassign engineers, change ticket priorities (recalculating SLA deadlines), declare major incidents and assign commanders, manage users, configure and dry-run workflow automation rules, manage CMDB asset inventory/transfers/dependencies, and view dashboard & feedback analytics. |

---

## 3. Complete Feature List

- **Authentication & Security:** `bcryptjs` password hashing (respecting the 72-byte bcrypt limit), HS256 JWT tokens in `HttpOnly` cookies with `Bearer` fallback, signed double-submit CSRF protection (`X-CSRF-Token`), `express-rate-limit` on auth and API routes, normalized CORS origin allowlist, `X-Powered-By` disabled, and backend-enforced RBAC.
- **Ticket Management & RBAC:** Atomic sequential ticket numbers (`OPS-0001`), role-aware status transition state machine (`Open` → `Assigned` → `In Progress` → `Resolved` → `Closed`, plus controlled reopening), comments, immutable activity timeline, search, multi-filter queries, and pagination.
- **SLA Tracking & Analytics:** Server-side SLA deadlines (`Critical` 4h, `High` 8h, `Medium` 24h, `Low` 48h), automatic stop on `Resolved`/`Closed`, approaching and overdue filtering, and MongoDB aggregation dashboards per role.
- **Incident Management:** `Incident`, `Service Request`, and `Problem` classifications; centralized `Impact × Urgency` priority matrix; independent incident SLA targets; Major Incident declaration & commander assignment; atomic ticket-to-incident linking; RCA fields; and employee privacy filtering.
- **Workflow Automation:** Admin-managed rules triggered by ticket, incident, and SLA events; condition evaluation; actions (auto-assign, priority adjustment, incident escalation, notification creation); loop protection (`automationDepth`); idempotent execution history; dry-run tester; and failed-execution retry tracking.
- **IT Asset & CMDB Management:** Hardware and software asset registration, unique asset tags and serial/license validation, lifecycle states (`In Stock`, `Assigned`, `In Maintenance`, `Retired`), assignment and transfer history, directed dependency mapping with cycle detection, append-only maintenance logs, and independent sub-resource pagination.
- **SLA Escalation Notifications:** Deduplicated in-process scheduler alerting assigned engineers on approaching SLA deadlines and administrators on breached SLAs, with overlap protection.
- **Feedback & Ratings:** One-per-ticket 1–5 star ratings and optional comments (max 1000 chars) enforced via unique MongoDB index for resolved/closed tickets, plus Admin rating distribution and filtered analytics.
- **Landing Page, Login & Registration:** Public isometric enterprise landing page (`/`), two-column Daylight Enterprise Login (`/login`), and Employee Registration (`/register`) with live password-requirement checklist.
- **Role-Specific Dashboards & Responsive UI:** Human-Centric Premium authenticated workspace (`#F5F1E8` Warm Ivory, `#20364D` Deep Navy, `#B96F52` Terracotta, `#4C8583` Muted Teal) with collapsible desktop sidebar, mobile navigation drawer, breadcrumbs, unread notification badge, loading skeletons, empty states, and responsive tables/charts.

---

## 4. Technology Stack

- **Database:** MongoDB with Mongoose (`^9.13.6`)
- **Backend:** Node.js, Express.js (`^5.3.0`), `bcryptjs` (`^3.0.3`), `jsonwebtoken` (`^9.0.3`), `cookie-parser` (`^1.4.7`), `cors` (`^2.8.6`), `dotenv` (`^18.0.10`), `express-rate-limit` (`^8.7.6`)
- **Frontend:** React (`^19.3.1`), Vite (`^8.4.5`), React Router DOM (`^7.18.8`), Axios (`^1.23.0`), custom CSS design systems (`index.css`, `landing.css`, `auth.css`)

---

## 5. Architecture

OpsDesk is structured as a **MERN modular monolith**:

- **Backend (`server/src/`):**
  - `config/`: Environment validation (`env.js`), MongoDB connection pooling (`db.js`), and Incident priority matrix (`incidentMatrix.js`).
  - `models/`: Mongoose schemas and indexes (`User`, `Ticket`, `Comment`, `TicketActivity`, `Incident`, `IncidentActivity`, `WorkflowRule`, `WorkflowExecution`, `Notification`, `Asset`, `AssetHistory`, `AssetMaintenance`, `Feedback`).
  - `validators/`: Request body, parameter, and query validation throwing structured `AppError` responses.
  - `services/`: Business logic, state machines, MongoDB aggregations, and `runInTransaction` helpers.
  - `controllers/` & `routes/`: Thin HTTP handlers and Express routers protected by `authenticateUser` and `authorizeRoles`.
  - `middleware/`: JWT/cookie auth, RBAC, signed CSRF verification, rate limiting, and centralized error handling.
  - `jobs/` & `utils/`: SLA automation scheduler (`automationScheduler.js`), domain `EventEmitter` (`domainEvents.js`), SLA calculators, admin seeding (`seedAdmin.js`), and index synchronization (`syncIndexes.js`).
- **Frontend (`client/src/`):**
  - `layouts/`: Shared `AppLayout` (Deep Navy collapsible sidebar, mobile drawer, topbar breadcrumbs, notifications badge, profile menu).
  - `context/` & `hooks/`: `AuthContext` (`HttpOnly` cookie session hydration), `ToastContext`, `useAuth`, `useScrollReveal`.
  - `services/`: Centralized Axios client (`api.js` with CSRF header injection and 401 handler) and domain service modules.
  - `components/` & `pages/`: Reusable UI primitives (`StatCard`, `BarChartCard`, `SlaBadge`, `EmptyState`, `LoadingSkeleton`, `ProtectedRoute`, `AuthLayout`, `HeroIsometric`, `ProductShowcase`) and role-scoped pages.

```mermaid
flowchart LR
  Browser["React + Vite SPA (client/)"] -->|"Axios + HttpOnly JWT Cookie + X-CSRF-Token"| API["Express.js API (server/src/app.js)"]
  API --> MW["Middleware (Auth, RBAC, CSRF, Rate Limit)"]
  MW --> Ctrl["Controllers & Validators"]
  Ctrl --> Svc["Domain Services & State Machines"]
  Svc --> DB[("MongoDB + Mongoose")]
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
│   ├── .env.example
│   └── src/
│       ├── components/          # BarChartCard, EmptyState, LoadingSkeleton, ProtectedRoute, SlaBadge, StatCard, auth/, landing/
│       ├── context/             # AuthContext, ToastContext
│       ├── hooks/               # useAuth, useScrollReveal
│       ├── layouts/             # AppLayout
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
│   │   ├── routes/              # Express route modules mounted under /api/*
│   │   ├── services/            # Business logic & analytics aggregations
│   │   ├── utils/               # AppError, domainEvents, incidentSla, jwt, seedAdmin, sla, syncIndexes
│   │   ├── validators/          # asset, auth, feedback, incident, ticket, workflow
│   │   ├── app.js
│   │   └── server.js
│   └── tests/                   # 9 automated integration test suites
├── .gitignore
└── README.md
```

---

## 7. Installation & Local Setup

### Prerequisites
- **Node.js** v18+ (verified on `v22.20.0`)
- **npm** (verified on `10.9.3`)
- **MongoDB** (local MongoDB Community / Compass or MongoDB Atlas replica set)

### 1. Clone and install dependencies

```bash
git clone https://github.com/SAIVINAY983/Ops_Desk.git
cd Ops_Desk
```

**Windows (PowerShell):**
```powershell
cd server; npm install
cd ..\client; npm install
```

**macOS / Linux (bash/zsh):**
```bash
cd server && npm install
cd ../client && npm install
```

### 2. Configure environment files

**Windows (PowerShell):**
```powershell
Copy-Item server\.env.example server\.env
Copy-Item client\.env.example client\.env
```

**macOS / Linux:**
```bash
cp server/.env.example server/.env
cp client/.env.example client/.env
```

Edit `server/.env` with your `MONGODB_URI`, a strong 32+ character `JWT_SECRET`, and `ADMIN_NAME` / `ADMIN_EMAIL` / `ADMIN_PASSWORD`.

### 3. Seed the initial Admin & synchronize MongoDB indexes

```bash
cd server
npm run seed:admin
npm run sync:indexes
```

### 4. Start backend and frontend

```bash
# Terminal 1 — Backend API (http://localhost:5000)
cd server
npm run dev

# Terminal 2 — React Frontend (http://localhost:5173)
cd client
npm run dev
```

Health & readiness endpoints:
- Liveness: `GET http://localhost:5000/api/health`
- Readiness: `GET http://localhost:5000/api/health/ready`

---

## 8. Environment Variables

### Backend ([server/.env.example](file:///c:/Users/saivi/OneDrive/Documents/OpsDesk/server/.env.example))

| Variable | Description | Example / Default |
|---|---|---|
| `NODE_ENV` | Runtime environment (`development` / `production`) | `development` |
| `PORT` | HTTP server port | `5000` |
| `CLIENT_URL` | Allowed frontend origin(s), comma-separated | `http://localhost:5173` |
| `TRUST_PROXY` | Express proxy hops (`1` behind Render/Railway/Nginx) | `0` |
| `MONGODB_URI` | MongoDB connection string | `mongodb+srv://<username>:<password>@<cluster>.mongodb.net/opsdesk?...` |
| `JWT_SECRET` | HS256 signing secret (minimum 32 characters) | `replace_with_a_strong_random_secret_at_least_32_chars` |
| `JWT_EXPIRES_IN` | Token expiration window | `7d` |
| `COOKIE_NAME` | Auth cookie name | `opsdesk_token` |
| `CSRF_COOKIE_NAME` | CSRF cookie name | `opsdesk_csrf` |
| `COOKIE_SAME_SITE` | `lax` (dev) or `none` (cross-origin prod) | `lax` |
| `COOKIE_SECURE` | `false` (HTTP dev) or `true` (HTTPS prod) | `false` |
| `CSRF_SECRET` | Optional dedicated 32+ char CSRF signing secret | *(optional)* |
| `RATE_LIMIT_WINDOW_MS` | Rate limiter window in ms | `900000` |
| `API_RATE_LIMIT_MAX` | Max API requests per window | `300` |
| `ADMIN_NAME` / `ADMIN_EMAIL` / `ADMIN_PASSWORD` | Initial admin account seeded by `npm run seed:admin` | Placeholders in `.env.example` |

### Frontend ([client/.env.example](file:///c:/Users/saivi/OneDrive/Documents/OpsDesk/client/.env.example))

| Variable | Description | Default |
|---|---|---|
| `VITE_API_BASE_URL` | Base URL for Axios API requests | `http://localhost:5000/api` |

---

## 9. API Overview

All protected routes require a valid JWT (`HttpOnly` cookie or `Authorization: Bearer`) and state-changing requests (`POST`, `PUT`, `PATCH`, `DELETE`) require a valid `X-CSRF-Token` header.

- **Health:** `GET /api/health`, `GET /api/health/ready`
- **Auth:** `GET /api/auth/csrf`, `POST /api/auth/register`, `POST /api/auth/login`, `POST /api/auth/logout`, `GET /api/auth/me`
- **Users:** `GET /api/users`, `PATCH /api/users/:id/role`, `PATCH /api/users/:id/status` *(Admin)*
- **Tickets:** `POST /api/tickets`, `GET /api/tickets`, `GET /api/tickets/:id`, `PATCH /api/tickets/:id`, `PATCH /api/tickets/:id/assign`, `PATCH /api/tickets/:id/status`, `POST /api/tickets/:id/comments`
- **Analytics:** `GET /api/analytics/dashboard`
- **Incidents:** `POST /api/incidents`, `GET /api/incidents`, `GET /api/incidents/analytics`, `GET /api/incidents/:id`, `PATCH /api/incidents/:id`, `PATCH /api/incidents/:id/assign`, `PATCH /api/incidents/:id/status`, `POST /api/incidents/:id/tickets`
- **Workflows:** `GET /api/workflows`, `POST /api/workflows`, `GET /api/workflows/:id`, `PATCH /api/workflows/:id/toggle`, `POST /api/workflows/:id/test`, `POST /api/workflows/sla-sweep` *(Admin)*
- **Notifications:** `GET /api/notifications`, `PATCH /api/notifications/:id/read`
- **CMDB Assets:** `GET /api/assets`, `POST /api/assets`, `GET /api/assets/analytics`, `GET /api/assets/:id`, `PATCH /api/assets/:id/assign`, `PATCH /api/assets/:id/transfer`, `PATCH /api/assets/:id/return`, `PATCH /api/assets/:id/status`, `POST /api/assets/:id/maintenance`, `POST /api/assets/:id/dependencies`, `DELETE /api/assets/:id/dependencies/:depId`, `GET /api/assets/:id/history`, `GET /api/assets/:id/maintenance`, `GET /api/assets/:id/tickets`, `GET /api/assets/:id/incidents`
- **Feedback:** `POST /api/feedback`, `GET /api/feedback/my`, `GET /api/feedback/ticket/:ticketId`, `GET /api/feedback/analytics`, `GET /api/feedback`, `GET /api/feedback/:id`

---

## 10. Test Commands

Run backend suites from `server/` (with MongoDB running):

```bash
npm run test:auth               # Authentication, JWT, CSRF, cookies, rate limiting, CORS
npm run test:tickets            # Ticket CRUD, RBAC, comments, activity history, pagination
npm run test:phase4             # SLA deadline calculations & MongoDB analytics
npm run test:phase5a            # Lifecycle state machine, concurrency, readiness, 503 handling
npm run test:phase6             # Incident priority matrix, ticket linking, major incidents, RCA
npm run test:phase7             # Workflow automation rules, idempotency, SLA sweep, retries
npm run test:phase8             # CMDB assets, dependencies, maintenance audit integrity
npm run test:sla-notifications  # Deduplicated SLA escalation notifications & scheduler lock
npm run test:feedback           # Feedback & ratings validation, uniqueness, RBAC, analytics
```

Run frontend production build from `client/`:

```bash
npm run build
```

---

## 11. Test Results

Verified against local MongoDB (`localhost/opsdesk`, `replicaSet: false`):

| Suite | Command | Passed | Failed | Skipped |
|---|---|---:|---:|---:|
| Authentication & Security | `npm run test:auth` | 19 | 0 | 0 |
| Ticket Management & RBAC | `npm run test:tickets` | 15 | 0 | 0 |
| SLA & Analytics | `npm run test:phase4` | 5 | 0 | 0 |
| Backend Hardening | `npm run test:phase5a` | 5 | 0 | 0 |
| Incident Management | `npm run test:phase6` | 8 | 0 | 0 |
| Workflow Automation | `npm run test:phase7` | 8 | 0 | 0 |
| CMDB Asset Management | `npm run test:phase8` | 7 | 0 | 1 |
| SLA Escalation Notifications | `npm run test:sla-notifications` | 4 | 0 | 0 |
| Feedback & Ratings | `npm run test:feedback` | 12 | 0 | 0 |
| **Total** | | **83** | **0** | **1** |

- **Skipped Test Note:** The 1 skipped test in `test:phase8` is the replica-set ACID transaction rollback test, skipped because local MongoDB runs in standalone mode (`replicaSet: false`).
- **Frontend Production Build:** `npm run build` in `client/` passed (`✓ 124 modules transformed`, `✓ built in 670ms`).

---

## 12. Screenshots

No application screenshots are currently committed to the repository. Capture and add screenshots to `docs/screenshots/` before final submission:

- [ ] Public Landing Page (`/`)
- [ ] Login (`/login`) and Employee Registration (`/register`)
- [ ] Employee Dashboard (`/dashboard` as `EMPLOYEE`)
- [ ] Engineer Dashboard (`/dashboard` as `ENGINEER`)
- [ ] Admin Dashboard (`/dashboard` as `ADMIN`)
- [ ] Ticket Detail, Comments, Activity & Feedback (`/tickets/:id`)
- [ ] Incident Management & RCA (`/incidents/:id`)
- [ ] CMDB Asset Detail & Dependencies (`/assets/:id`)
- [ ] Workflow Automation & Dry-Run (`/workflows/:id`)

---

## 13. Demo Links

- **GitHub Repository:** https://github.com/SAIVINAY983/Ops_Desk
- **Live Deployment URL:** *Pending deployment (not yet deployed to a public host).*

---

## 14. AI-Assisted Development Experience

AI coding assistance was used throughout development to scaffold modular Express/React files, design the state-machine and SLA calculation logic, plan integration test cases (including concurrency and RBAC edge cases), and refine UI consistency and documentation. All generated code, security controls (JWT, CSRF, RBAC, password validation), API contracts, and UI views were independently inspected, tested against local MongoDB, and verified in Chrome across Desktop (`1440×900`), Tablet (`768×1024`), and Mobile (`375×812`) viewports.

---

## 15. Code0 Usage

> **Pending:** Genuine Code0 VS Code extension activity logs (task performed, suggestions reviewed, independent verification, and outcome) are pending documentation directly from the developer's Code0 session records.

---

## 16. Known Limitations & Future Improvements

- **Standalone MongoDB in Local Development:** Multi-document ACID transactions (`runInTransaction`) require a MongoDB replica set (such as MongoDB Atlas) and do not execute atomically on a standalone local `mongod` instance.
- **In-Process SLA Scheduler:** `automationScheduler.js` runs inside the single Node.js process (`setInterval`) with an in-memory overlap guard; horizontal multi-instance scaling would require an external distributed lock or dedicated job runner.
- **Immutable Feedback:** Submitted employee feedback cannot be edited or deleted via application APIs by design.
- **Pending Production Deployment:** Backend/frontend hosting and MongoDB Atlas cross-origin cookie verification remain to be configured for live demo access.
