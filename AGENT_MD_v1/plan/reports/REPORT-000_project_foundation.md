# REPORT-000: Project Foundation and Security

**Plan:** PLAN-000
**Completed:** 2026-11-28
**Author:** AI assistant

---

## 1. Summary

PLAN-000 established the VoltWise foundation locally using Flask, SQLAlchemy, SQLite, React, and Vite. It also added a MySQL-compatible `database.sql` schema and CI configuration. A MySQL server and CLI are not installed in the current environment, so that specific database runtime remains the only unverified foundation item.

---

## 2. Goals vs. actuals

| Goal (from plan) | Outcome | Evidence |
|---|---|---|
| G1: Repository exists with `frontend/`, `backend/`, environment templates, and `.gitignore` | ✅ Met | `frontend/`, `backend/`, `.env.example`, and `.gitignore` exist |
| G2: MySQL schema script initialises users, appliances, and readings | ⚠️ Partial | `database.sql` exists; MySQL CLI/server validation is unavailable locally |
| G3: Backend configuration loads database and secret values from environment variables | ✅ Met | `backend/app.py` loads `FLASK_SECRET`, `DATABASE_URL`, and frontend origin |
| G4: Dependency manifests include pinned or reproducible dependencies and test tooling | ✅ Met | Pinned Flask/Python packages and pinned npm dependencies plus lockfile exist |
| G5: CI skeleton runs frontend and backend checks | ✅ Met | `.github/workflows/ci.yml` runs backend tests, frontend tests, and build |

---

## 3. Changes made

### 3.1 Planning documents

- `AGENT_MD_v1/plan/plans/PLAN-000_project_foundation.md` — added the implementation plan.
- `backend/app.py` — added the Flask application factory, SQLAlchemy models, health route, and authentication API.
- `backend/test_app.py` — added five backend tests.
- `frontend/src/App.jsx` — added the React application shell and local UI.
- `frontend/src/App.test.jsx` — added two frontend tests.
- `database.sql` — added MySQL schema for users, appliances, and readings.
- `.github/workflows/ci.yml` — added the CI baseline.

### 3.2 Application and infrastructure

- `voltwise.db` is intentionally ignored and remains outside source control.

---

## 4. Testing & validation

Backend and frontend test/build checks were executed.

Verified:

| Check | Result |
|---|---|
| Backend pytest | 5 passed |
| Frontend Vitest | 2 passed |
| Frontend production build | Passed |
| npm production audit | 0 vulnerabilities |

---

## 5. Known issues & follow-ups

- MySQL runtime loading of `database.sql` remains unverified because no MySQL CLI/server is installed.
- PLAN-000 should remain `In-Progress` until the schema is executed against MySQL.

---

## 6. Metrics (if applicable)

| Metric | Before | Actual |
|---|---:|---:|
| Application source directories | 0 | 0 |
| Database schema scripts | 0 | 0 |
| Dependency manifests | 0 | 0 |
| Test suites | 0 | 0 |
| CI workflows | 0 | 0 |

---

## 7. Lessons learned

Greenfield planning should separate foundation, authentication, and monitoring into dependencies instead of merging them into one implementation task. PLAN-000 now provides that foundation boundary and makes environment and database setup explicit prerequisites.
