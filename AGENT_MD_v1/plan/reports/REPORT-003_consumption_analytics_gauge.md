# REPORT-003: Consumption Analytics and Gauge

**Plan:** PLAN-003
**Status:** Completed
**Completed:** 2026-11-28

---

## 1. Summary

Implemented persisted cumulative-meter summaries for today, this week, this month, and total; the Domestic dashboard presents kWh values, one appliance selector, and one radial power gauge. Live hardware loss zeros the live cards and gauge without clearing stored history.

## 2. Goals vs. actuals

| Goal | Outcome | Evidence |
|---|---|---|
| G1: Display four kWh summaries | ✅ Met | Domestic dashboard summary cards |
| G2: Aggregate timestamped, owned readings with defined boundaries | ✅ Met | Ownership-checked API; tests cover empty history, today/week/month boundaries, and meter deltas |
| G3: Render exactly one gauge and selector | ✅ Met | Single shared selector and single responsive gauge; frontend test asserts one gauge |
| G4: Gauge represents selected appliance's live load | ✅ Met | Gauge and accessible value use selected appliance power in watts |
| G5: Disconnect zeros gauge while preserving history | ✅ Met | Gauge is driven by connected live state; summary API reads persisted history separately |

## 3. Semantics

- `energy` is treated as a cumulative kWh meter. A meter decrease is treated as a reset and the post-reset value is counted.
- Calendar summaries use `APP_TIMEZONE` (UTC by default); weeks start Monday.
- Period start boundaries are inclusive; empty histories return zero.
- The gauge represents instantaneous power in watts, with a 0–3 kW display range.

## 4. Verification

- Backend: **17 passed**, including a fixed-clock test for empty history and calendar period boundaries.
- Frontend: **8 passed**, including the single-gauge and failed-poll reset checks.
- Frontend production build: passed.

## 5. Remaining limitations

The cumulative-meter contract and physical sensor behavior must be confirmed against the actual firmware. MySQL runtime validation remains tracked under PLAN-004.

