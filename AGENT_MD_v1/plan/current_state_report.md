# VoltWise — Current State Report

**Date:** 2026-12-01
**Prepared for:** Project implementation review
**Scope:** PLAN-000 through PLAN-007 planning and implementation status

---

<!--
  HOW TO USE THIS FILE:

  This is a LIVING DOCUMENT. Update it after every major phase of work.
  New updates go at the TOP (reverse chronological), below this comment block.

  Format each update as:

  ## Update — YYYY-MM-DD [Phase/Plan Name]
  - Bullet summary of what changed
  - Test results: X passed, Y failed
  - Key files created/modified

  The numbered sections below (1–6) represent the BASELINE audit.
  Update them periodically to stay current.
-->

---

## Update — 2026-12-01 [PLAN-005, PLAN-006, PLAN-007]

- Added dedicated forward-looking plans for Enterprise/System Admin completion, the System Admin dashboard, and database/setup/delivery verification.
- Added matching planning reports `REPORT-005`, `REPORT-006`, and `REPORT-007`.
- Consolidated the plan/report updates into the outer repository root, documented the project layout in `README.md`, and removed the nested duplicate `AGENT_MD_v1` after verifying all 31 files matched.
- Copied the nested local `voltwise.db` file to the outer root after verifying it was the only missing project data file; the outer README retains the updated canonical structure.
- The nested `Smart-Energy-Monitoring-System` Git submodule remains; the outer folder is the canonical project root.
- PLAN-005, PLAN-006, and PLAN-007 remain in **Draft** status; no production code or database schema/dependency files changed in this planning update.
- The existing runnable prototype and prior test evidence remain unchanged: 17 backend tests, 8 frontend tests, and the frontend production build.
- MySQL schema execution and physical ESP32 firmware validation remain unverified.

## Update — 2026-11-28 [PLAN-002, PLAN-003, PLAN-004]

- Implemented Domestic hardware monitoring, consumption summaries and gauge, and Enterprise/System Admin dashboards.
- Configured per-appliance device IPs through `HARDWARE_IPS_JSON`; dashboards auto-connect and show per-appliance status without IP input fields.
- Backend tests: **17 passed**. Frontend tests: **8 passed**. Production build passed.
- Verified SQLite initialization and migration; MySQL and physical hardware remain unavailable for runtime verification.
- Updated REPORT-002 and REPORT-003 to Completed; PLAN-004 remains In-Progress only for MySQL validation.

## 1. Executive summary

<!-- One paragraph: overall health of the codebase. Is it deployable? What's the biggest risk? -->

VoltWise now has a runnable React/Flask prototype with role authentication and Domestic, Enterprise, and System Admin dashboards. SQLite is the verified local database; the MySQL schema has not been runtime-tested because MySQL is unavailable. Physical ESP32 compatibility is also unverified. Public registration currently permits the System Admin role and must be restricted before deployment.

---

## 2. Source code inventory

<!-- List all significant files/modules with LOC and role. -->
<!-- Tip: run `find src/ -name '*.py' | xargs wc -l | sort -rn` to get LOC counts. -->

### Core files by size

| File | LOC | Role |
|---|---:|---|
| `backend/app.py` | ~900 | Flask APIs, SQLAlchemy models, auth, hardware polling, summaries, role guards |
| `frontend/src/App.jsx` | ~700 | Landing/auth UI and Domestic, Enterprise, Admin dashboards |
| `frontend/src/styles.css` | ~500 | Landing, modal, dashboard, gauge, and responsive styles |

### Web / API layer

| Component | Count | Key files |
|---|---:|---|
| Services | 1 | Flask app factory in `backend/app.py` |
| API areas | 3 | Domestic monitoring/analytics, Enterprise, and Admin |
| Tests | 25 | 17 pytest tests and 8 Vitest tests |

---

## 3. Configuration audit

<!-- List actual config values, defaults, and any dangerous settings. -->

| Setting | Default | Source | Notes |
|---|---|---|---|
| `DATABASE_URL` | Project-local SQLite `voltwise.db` | `.env` / environment | MySQL URL also supported |
| `FLASK_SECRET` | Local development fallback | `.env` / environment | Must be replaced outside localhost |
| `FRONTEND_ORIGIN` | `http://localhost:5173` | `.env` / environment | Used for credentialed CORS |
| `HARDWARE_ENDPOINT_PATH` | `/json` | `.env` / environment | Device endpoint path |
| `HARDWARE_POLL_TIMEOUT` | `1.5` seconds | `.env` / environment | Capped at two seconds |
| `HARDWARE_IPS_JSON` | `{}` | root `.env` | Exact appliance-name to private IP mapping |
| `APP_TIMEZONE` | `UTC` | `.env` / environment | Summary calendar boundaries |

---

## 4. Test suite status

<!-- Run tests and record results. -->

| Suite | Passed | Failed | Skipped | Notes |
|---|---:|---:|---:|---|
| Backend pytest | 17 | 0 | 0 | Auth, hardware/config mapping, summary, Enterprise isolation/alerts, Admin |
| Frontend Vitest | 8 | 0 | 0 | Landing, auth, dashboards, auto-connect, polling/reset |
| Frontend production build | 1 | 0 | 0 | Vite build passed |

---

## 5. Infrastructure & deployment

<!-- Docker images, CI pipelines, deployment targets. -->

| Component | Status | Notes |
|---|---|---|
| SQLite localhost | ✅ Available | Default database for immediate run |
| MySQL | ⚠️ Not installed locally | `database.sql` is ready but unexecuted |
| CI pipeline | ✅ Added | Backend tests, frontend tests, and build |
| Production deploy | ❌ Not configured | No target specified |

---

## 6. Known issues & technical debt

<!-- Bullet list of known problems. Reference plan numbers if fixes are planned. -->

- MySQL runtime schema initialization remains unverified because MySQL is not available.
- The `/json` endpoint and cumulative kWh semantics are documented assumptions; physical firmware has not been tested.
- Public account registration still allows the System Admin role; restrict this before deployment.
- React navigation is for user experience; Flask APIs enforce role and organization access.
