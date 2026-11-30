# PLAN-006: System Admin Dashboard

**Created:** 2026-12-01
**Status:** Draft
**Addresses:** Implement the complete Feature 6 System Admin presentation, management workflows, and role-protected data integration.

---

## 1. Context & motivation

Feature 6 requires a dedicated, responsive System Administrator dashboard that gives account, hardware, energy, alert, and system visibility. The existing prototype includes basic `/api/admin` user, connection, and settings endpoints and a compact React management view, but it does not implement the required dashboard layout, overview cards, trend chart, Recent Alerts panel, three-column Device Status table, or Top Consumers bars.

The current Admin connection response may also expose appliance connection metadata, including the private hardware IP, which must not appear in the dashboard. This plan completes the presentation and safe API integration without changing ESP32 hosting or browser networking assumptions.

---

## 2. Goals

- **G1:** System Admin users see a responsive left sidebar with Dashboard, Device, and Logout controls and a top header.
- **G2:** The dashboard overview contains exactly Total Energy Today (kWh), Estimated Bill This Month (INR), and Current Power (W), with no Power Factor card.
- **G3:** A reusable kWh line chart changes among 1 Day, 1 Week, 1 Month, and 1 Year ranges.
- **G4:** Recent Alerts shows critical high voltage, high voltage, device offline, and system returned to normal states with clear indicators.
- **G5:** The Device Status table contains exactly Device ID, Status (`Online` / `Offline`), and Last Seen columns; no IP address is displayed.
- **G6:** Top Consumers renders horizontal bars with a consumer name and percentage or kWh.
- **G7:** All demonstration values are explicitly labelled “Demonstration data” and are replaced by live API data only after integration.
- **G8:** An administrator can list and enable/disable Domestic and Enterprise accounts and persist allowed system settings.
- **G9:** Active hardware is shown through stable device IDs and connection state, with private hardware IP values kept out of React.
- **G10:** React API calls use `VITE_API_BASE_URL` through a separate API service; Flask remains the only hardware-facing application.

---

## 3. Non-goals

- Implementing or changing physical ESP32 firmware.
- Changing cumulative kWh meter semantics or hardware polling behavior.
- Enterprise organization and limit implementation, already covered by Feature 5.
- Monthly Overview sections, monthly donut charts, or monthly usage cards.
- Power Factor metrics.
- Public IP configuration or direct browser access to ESP32 endpoints.
- Production hosting, Docker, billing provider integration, external alerts, or managing other System Admin accounts.

---

## 4. Approach

### 4.1 Frontend architecture

1. Create focused modules or components for metric cards, trend chart, alerts, device status, Top Consumers, user management, active connections, and settings.
2. Move all network access into `frontend/src/services/api.js`.
3. Read `VITE_API_BASE_URL` with a documented local-development fallback only inside the API service.
4. Represent devices by stable `id` and `status`, with no private IP property in component state or display code.
5. Keep one explicit demonstration-data flag/model until the relevant Admin APIs provide live values.

### 4.2 Dashboard layout

1. Replace the compact Admin view with a dedicated responsive layout using the VoltWise brand palette.
2. Add a left sidebar containing Dashboard, Device, and Logout controls.
3. Add a top header containing the page title and signed-in administrator identity.
4. Render exactly three overview cards and exclude every prohibited monthly or power-factor component.
5. Place the trend chart and Recent Alerts in the primary dashboard grid.
6. Place the three-column Device Status table and Top Consumers panel below or beside the primary panels.

### 4.3 Data and demonstration state

1. Use stable device records: ID, status, and last-seen timestamp.
2. Keep sample trend points, alert records, and Top Consumers behind an explicit demonstration-data banner or badge.
3. Transition each panel to Flask data when its endpoint exists; do not present mock values as live readings.
4. If API calls fail, show an empty/loading/error state and never silently render demonstration values as live.

### 4.4 Administration and authorization

1. Keep user management limited to Domestic and Enterprise accounts.
2. Reject role promotion or attempts to manage System Admin accounts.
3. Allow only enable/disable and the currently permitted account fields.
4. Preserve existing Flask settings validation and persist timeout and endpoint settings.
5. Serialize active hardware without IP addresses or unneeded hardware details.
6. Keep Flask `role_required("System Admin")` guards as the security boundary for every administrative route.

### 4.5 Verification

1. Write Vitest tests before the Admin UI implementation.
2. Assert exactly three overview cards and prohibited text/components are absent.
3. Assert exactly the three required Device Status columns.
4. Assert range controls update chart range and kWh labeling.
5. Assert demonstration values are visibly labelled.
6. Assert responsive rendering and no private hardware IP text in rendered output.
7. Add or extend pytest tests for safe connection serialization, non-admin denial, user restrictions, and settings persistence.

---

## 5. Task breakdown

