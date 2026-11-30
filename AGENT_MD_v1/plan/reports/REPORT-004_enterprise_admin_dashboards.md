# REPORT-004: Enterprise and System Admin Dashboards

**Plan:** PLAN-004
**Status:** In-Progress — implementation complete; MySQL runtime validation pending
**Updated:** 2026-11-28

---

## 1. Summary

Implemented Enterprise organization/building/room/appliance workflows, usage limits and alerts, plus System Admin user controls, active hardware connections, and persisted hardware settings. SQLite initialization and the complete frontend/backend test suites pass. MySQL is unavailable in this environment, so the MySQL schema and clean MySQL startup criterion remain unverified.

## 2. Goals vs. actuals

| Goal | Outcome | Evidence |
|---|---|---|
| G1: Enterprise sees only its organization's locations and usage | ✅ Met | Organization-scoped overview and isolation test |
| G2: Limits persist and threshold crossings show alerts | ✅ Met | Limit and alert models/API; threshold test |
| G3: Admin manages Domestic/Enterprise accounts and sees connections | ✅ Met | Admin user/connection APIs and dashboard |
| G4: Admin settings persist and invalid values are rejected | ✅ Met | Persisted timeout/endpoint settings with range validation |
| G5: Role and organization isolation are enforced | ✅ Met | Tests cover forbidden roles and access to another organization's room |
| G6: Database and documented setup work for clean local start | ⚠️ Partial | SQLite schema and migration verified; MySQL schema execution is not available locally |

## 3. Implementation

- `backend/app.py`: organization, building, room, limits, alerts, and settings models; Enterprise/Admin APIs; organization scoping and role checks.
- `backend/test_app.py`: Enterprise isolation, threshold alert, admin account and settings tests.
- `frontend/src/App.jsx`: Enterprise and System Admin dashboards and API integration.
- `frontend/src/styles.css`: dashboard layouts and responsive styling.
- `database.sql`: MySQL schema for organizations, locations, readings, limits, alerts, and settings.
- `README.md`, `backend/requirements.txt`, `.env.example`: setup and configuration guidance.

Each Enterprise registration currently creates a private organization. User management can disable or re-enable Domestic/Enterprise accounts; it does not permit promotion to System Admin through the management API.

## 4. Verification

- Backend: **17 passed**.
- Frontend: **8 passed**.
- Frontend production build: passed.
- SQLite schema inspection: passed; all nine expected application tables are present.
- MySQL server/client: unavailable, so no MySQL execution test was possible.

## 5. Remaining work

1. Run `database.sql` and the documented startup flow against a clean MySQL 8 instance.
2. Verify hardware readings with the actual ESP32 firmware.
3. Before public deployment, restrict System Admin account creation; public registration currently includes the System Admin role from the existing project requirements.

