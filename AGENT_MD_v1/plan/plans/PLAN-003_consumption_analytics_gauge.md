# PLAN-003: Consumption Analytics and Gauge

**Created:** 2026-11-28
**Status:** Completed
**Addresses:** Add accurate consumption period summaries and one interactive appliance speedometer gauge to the Domestic dashboard.

---

## 1. Context & motivation

PLAN-002 establishes timestamped appliance readings and the live Domestic dashboard. The specification's Feature 4 requires compact daily, weekly, monthly, and total energy summaries, an appliance selector, and exactly one interactive radial speedometer gauge. This plan builds those views from persisted readings rather than transient live state.

Period boundaries, timezone handling, and whether the readings' `energy` field is cumulative or interval-based are not yet specified. Those semantics must be confirmed and documented before writing aggregation logic, otherwise summaries can double-count or misclassify energy.

---

## 2. Goals

- **G1:** The Domestic dashboard displays Today's, Weekly, Monthly, and Total Energy Consumption in kWh.
- **G2:** Flask aggregates only valid timestamped readings belonging to the authenticated user's selected appliance(s), using documented period boundaries.
- **G3:** The interface contains exactly one responsive radial gauge and an appliance selector.
- **G4:** Gauge tooltip and displayed value correspond to the selected appliance's consumption/load history.
- **G5:** The gauge returns to zero immediately whenever the connected hardware reading state is disconnected or reset.

---

## 3. Non-goals

- Hardware connection, polling, or live reading card implementation — PLAN-002.
- Enterprise dashboards and limit alerts — PLAN-004.
- Predictive analytics, billing estimates, export/reporting, or configurable tariff calculation.

---

## 4. Approach

### 4.1 Reading semantics and aggregation

1. Confirm sensor energy semantics: cumulative meter value versus per-interval energy increment.
2. Document the timezone used for "Today" and calendar weeks/months; use one server-configured timezone consistently.
3. Define period boundary handling, including the start/end inclusivity and empty-period result.
4. Add a role-protected Flask summary endpoint that accepts an appliance selection and returns four kWh totals.
5. Scope database queries by authenticated user and appliance ownership; aggregate in SQL or a small tested service.
6. If `energy` is cumulative, calculate period usage from safe deltas and explicitly handle meter resets/rollovers; if interval-based, sum valid readings.
7. Keep live disconnected zeros separate from historical summaries so a sensor failure does not erase stored history.

### 4.2 Gauge and selector

1. Add a list endpoint for appliances visible to the authenticated Domestic user.
2. Add one appliance selector and one radial speedometer; do not render duplicate gauges per appliance.
3. Use accessible labels and tooltips with value and kWh or W unit appropriate to the gauge's selected metric.
4. Drive the gauge from the selected appliance's normalized load/history value.
5. Subscribe the gauge to PLAN-002 live status and reset its needle to zero synchronously when disconnected.

### 4.3 Testing

1. Write backend tests for daily, weekly, monthly, and total boundaries, empty histories, multiple appliances, and ownership.
2. Add tests for cumulative meter decreases/resets if cumulative readings are the confirmed contract.
3. Write frontend tests confirming exactly one gauge, appliance selection, tooltip values, and zero reset.

---

## 5. Task breakdown

| # | Task | Est. | Depends on |
|---|------|------|------------|
| 1 | Confirm `energy` semantics and project timezone; document decisions | 45 min | PLAN-002 |
| 2 | Write pytest tests for period boundaries, empty periods, and appliance ownership | 1 hr | 1 |
| 3 | Implement aggregation service for Today, Week, Month, and Total | 1 hr | 2 |
| 4 | Add authenticated Flask summary and user-owned appliance-list endpoints | 45 min | 3 |
| 5 | Write React tests for four summary values and appliance selector states | 45 min | 4 |
| 6 | Implement compact kWh summary metric cards and loading/error states | 1 hr | 5 |
| 7 | Write gauge tests for selected appliance, tooltip content, and disconnect reset | 45 min | PLAN-002 |
| 8 | Implement one responsive radial speedometer gauge and selector integration | 1 hr | 4, 7 |
| 9 | Verify history is retained when live status becomes disconnected | 30 min | 6, 8 |
| 10 | Run full focused tests/build and update implementation state | 45 min | 9 |

---

## 6. Risks & mitigations

| Risk | Likelihood | Impact | Mitigation |
|------|-----------|--------|------------|
| Cumulative and interval energy values are treated the same | Medium | High | Confirm semantics first and test the selected calculation, including meter resets |
| Period totals differ due to timezone or week-start assumptions | Medium | Medium | Document timezone and calendar-week rules; test boundary timestamps |
| Users can query another user's appliance data | Low | Critical | Scope every endpoint/query to the authenticated user and test forbidden IDs |
| Live failures erase useful historical data | Medium | Medium | Separate history aggregation from live connection state |
| Multiple gauge components render accidentally | Low | Low | Keep one gauge component in the Domestic analytics layout and assert count in UI tests |

---

## 7. Success criteria

- [x] **G1 verified:** All four kWh totals are displayed with correct labels and units.
- [x] **G2 verified:** Tests cover period boundaries, ownership, empty history, and the documented cumulative-meter semantics.
- [x] **G3 verified:** The rendered Domestic analytics page contains exactly one radial gauge and one appliance selector.
- [x] **G4 verified:** Selecting an appliance updates the gauge and tooltip to that appliance's data.
- [x] **G5 verified:** Disconnecting hardware immediately returns the needle to zero while preserving historical summaries.
- [x] Frontend and backend focused tests pass and `plan/current_state_report.md` is updated.

**Implementation note:** The backend treats hardware energy as a cumulative kWh meter, uses Monday-start calendar weeks, and applies the configured timezone (UTC by default). Meter resets count the post-reset meter value; these assumptions are documented in the setup guide.

---

## 8. References

- `AGENT_MD/spec.md` — Feature 4 and its acceptance criteria
- `AGENT_MD/plan/rules.md` — test-first plan conventions
- `AGENT_MD/plan/plans/PLAN-002_domestic_live_monitoring.md` — timestamped live readings and reset state
- `backend/app.py` — Flask APIs and SQLAlchemy models
- `database.sql` — timestamped energy reading table
