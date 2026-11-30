# PLAN-004: Enterprise and System Admin Dashboards

**Created:** 2026-11-28
**Status:** In-Progress
**Addresses:** Deliver role-protected Enterprise monitoring and controls, System Admin management tools, and integrated setup verification.

---

## 1. Context & motivation

The specification's Features 5 and 6 require different capabilities for Enterprise and System Admin users. These dashboards rely on PLAN-001 role authentication and on appliance/readings data from PLAN-002 and PLAN-003. The existing code currently contains only placeholder dashboard content and minimal role-protected endpoints.

This plan delivers Enterprise views for multiple rooms/buildings, energy limits, and over-usage alerts; administrator workflows for Domestic/Enterprise users, active connections, and system settings; and final end-to-end setup checks. Because the spec does not define organizational membership or room/building structure, the data model and ownership rules must be agreed and documented before implementation.

---

## 2. Goals

- **G1:** An authorized Enterprise user can view the rooms/buildings and appliance consumption within their organization.
- **G2:** Enterprise users can create, update, and view consumption limits; exceeding a limit produces a visible alert.
- **G3:** System Admin users can list and manage Domestic and Enterprise accounts and view active hardware connections.
- **G4:** System Admin users can update persisted system settings through role-protected APIs.
- **G5:** Domestic and Enterprise accounts cannot invoke administrator-only operations or read another organization's data.
- **G6:** The delivered application, database schema, dependencies, and setup instructions work together in a clean local setup.

---

## 3. Non-goals

- General hardware polling and Domestic gauge implementation — PLAN-002 and PLAN-003.
- External notifications, billing, multi-factor authentication, or SSO.
- Production cloud deployment, monitoring, and hosting-specific operations.
- Admin functionality for managing other System Admin accounts unless separately approved.

---

## 4. Approach

### 4.1 Enterprise organization model

1. Confirm whether an Enterprise account represents one organization and how users join it; document the initial v1 membership policy.
2. Add the minimum MySQL/SQLAlchemy entities required for organizations, rooms/buildings, appliances, and consumption limits.
3. Ensure all Enterprise queries are scoped to the current user's organization.
4. Add authenticated Enterprise endpoints for summaries and limit CRUD.
5. Evaluate usage using PLAN-003 period semantics and create or update an alert when the relevant configured threshold is exceeded.
6. Build a responsive Enterprise view for room/building summaries, limits, and alerts.

### 4.2 System Admin operations

1. Add administrator-only endpoints for listing Domestic/Enterprise users, updating allowed account fields/status, and viewing active hardware connections.
2. Reject attempts to promote users to System Admin through ordinary user-management operations.
3. Add a narrowly scoped settings model/API for settings explicitly used by the application; validate values at the API boundary.
4. Build an admin dashboard with user management, hardware connection status, and system settings.
5. Add audit-relevant timestamps and record actor IDs for administrative changes where the schema supports them.

### 4.3 Authorization, delivery, and verification

1. Centralize and test role checks in Flask; React protected navigation is not the security boundary.
2. Return safe error responses for missing roles, inaccessible organizations, and invalid settings.
3. Verify both MySQL schema installation and the documented SQLite local-development path.
4. Complete setup docs for dependency install, `.env`, database initialization, and starting both servers.
5. Run clean-start tests and report unresolved production-specific configuration.

---

## 5. Task breakdown

| # | Task | Est. | Depends on |
|---|------|------|------------|
| 1 | Define Enterprise organization membership, room/building hierarchy, and limit period semantics | 45 min | PLAN-003 |
| 2 | Write pytest tests for organization-level isolation and Enterprise role access | 45 min | 1 |
| 3 | Add organization, room/building, limit, and alert schema/model changes | 1 hr | 2 |
| 4 | Implement Enterprise summary and limit APIs with over-usage alert evaluation | 1.5 hr | 3 |
| 5 | Write React tests for Enterprise summaries, limit form, and alert visibility | 45 min | 4 |
| 6 | Implement Enterprise dashboard UI and API integration | 1.5 hr | 5 |
| 7 | Write pytest tests for admin user operations, hardware view, and settings authorization | 1 hr | PLAN-001, PLAN-002 |
| 8 | Implement admin-only user, active-connection, and settings APIs | 1.5 hr | 7 |
| 9 | Write React tests for admin views and forbidden states | 45 min | 8 |
| 10 | Implement System Admin dashboard and management UI | 1.5 hr | 9 |
| 11 | Update `database.sql` and validate schema against a clean MySQL database | 1 hr | 3, 8 |
| 12 | Finalize README setup instructions and clean local startup verification | 45 min | 6, 10, 11 |
| 13 | Run full backend/frontend suites and update state/inventory | 1 hr | 12 |

---

## 6. Risks & mitigations

| Risk | Likelihood | Impact | Mitigation |
|------|-----------|--------|------------|
| Enterprise organization membership is undefined | High | High | Resolve and document the minimum v1 membership model before schema changes |
| Cross-organization data exposure | Medium | Critical | Enforce organization scoping in service/query layers and test access using separate organizations |
| Limit alerts trigger repeatedly or incorrectly | Medium | High | Define period/threshold semantics and make alert creation idempotent |
| Admin operation becomes privilege escalation | Low | Critical | Restrict editable roles and prevent ordinary API promotion to System Admin |
| Settings are changed to invalid or unsafe values | Medium | High | Whitelist setting keys, validate types/ranges, and test invalid submissions |
| MySQL and SQLite behavior differ | Medium | Medium | Run schema smoke tests against MySQL and retain backend tests for SQLite local development |

---

## 7. Success criteria

- [x] **G1 verified:** Enterprise dashboard shows only the current organization’s rooms/buildings and usage.
- [x] **G2 verified:** Limits persist and threshold crossings show an alert according to documented period semantics.
- [x] **G3 verified:** Admin can manage Domestic/Enterprise accounts and inspect active hardware connections.
- [x] **G4 verified:** Admin settings persist and invalid settings are rejected.
- [x] **G5 verified:** Tests prove role enforcement and organization isolation, including forbidden cross-organization requests.
- [ ] **G6 verified:** SQLite schema initialization and local setup are verified; MySQL schema execution and clean startup remain unverified because MySQL is unavailable in this environment.
- [x] Full backend and frontend suites pass; `plan/current_state_report.md` and the Feature Index are updated.

**Status:** In-Progress — feature implementation and SQLite verification are complete; MySQL runtime validation remains blocked by the missing local MySQL service.

---

## 8. References

- `AGENT_MD/spec.md` — Features 5, 6, and 7
- `AGENT_MD/plan/rules.md` — test-first plan conventions and lifecycle
- `AGENT_MD/plan/plans/PLAN-001_landing_authentication.md` — role authentication
- `AGENT_MD/plan/plans/PLAN-002_domestic_live_monitoring.md` — appliances and active hardware connections
- `AGENT_MD/plan/plans/PLAN-003_consumption_analytics_gauge.md` — kWh period semantics and readings
- `backend/app.py` — Flask API, authentication, and current database models
- `database.sql` — MySQL schema
- `README.md` — local setup instructions