| # | Task | Est. | Depends on |
|---|------|------|------------|
| 1 | Write pytest tests for admin-only route denial, safe connection serialization, account restrictions, and settings persistence | 1 hr | — |
| 2 | Extend or correct admin APIs to omit private IP values and reject unsupported account changes | 45 min | 1 |
| 3 | Write Vitest tests for exact overview cards, chart ranges, alerts, device columns, Top Consumers, and demonstration labeling | 1 hr | — |
| 4 | Extract and test a reusable frontend API service using `VITE_API_BASE_URL` | 45 min | 3 |
| 5 | Replace the hardcoded API base and route API calls through the API service | 30 min | 4 |
| 6 | Implement reusable overview metric-card and energy trend-chart components | 1 hr | 3, 5 |
| 7 | Implement Recent Alerts and device-safe Top Consumers components | 45 min | 3, 5 |
| 8 | Implement the three-column Device Status table using stable IDs and Last Seen values | 45 min | 2, 3 |
| 9 | Implement the Admin sidebar, top header, responsive grid, and navigation controls | 1 hr | 3 |
| 10 | Integrate Admin user management and system settings into the dedicated layout | 1 hr | 2, 9 |
| 11 | Integrate active hardware connections without rendering private IP fields | 45 min | 2, 8, 10 |
| 12 | Add explicit demonstration-data state and ensure API-failure states do not mislabel mock data | 45 min | 6, 7, 8 |
| 13 | Run focused backend/frontend tests, production build, and responsive manual checks | 1 hr | 10, 11, 12 |
| 14 | Update the current state report and feature status with verified outcomes | 30 min | 13 |

---

## 6. Risks & mitigations

| Risk | Likelihood | Impact | Mitigation |
|------|-----------|--------|------------|
| Dashboard adds forbidden Power Factor or monthly sections | Medium | Medium | Write exact DOM assertions and omit these components from the design |
| IP address text leaks into the React view or API response | Medium | High | Remove private IP fields from the admin connection serializer and test rendered text |
| Demonstration data is mistaken for live measurements | Medium | High | Add a persistent visible demonstration-data label and separate API loading/error states |
| Chart range state does not update visible data | Low | Medium | Test each selector and assert range labels and kWh units |
| Basic existing Admin UI is mistaken for full Feature 6 completion | Medium | Medium | Replace it rather than extending with unrelated panels |
| Admin endpoints can be called through direct HTTP by non-admin users | Low | Critical | Keep role decorators and explicit 403 tests as the server-side boundary |
| Device data becomes hardcoded to one appliance | Medium | Medium | Use stable-ID device arrays and reusable components that can accept collections |
| Environment API configuration differs in tests or production | Medium | Medium | Centralize URL resolution in one tested API service |

---

## 7. Success criteria

- [ ] **G1 verified:** The sidebar, header, Dashboard/Device/Logout controls, and responsive layout render and navigate correctly.
- [ ] **G2 verified:** The overview contains exactly three required cards and no Power Factor card.
- [ ] **G3 verified:** The trend chart supports and visually updates 1 Day, 1 Week, 1 Month, and 1 Year, with kWh labels.
- [ ] **G4 verified:** Recent Alerts includes the required alert states and clear status indicators.
- [ ] **G5 verified:** The Device Status table has exactly Device ID, Status, and Last Seen columns and no IP address.
- [ ] **G6 verified:** Top Consumers renders horizontal bars with names and percentage or kWh values.
- [ ] **G7 verified:** Mock values are visibly identified as demonstration data.
- [ ] **G8 verified:** Admin can list and enable/disable Domestic and Enterprise accounts; settings persist.
- [ ] **G9 verified:** Active hardware is linked by stable ID and status, without private IP display.
- [ ] **G10 verified:** API calls use `VITE_API_BASE_URL` through a separate service and Flask is the only hardware-facing application.
- [ ] Focused and full backend/frontend suites pass and the frontend production build succeeds.

---

## 8. References

- `AGENT_MD_v1/spec.md` — Feature 6 and System Admin acceptance criteria
- `AGENT_MD_v1/plan/rules.md` — plan lifecycle and test-first conventions
- `AGENT_MD_v1/plan/plans/PLAN-004_enterprise_admin_dashboards.md` — prior combined dashboard implementation
- `AGENT_MD_v1/plan/reports/REPORT-004_enterprise_admin_dashboards.md` — prior implementation evidence
- `backend/app.py` — Admin role guards, user management, active connections, and settings APIs
- `backend/test_app.py` — backend role and dashboard endpoint tests
- `frontend/src/App.jsx` — current compact Admin dashboard implementation
- `frontend/src/App.test.jsx` — current frontend tests
- `frontend/src/styles.css` — existing VoltWise palette and responsive styles
- `.env.example` — backend and frontend environment configuration guidance
