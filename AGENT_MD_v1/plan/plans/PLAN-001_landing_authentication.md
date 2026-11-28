# PLAN-001: Landing Page and Role Authentication

**Created:** 2026-11-28
**Status:** Completed
**Addresses:** Deliver the public landing experience and secure registration/login flows with role-based routing.

---

## 1. Context & motivation

The VoltWise specification requires a responsive project showcase plus registration and login modals. Authentication must select the correct route and prevent unauthorized access: `/domestic`, `/enterprise`, or `/admin`.

PLAN-000 is a prerequisite because React and Flask scaffolding, the MySQL users table, environment configuration, and test tooling must exist first. This plan covers Features 1 and 2 and establishes shared protected-route behavior used by PLAN-002.

---

## 2. Goals

- **G1:** The responsive landing page explains VoltWise, displays the appliance-to-dashboard flow, and identifies all three user tiers.
- **G2:** Login and registration modals work with close, switch, blur, and dim behavior.
- **G3:** Registration validates required fields and creates a password-hashed user with a valid role.
- **G4:** Login creates authenticated server state or a token and routes users to their role-specific dashboard.
- **G5:** Flask and React both reject unauthorized role-route access.

---

## 3. Non-goals

- Live hardware polling — PLAN-002.
- Domestic live cards and consumption gauge — PLAN-002.
- Enterprise limit calculations and System Admin management workflows — PLAN-002.
- Social login, password reset, email verification, and OAuth providers.

---

## 4. Approach

### 4.1 Public landing page

1. Build a responsive React landing page with a header action area for Sign In and Register.
2. Present the project hero and the hardware flow as a clear visual sequence.
3. Render three compact role descriptions for Domestic, Enterprise, and System Admin.
4. Keep modal state in the React page and close it without remounting the application unexpectedly.

### 4.2 Authentication modals

1. Implement an accessible modal container with a close button and mutually switching login/register forms.
2. Apply a background overlay and `backdrop-filter: blur(8px)` while the modal is open.
3. Validate Name, Email, Password, and role on registration.
4. Validate Email and Password on login.
5. Show clear inline errors without exposing credential or account existence details.

### 4.3 Flask authentication

1. Add password hashing and verification with a maintained library.
2. Store the password hash only in MySQL.
3. Add registration and login REST endpoints.
4. Use server sessions or signed bearer tokens consistently; the final local implementation must document this choice.
5. Return the authenticated role and dashboard route from the backend.
6. Protect `/domestic`, `/enterprise`, and `/admin` APIs with role guards.

### 4.4 Role routing

1. Redirect to `/domestic`, `/enterprise`, or `/admin` only after the server confirms credentials.
2. Repeat role authorization in Flask, not only in React.
3. Add an unauthorized-route response and React fallback for denied or missing sessions.

---

## 5. Task breakdown

| # | Task | Est. | Depends on |
|---|------|------|------------|
| 1 | Write React tests for the landing role/flow content and auth button behavior | 45 min | PLAN-000 |
| 2 | Implement the responsive landing page and header actions | 1 hr | 1 |
| 3 | Write React tests for login/register modal open, close, switch, and blur state | 45 min | 1 |
| 4 | Implement accessible modal state and shared form components | 1 hr | 3 |
| 5 | Write pytest tests for registration validation and password hashing | 45 min | PLAN-000 |
| 6 | Implement registration endpoint and user persistence | 1 hr | 5 |
| 7 | Write pytest tests for login success, invalid credentials, and role routing | 45 min | 5 |
| 8 | Implement login endpoint and authenticated session/token state | 1 hr | 6, 7 |
| 9 | Add Flask role decorators or dependencies and test each role guard | 45 min | 8 |
| 10 | Add React protected routes and unauthorized fallback | 45 min | 4, 9 |
| 11 | Integrate modal submissions with backend APIs and verify redirects | 45 min | 6, 8, 10 |
| 12 | Run frontend and backend suites, fix regressions, and update state | 45 min | 11 |

---

## 6. Risks & mitigations

| Risk | Likelihood | Impact | Mitigation |
|------|-----------|--------|------------|
| React route protection is bypassed | Medium | Critical | Repeat role checks in every protected Flask endpoint |
| Password storage is insecure | Low | Critical | Hash passwords before persistence and test that plaintext is absent |
| Authentication state is lost during polling or route changes | Medium | Medium | Choose one documented session/token mechanism and use one API client wrapper |
| Modal accessibility is weak | Medium | Medium | Use dialog semantics, Escape handling, focus management, and labelled controls |
| Generic UI validation leaks user/account details | Medium | Low | Return specific field errors but non-specific credential errors |

---

## 7. Success criteria

- [ ] **G1 verified:** Landing page renders flow and all three roles at mobile and desktop widths.
- [ ] **G2 verified:** Login/register modals open, close, switch, and blur/dim the background.
- [ ] **G3 verified:** Valid registration is persisted with a hash and role; invalid input is rejected.
- [ ] **G4 verified:** Each role reaches only its intended route after successful login.
- [ ] **G5 verified:** Flask tests reject missing or mismatched roles with HTTP 401 or 403 as applicable.
- [ ] Frontend and backend tests pass without regressions.
- [ ] `plan/current_state_report.md` is updated.

---

## 8. References

- `AGENT_MD/spec.md` — Features 1 and 2
- `AGENT_MD/plan/rules.md` — test-first implementation and review conventions
- `frontend/` — landing page and protected React routes
- `backend/` — authentication and role APIs
- `database.sql` — users table
