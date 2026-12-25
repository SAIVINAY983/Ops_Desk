# OpsDesk – IT Incident and Service Request Management System

Centralized IT support platform built with the MERN stack (MongoDB, Express.js, React.js, Node.js).

## Project Structure

```text
OpsDesk/
├── client/          # React + Vite frontend
├── server/          # Express + Node.js backend
├── .gitignore
└── README.md
```

## Prerequisites

- Node.js (v18+ recommended; verified on v22.20.0)
- npm (verified on v10.9.3)
- MongoDB (required from Phase 2 onward)

## Setup Instructions

### 1. Backend (`server`)

```bash
cd server
npm install
cp .env.example .env
npm run dev
```

The API server runs at `http://localhost:5000` by default.
Health check endpoint: `GET http://localhost:5000/api/health`

### 2. Frontend (`client`)

```bash
cd client
npm install
cp .env.example .env
npm run dev
```

The React app runs at `http://localhost:5173` by default.
