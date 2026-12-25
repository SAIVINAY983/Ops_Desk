# OpsDesk – IT Incident and Service Request Management System

Centralized IT service management platform built with the **MERN** stack (MongoDB, Express.js, React.js, Node.js).

## Features

- **Authentication & Security:** JWT in `HttpOnly` cookies + `Bearer` fallback, `bcryptjs` password hashing, signed double-submit CSRF protection (`X-CSRF-Token`), `express-rate-limit`, and strict backend RBAC (`EMPLOYEE`, `ENGINEER`, `ADMIN`).
- **Ticket Management:** Human-readable ticket numbers (`OPS-0001`), role-scoped visibility, lifecycle state machine, comments, activity history, filtering, search, and pagination.
- **SLA Tracking & Analytics:** Priority-based SLA targets (`Critical` 4h, `High` 8h, `Medium` 24h, `Low` 48h), overdue/approaching filtering, and role-specific MongoDB aggregation dashboards.
- **Incident Management Engine:** Impact × Urgency → Priority matrix, independent Incident SLA targets, Major Incident declaration & Commander assignment, atomic ticket-to-incident linking, RCA tracking, and employee privacy filtering.
- **Workflow Automation Engine:** Admin-configured rules, condition evaluation, automated assignment/priority/escalation/notification actions, idempotency, retry recovery, and scheduled SLA breach monitoring.

## Project Structure

```text
OpsDesk/
├── client/          # React + Vite frontend
├── server/          # Express + Mongoose backend
├── .gitignore
└── README.md
```

## Prerequisites

- **Node.js** v18+ (verified on `v22.20.0`)
- **npm** (verified on `10.9.3`)
- **MongoDB** (local MongoDB / Compass or MongoDB Atlas replica set)

## Fresh-Clone Setup

### 1. Clone and install dependencies

```bash
git clone https://github.com/SAIVINAY983/Ops_Desk.git
cd Ops_Desk

cd server && npm install
cd ../client && npm install
```

### 2. Configure environment variables

```bash
# Backend
cd server
cp .env.example .env
```
Update `server/.env` with your `MONGODB_URI`, a strong 32+ character `JWT_SECRET`, and `ADMIN_*` credentials for initial seeding.

```bash
# Frontend
cd ../client
cp .env.example .env
```

> **Production Cross-Origin Note:** Set `NODE_ENV=production`, `TRUST_PROXY=1`, `COOKIE_SAME_SITE=none`, `COOKIE_SECURE=true`, and `CLIENT_URL=https://your-frontend-domain`.

### 3. Seed initial Admin & synchronize indexes

```bash
cd server
npm run seed:admin
npm run sync:indexes   # Required in production where autoIndex is disabled
```

### 4. Run the application

```bash
# Terminal 1 – Backend (http://localhost:5000)
cd server
npm run dev

# Terminal 2 – Frontend (http://localhost:5173)
cd client
npm run dev
```

Health & readiness endpoints:
- Liveness: `GET http://localhost:5000/api/health`
- Readiness: `GET http://localhost:5000/api/health/ready`

### 5. Frontend Production Build

```bash
cd client
npm run build
```
The production bundle is generated in `client/dist/`.

## Automated Test Suites

Run from `server/` (requires a running MongoDB instance configured in `server/.env`):

```bash
npm run test:auth      # Phase 2: Auth, JWT, CSRF, cookies, rate limiting, CORS
npm run test:tickets   # Phase 3: Ticket CRUD, RBAC, comments, activity, filters
npm run test:phase4    # Phase 4: SLA tracking & MongoDB aggregation analytics
npm run test:phase5a   # Phase 5A: Lifecycle state machine, concurrency, readiness, 503
npm run test:phase6    # Phase 6: Incident matrix, linking, major incidents, RCA
npm run test:phase7    # Phase 7: Workflow rules, idempotency, SLA sweep, retries
```
