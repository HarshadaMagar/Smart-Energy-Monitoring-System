# REPORT-007: Database, Setup, and Delivery

**Plan:** PLAN-007
**Status:** Local validation complete; MySQL validation blocked
**Completed:** 2026-12-04
**Author:** Copilot

---

## 1. Summary

Verified the available SQLite, Flask, React, setup-documentation, and test/build workflows. The MySQL client/service and physical ESP32 are unavailable here, so their runtime checks remain explicitly blocked rather than claimed as passed.

## 2. Goals vs. actuals

| Goal | Outcome | Evidence |
|---|---|---|
| G1-G2: MySQL schema and constraints | ⚠️ Static review only | `database.sql` covers the current SQLAlchemy models; MySQL runtime unavailable |
| G3-G5: Dependency manifests and application startup | ⚠️ Local path verified | Backend tests, Flask health, frontend tests/build passed; clean dependency reinstall was not run |
| G6: Setup guide and environment configuration | ✅ Met | README documents secure secret creation, local startup, admin provisioning, API URL, database, and hardware configuration |
| G7: Available verification | ⚠️ Partial | SQLite path and all suites pass; MySQL and physical hardware remain blocked |

## 3. Changes made

- `backend/app.py` — requires a non-test `FLASK_SECRET` of at least 32 characters and supports the local operator provisioning command.
- `.env.example` and `frontend/.env.example` — document backend/API configuration and use contact placeholders.
- `frontend/src/services/api.js` — reads `VITE_API_BASE_URL`.
- `README.md` — records secure local secret generation, backend/frontend startup, admin provisioning, and environment configuration.
- `database.sql` — statically checked against the SQLAlchemy tables and constraints; no schema change was needed.

## 4. Testing & validation

- Backend: `python -m pytest -q` — **24 passed**.
- Frontend: `npm test` — **13 passed**; `npm run build` — passed.
- Flask started with the local SQLite configuration and `/api/health` returned HTTP 200.
- `python -m flask --app app:create_app create-system-admin --help` succeeded.
- MySQL executable/service is unavailable; physical ESP32 firmware is not available.

## 5. Known issues & follow-ups

- PLAN-007 remains **In-Progress** until MySQL 8 schema/startup verification and a clean dependency install can run.
- Confirm the ESP32 `/json` response and cumulative kWh field with physical firmware.
- Public Admin signup is disabled; create System Admin users with the documented operator-only Flask CLI command.

## 6. Metrics

Not applicable; no implementation or dependency metrics changed.

## 7. Lessons learned

Feature 7 should report local SQLite, external MySQL, and physical hardware verification separately. Reproducible setup commands do not prove external runtime compatibility.
