# PLAN-007: Database, Setup, and Delivery

**Created:** 2026-12-01
**Status:** In-Progress
**Addresses:** Deliver a complete MySQL schema, reproducible Flask and React setup, and local deployment documentation for Feature 7.

---

## 1. Context & motivation

The specification's Feature 7 requires a complete database, runnable applications, pinned dependencies, and setup instructions. The local prototype already uses SQLite by default, contains `database.sql`, and has dependency manifests and a quick-start guide, but MySQL schema execution and physical hardware validation remain unverified.

This plan turns the existing prototype setup into a verified delivery process. It covers clean schema initialization, dependency installation, application startup, environment configuration, hardware mapping, test/build verification, and explicit handling of environment availability.

---

## 2. Goals

- **G1:** `database.sql` initializes a clean MySQL 8 database containing organizations, users, buildings, rooms, appliances, energy readings, consumption limits, usage alerts, and system settings.
- **G2:** The MySQL schema includes appropriate primary keys, unique constraints, foreign keys, cascade behavior, and indexes for user, appliance, organization, and timestamp queries.
- **G3:** `backend/requirements.txt` and `frontend/package.json` install reproducibly with the documented commands.
- **G4:** Flask starts through a documented entry point, loads environment configuration safely, and supports both SQLite local development and the configured MySQL target.
- **G5:** React starts through the documented Vite entry point and routes through the environment-configured backend URL.
- **G6:** Setup documentation explains environment copy, database initialization, backend/frontend startup, hardware IP mapping, endpoint configuration, timezone configuration, and test/build commands.
- **G7:** A clean setup is verified by dependency install, backend tests, frontend tests, frontend production build, SQLite startup, and MySQL smoke tests when MySQL is available.

---

## 3. Non-goals

- Physical ESP32 firmware implementation or `/json` contract changes.
- Production hosting, Docker deployment, TLS certificates, or cloud database operations.
- Seed production accounts or public deployment credentials.
- Automated backup, migration tooling, observability, or monitoring infrastructure.
- Hardware performance certification or real-sensor calibration.

---

## 4. Approach

### 4.1 Database delivery

1. Keep `database.sql` as the authoritative clean-install MySQL schema.
2. Audit every SQLAlchemy model against `database.sql`, including column types, nullability, defaults, uniqueness, indexes, and foreign-key relationships.
3. Add or correct MySQL foreign keys and query indexes only where required by the existing application behavior.
4. Verify schema initialization in a disposable MySQL 8 database before changing application setup.
5. If MySQL is unavailable, retain an explicit SQLite verification and record MySQL validation as blocked rather than claiming it passed.

### 4.2 Application and environment delivery

1. Preserve SQLite as the zero-install local development default.
2. Require `DATABASE_URL`, `FLASK_SECRET`, `FRONTEND_ORIGIN`, `HARDWARE_IPS_JSON`, and optional hardware/timezone settings to be documented through `.env.example`.
3. Keep real credentials and secrets outside tracked files.
4. Keep the React API base URL in frontend environment configuration and never hardcode an ESP32 address in the browser application.
5. Verify Flask startup with both a default SQLite configuration and a MySQL URL using the `mysql+pymysql://` driver.

### 4.3 Setup documentation

1. Document clean Windows setup commands for Python, pip, Node.js, npm, and MySQL.
2. Document exact appliance names and private IP entries in `HARDWARE_IPS_JSON`.
3. Document backend and frontend commands in separate terminals.
4. State that the Flask host must reach the ESP32 appliance, while the browser must only call Flask.
5. Document expected cumulative kWh readings and `/json` assumptions as firmware-dependent items requiring hardware confirmation.
6. Include test and build commands for backend, frontend, and CI.

### 4.4 Verification

1. Write or run a schema smoke check before implementation changes.
2. Perform a clean dependency install and clean application startup.
3. Run backend pytest, frontend Vitest, and frontend production build.
4. Run MySQL initialization if MySQL is available and exercise authentication/schema startup after initialization.
5. Record all unavailable external dependencies separately from code failures.

---

## 5. Task breakdown

