# REPORT-002: Domestic Live Hardware Monitoring

**Plan:** PLAN-002
**Status:** Completed
**Completed:** 2026-11-28

---

## 1. Summary

Implemented the authenticated Domestic appliance workflow end to end: appliance creation, per-appliance IP configuration through `HARDWARE_IPS_JSON`, dashboard auto-connect, safe Flask polling, persisted readings, two-second UI refresh, per-appliance connection status, and immediate zero state on disconnect or poll failure. The browser no longer has an IP input field.

## 2. Goals vs. actuals

| Goal | Outcome | Evidence |
|---|---|---|
| G1: Configured IP auto-connects to its owned appliance | ✅ Met | Exact-name environment mapping, ownership-scoped APIs, auto-connect tests |
| G2: Poll every two seconds and display four live readings | ✅ Met | React polling and Voltage/Current/Power/Energy cards; frontend polling test |
| G3: Disconnect and failures reset readings/status | ✅ Met | Backend zero response on timeout/invalid data and frontend failure-reset test |
| G4: Hardware requests are bounded and restricted | ✅ Met | Private IP validation, redirects disabled, timeout capped at two seconds |
| G5: Automated tests cover normal and failure cases | ✅ Met | Backend hardware, validation, authorization tests and frontend polling/reset test |

## 3. Implementation

- `backend/app.py`: appliance, reading and ownership-scoped APIs; hardware response validation and timeout handling.
- `backend/test_app.py`: successful read persistence, invalid network targets, timeout, malformed data, role and ownership coverage.
- `frontend/src/App.jsx`: appliance status cards, dashboard auto-connect, two-second polling, live cards, and zero-on-failure state.
- `frontend/src/App.test.jsx`: verifies configured auto-connect, status display, removal of IP fields, polling, and reset to zero after a failed poll.
- `database.sql`, `README.md`, `.env.example`: reading schema and hardware contract/configuration.

The endpoint defaults to `/json`; valid responses contain non-negative numeric `voltage`, `current`, `power`, and cumulative `energy` in kWh. The physical firmware was unavailable, so its compatibility is not verified.

## 4. Verification

- Backend: **17 passed**.
- Frontend: **8 passed**.
- Frontend production build: passed.
- SQLite migration/schema inspection: passed.
- Physical device interaction: not run; no ESP32/sensor was available.

## 5. Remaining limitations

- Device endpoint and energy-field assumptions require confirmation against the actual firmware.
- MySQL runtime validation is tracked under PLAN-004.

