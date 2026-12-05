# PLAN-005: Enterprise and System Admin Dashboards

**Created:** 2026-12-01
**Status:** Completed
**Addresses:** Complete specification Features 5 and 6 with organization-scoped Enterprise controls and a responsive, role-protected System Admin dashboard.

---

## 1. Context & motivation

The specification's Features 5 and 6 add organization-level energy monitoring and system administration. The current prototype already has Enterprise models and API routes plus a basic Enterprise and Admin React view, but the implementation does not yet satisfy the complete Feature 6 presentation contract.

PLAN-004 established the initial organization, limit, alert, user, connection, and settings implementation. This plan closes the remaining gaps: verify Enterprise isolation and period behavior, complete the dedicated Admin dashboard, remove private hardware details from the interface, restrict public privilege elevation, and add environment-based API configuration.

---

## 2. Goals

- **G1:** An authorized Enterprise user can create buildings and rooms, assign appliances, view organization usage, and manage daily, weekly, or monthly limits.
- **G2:** Enterprise limit crossings create visible alerts without exposing another organization's buildings, rooms, appliances, limits, or readings.
- **G3:** The System Admin dashboard renders a responsive dedicated interface with exactly three overview cards: Total Energy Today, Estimated Bill This Month, and Current Power.
- **G4:** The Admin dashboard includes an energy trend range selector, Recent Alerts, a three-column Device Status table, Top Consumers, and no monthly overview, donut chart, Power Factor, or IP address content.
- **G5:** Demonstration values are explicitly labelled as demonstration data until the relevant Flask APIs are connected.
- **G6:** System Admin users can list and deactivate/activate Domestic and Enterprise accounts, inspect linked active hardware, update allowed settings, and cannot change users into System Admin accounts.
- **G7:** Public registration cannot create a System Admin account; administrative account creation or role promotion requires a protected administrative action.
- **G8:** Frontend API access uses a separate service module and an environment-configured Flask base URL; direct browser access to ESP32 endpoints is not added.

---

## 3. Non-goals

- Physical ESP32 firmware changes or confirmed `/json` response contracts.
- MySQL runtime deployment and hardware validation, covered by remaining Feature 7 work.
- External billing providers, invoice processing, email/SMS alerts, or push notifications.
- Multi-factor authentication, single sign-on, organization invitations, or multi-user Enterprise administration.
- Managing other System Admin accounts.
- Docker, production hosting, cloud monitoring, or production CI deployment.

---

## 4. Approach

### 4.1 Enterprise completion

1. Keep the v1 model of one private organization per Enterprise registration.
2. Preserve building, room, and appliance ownership by `organization_id`; keep every Enterprise query inside the authenticated user's organization.
3. Use documented calendar semantics for daily, weekly, and monthly limits: UTC by default, Monday-start weeks, and cumulative meter deltas.
4. Keep alert uniqueness per limit and period key so repeated overview requests do not duplicate alerts.
5. Test cross-organization, inactive-user, invalid limit, invalid hierarchy, and duplicate alert behavior before UI work.

### 4.2 System Admin dashboard

1. Create focused frontend modules for the API client, user table, active connections, settings, overview cards, trend chart, alerts, device table, and Top Consumers.
2. Render a dedicated left sidebar with Dashboard, Device, and Logout controls and a responsive top header.
3. Apply the approved palette: Dark Espresso `#2B2118`, Mocha Brown `#59402B`, Caramel Brown `#89613A`, Golden Sand `#B58B56`, Warm Beige `#D8B98A`, and Ice Blue `#F3E8D3`.
4. Replace the basic Admin implementation with the specified overview contract rather than extending it with unrelated cards or sections.
5. Keep stable-ID-oriented device data and clearly separate demonstration state from live API state.

### 4.3 API and security boundaries

1. Move `API` configuration from `App.jsx` into `frontend/src/services/api.js` and read `VITE_API_BASE_URL`.
2. Keep ESP32 private IP values in backend configuration and database records; expose only appliance/device IDs, names, status, and safe timestamps to React.
3. Centralize role checks in Flask. Protected navigation in React remains presentation-only.
4. Restrict registration to `Domestic` and `Enterprise`; reject public `System Admin` registration and reject role promotion in user-management APIs.
5. Return safe 403 responses for non-admin routes and 404 responses for inaccessible Enterprise resources.

### 4.4 Verification

1. Follow test-first task ordering for backend and frontend behavior.
2. Run focused pytest and Vitest suites first, then the full suites and frontend production build.
3. Verify forbidden routes and cross-organization reads explicitly.
4. Confirm the rendered DOM contains only the required Admin cards and only the Device ID, Status, and Last Seen table columns.
5. Update the current state report and Feature Index only after implementation verification.

---

## 5. Task breakdown