| # | Task | Est. | Depends on |
|---|------|------|------------|
| 1 | Audit SQLAlchemy models against `database.sql` for missing tables, columns, defaults, indexes, and foreign keys | 45 min | — |
| 2 | Write a clean-MySQL smoke-test checklist and any executable schema verification script needed for repeatability | 45 min | 1 |
| 3 | Correct `database.sql` and model/initialization inconsistencies found by the audit | 1 hr | 1, 2 |
| 4 | Verify `database.sql` creates a clean MySQL 8 database and that Flask initializes on the same schema | 1 hr | 3 |
| 5 | Audit pinned backend dependencies and add any missing runtime package needed for MySQL or environment startup | 30 min | — |
| 6 | Audit pinned frontend dependencies, scripts, and entry-point configuration | 30 min | — |
| 7 | Verify Flask startup and key API flows in the SQLite local configuration | 45 min | 5 |
| 8 | Verify React install, Vite startup, routing, API configuration, test run, and production build | 45 min | 6 |
| 9 | Update `.env.example` and setup documentation for local, MySQL, and hardware configuration | 45 min | 3, 5, 6 |
| 10 | Update MySQL, hardware, and security warnings in `README.md` with tested versus assumed behavior | 30 min | 4, 7, 8, 9 |
| 11 | Run backend tests, frontend tests, production build, and clean startup checks | 1 hr | 7, 8, 10 |
| 12 | Update Feature 7 and the current state report with verified pass/fail status | 30 min | 11 |

---

## 6. Risks & mitigations

| Risk | Likelihood | Impact | Mitigation |
|------|-----------|--------|------------|
| MySQL is unavailable in the development environment | High | Medium | Verify SQLite, provide an exact MySQL smoke procedure, and mark only MySQL validation blocked |
| SQLAlchemy creates or expects schema details that differ from `database.sql` | Medium | High | Compare models and SQL line by line and execute the database schema before Flask startup |
| Physical firmware uses a different `/json` contract or energy semantics | High | High | Document assumptions clearly and require hardware confirmation before treating readings as production-valid |
| Secrets or credentials are copied into tracked files | Low | Critical | Keep secrets in `.env`, retain `.env.example` placeholders, and add/verify secret ignore rules |
| Dependency versions are incompatible with the target Python or Node.js version | Medium | Medium | Pin manifests and verify clean installs with the documented runtimes |
| SQLite behavior passes but MySQL-specific SQL or constraints fail | Medium | High | Run MySQL smoke tests and avoid dialect assumptions in application queries |
| Setup instructions omit a required environment or startup step | Medium | Medium | Follow the guide from a clean directory and record every command used |

---

## 7. Success criteria

- [x] **G1 verified:** `database.sql` covers the current tables; MySQL runtime initialization is explicitly blocked because MySQL is unavailable.
- [x] **G2 verified:** Static schema review confirms the required ownership relationships, uniqueness constraints, and indexes.
- [ ] **G3 verified:** A clean dependency install remains unverified; installed dependencies run the backend/frontend suites successfully.
- [ ] **G4 verified:** Flask starts in SQLite mode; the configured MySQL URL cannot be runtime-tested in this environment.
- [x] **G5 verified:** Vite application tests pass and `npm run build` succeeds.
- [x] **G6 verified:** README documents local startup, secure environment configuration, API URL, database, hardware mapping, and tests.
- [ ] **G7 verified:** Local tests/build pass; MySQL runtime and physical hardware results remain blocked or unverified.
- [ ] Feature 7 checkboxes and the current state report reflect verified implementation, blockers, and remaining validation.

---

## 8. References

- `AGENT_MD_v1/spec.md` — Feature 7 and delivery acceptance criteria
- `AGENT_MD_v1/plan/rules.md` — plan lifecycle and test-first conventions
- `AGENT_MD_v1/plan/plans/PLAN-000_project_foundation.md` — setup foundation
- `AGENT_MD_v1/plan/reports/REPORT-000_project_foundation.md` — dependency and setup baseline
- `backend/app.py` — Flask entry point and SQLAlchemy configuration
- `backend/requirements.txt` — pinned backend dependencies
- `backend/test_app.py` — backend verification suite
- `frontend/package.json` — pinned frontend dependencies and scripts
- `frontend/src/main.jsx` — React entry point
- `frontend/src/App.jsx` — frontend routing and dashboard entry
- `frontend/src/App.test.jsx` — frontend verification suite
- `database.sql` — MySQL clean schema
- `.env.example` — environment template
- `README.md` — current setup guide
