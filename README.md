# ⚡ LeadDesk Mini — Full Stack Lead Capture & Pipeline Portal

> Built for **Digital Heroes Training Task** • Role 04: Full Stack Development

**LeadDesk Mini** is an end-to-end full-stack lead management product. It features a responsive public-facing lead capture landing page with dual-layer validation and a secure JWT-authenticated administrative pipeline dashboard for managing leads.

---

## 🤖 AI Usage Disclosure
*Used AI models (Gemini / Claude) to assist with initial project structure, UI layout components, and test case templates. Afterwards, manually implemented server-side input validation, SQLite schema migration logic, password hashing with bcrypt, JWT token verification middleware, and incognito session isolation.*

---

## 🔑 Test Credentials for Evaluation
- **Admin Username**: `admin`
- **Admin Password**: `AdminPass123!`
*(The login page includes an "Auto-Fill Credentials" button for instant testing access)*

---

## 🚀 Quick Start

### 1. Installation
```bash
git clone https://github.com/your-username/leaddesk-mini.git
cd leaddesk-mini
npm install
```

### 2. Run the Application
```bash
# Production mode
npm start

# Development mode (auto-reload)
npm run dev
```
Open [http://localhost:3001](http://localhost:3001) in your browser.

### 3. Run Test Suite
```bash
npm test
```

---

## 🗄️ Database Schema Breakdown

LeadDesk Mini uses **SQLite** (via `better-sqlite3`) for fast, zero-config relational storage.

```
┌──────────────────────────────────────────────────────────┐
│                         leads                            │
├───────────────┬───────────────────┬──────────────────────┤
│ Column        │ Type              │ Constraints          │
├───────────────┼───────────────────┼──────────────────────┤
│ id            │ INTEGER           │ PRIMARY KEY AUTOINC  │
│ name          │ TEXT              │ NOT NULL             │
│ email         │ TEXT              │ NOT NULL             │
│ budget_range  │ TEXT              │ NOT NULL             │
│ message       │ TEXT              │ NOT NULL             │
│ status        │ TEXT              │ CHECK IN ('New',     │
│               │                   │ 'Contacted','Closed')│
│ created_at    │ DATETIME          │ DEFAULT CURRENT_TIME │
└───────────────┴───────────────────┴──────────────────────┘

┌──────────────────────────────────────────────────────────┐
│                         users                            │
├───────────────┬───────────────────┬──────────────────────┤
│ Column        │ Type              │ Constraints          │
├───────────────┼───────────────────┼──────────────────────┤
│ id            │ INTEGER           │ PRIMARY KEY AUTOINC  │
│ username      │ TEXT              │ UNIQUE NOT NULL      │
│ password_hash │ TEXT              │ NOT NULL (bcrypt)    │
│ created_at    │ DATETIME          │ DEFAULT CURRENT_TIME │
└───────────────┴───────────────────┴──────────────────────┘
```

---

## 🔒 Security & Auth Architecture

1. **Production JWT Authentication**: Admin endpoints (`GET /api/admin/leads`, `PATCH /api/admin/leads/:id/status`) are protected by bearer token authentication. Requests without a valid signed JWT return `401 Unauthorized` or `403 Forbidden`.
2. **Password Hashing with Bcrypt**: Passwords are never stored in plain text. Hashes are salted and verified asynchronously using `bcryptjs`.
3. **Dual-Layer Input Validation**:
   - **Client-Side**: Instant HTML5 pattern matching and JavaScript field validation to provide immediate UI feedback.
   - **Server-Side**: Strict API schema sanitization preventing invalid or malicious payloads from entering the database.
4. **Incognito-Safe Session Isolation**: Auth state is maintained per browser session via `sessionStorage` and bearer headers, allowing testing in incognito sessions without stale persistent state issues.

---

## 🎥 Loom Video Demo Guide

In the 2–3 minute Loom recording, we demonstrate:
1. Submitting a new lead on the public landing page with client & server validation checks.
2. Logging into the `/admin` portal using `admin` / `AdminPass123!`.
3. Filtering leads by status tabs and real-time text search.
4. Updating lead status (`New` -> `Contacted` -> `Closed`) and observing instant UI status badge updates.

---

## 📜 Footer Credit Verification
`"Built for Digital Heroes Training Task"` linked to [https://digitalheroesco.com](https://digitalheroesco.com).