| # | Task | Est. | Depends on |
|---|------|------|------------|
| 1 | Write/extend pytest tests for Enterprise organization isolation, hierarchy ownership, limit validation, and alert uniqueness | 1 hr | — |
| 2 | Fix Enterprise backend gaps found by the focused tests and preserve cumulative-period semantics | 1 hr | 1 |
| 3 | Write pytest tests for public registration role restrictions and admin role-promotion prevention | 45 min | — |
| 4 | Restrict public registration and enforce allowed admin user updates | 45 min | 3 |
| 5 | Write pytest tests for admin user listing, active hardware data, settings validation, and non-admin denial | 1 hr | — |
| 6 | Complete and verify role-protected admin APIs; remove hardware IP fields from API responses used by the dashboard | 1 hr | 5 |
| 7 | Add Vitest tests for the environment API service and the exact Enterprise/Admin UI contracts | 1 hr | 2, 4, 6 |
| 8 | Add `frontend/src/services/api.js` and replace hardcoded API calls with environment-based access | 45 min | 7 |
| 9 | Implement the dedicated responsive Admin layout, sidebar, header, and logout navigation | 1 hr | 7, 8 |
| 10 | Implement the three overview cards and energy trend chart with 1 Day, 1 Week, 1 Month, and 1 Year ranges | 1 hr | 9 |
| 11 | Implement labelled demonstration Recent Alerts, the three-column Device Status table, and Top Consumers | 1 hr | 9 |
| 12 | Complete Admin user management, active hardware view, and persisted settings controls | 1 hr | 6, 8 |
| 13 | Verify Enterprise UI, limit submission, alert display, and appliance status behavior | 45 min | 2, 8 |
| 14 | Run backend/frontend suites and production build; fix only failures caused by this plan | 1 hr | 10, 11, 12, 13 |
| 15 | Update `AGENT_MD_v1/plan/current_state_report.md`, the Feature Index, and implementation references | 30 min | 14 |

---

## 6. Risks & mitigations

| Risk | Likelihood | Impact | Mitigation |
|------|-----------|--------|------------|
| Cross-organization Enterprise data leaks through hierarchy or appliance IDs | Medium | Critical | Scope every lookup to `organization_id` and test separate organizations before UI integration |
| Limit period usage is calculated differently in Enterprise and Domestic views | Medium | High | Reuse existing cumulative-meter and period-boundary logic; test equivalent boundaries |
| Alert rows are duplicated or stale | Medium | Medium | Maintain the limit/period uniqueness constraint and update usage on the existing period row |
| Public registration still creates System Admin accounts | Medium | Critical | Reject System Admin roles in public registration tests and deployment configuration |
| Admin dashboard accidentally reuses forbidden monthly or power-factor components | Medium | Medium | Write DOM assertions for exact cards and table columns, and exclude prohibited sections |
| Private hardware IP is exposed by an API or state object | Medium | High | Audit admin connection serialization and React rendering; expose only safe device metadata |
| Demonstration data is mistaken for live readings | Medium | High | Display an explicit “Demonstration data” label adjacent to every mock panel |
| API base URL differs across local and test environments | Medium | Medium | Default to a local development URL only in the API service and support `VITE_API_BASE_URL` in tests/build |

---

## 7. Success criteria

- [x] **G1 verified:** Enterprise tests and UI checks prove building/room/appliance organization and limit CRUD behavior.
- [x] **G2 verified:** A test organization cannot read or mutate another organization's resources, and repeated limit checks do not duplicate alerts.
- [x] **G3 verified:** The rendered Admin overview has exactly the three required cards and no extra overview metric.
- [x] **G4 verified:** Range controls, alerts, a three-column status table, and Top Consumers render; prohibited sections and columns are absent.
- [x] **G5 verified:** Demonstration-only analytics are explicitly labelled.
- [x] **G6 verified:** Admin account controls and settings persist, while non-admin requests receive 403 and System Admin promotion is rejected.
- [x] **G7 verified:** Public registration cannot submit or create a System Admin account; an operator-only CLI command provisions admins.
- [x] **G8 verified:** Frontend API calls use the environment-configured service module and no ESP32 IP is returned or rendered.
- [x] Focused and full test suites pass, and the frontend production build succeeds.
- [x] The plan report and current state report are updated with verified outcomes.

---

## 8. References

- `AGENT_MD_v1/spec.md` — Features 5 and 6
- `AGENT_MD_v1/plan/rules.md` — plan lifecycle and test-first conventions
- `AGENT_MD_v1/plan/plans/PLAN-004_enterprise_admin_dashboards.md` — prior combined implementation
- `AGENT_MD_v1/plan/reports/REPORT-004_enterprise_admin_dashboards.md` — prior implementation evidence
- `backend/app.py` — Enterprise/Admin models and role-protected APIs
- `frontend/src/App.jsx` — current Enterprise/Admin React implementations
- `frontend/src/App.test.jsx` — current frontend dashboard tests
- `backend/test_app.py` — current role and organization backend tests
- `database.sql` — organization, limit, alert, user, appliance, and reading schema
