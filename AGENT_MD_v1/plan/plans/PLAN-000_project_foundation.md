# PLAN-000: Project Foundation and Security

**Created:** 2026-11-28
**Status:** In-Progress
**Addresses:** Establish a secure, reproducible foundation and MySQL data model before feature implementation begins.

---

## 1. Context & motivation

VoltWise is a greenfield React and Flask project. The specification identifies no existing source code, database, or deployment setup, so Feature 0 and Feature 7 must establish the repository structure, environment boundaries, dependencies, test runners, and database schema before application behaviour is built.

The plan uses the project root as the workspace and creates separate `frontend/` and `backend/` directories. It also creates only the foundation required for later plans; UI features, authentication, hardware polling, and dashboards are handled in PLAN-001 and PLAN-002.

---

## 2. Goals

- **G1:** A clean repository exists with `frontend/`, `backend/`, environment templates, and an appropriate `.gitignore`.
- **G2:** A MySQL schema script initialises users, appliances, energy readings, and any required relationship tables.
- **G3:** Backend configuration loads database and secret values only from environment variables.
- **G4:** React and Flask dependency manifests are pinned or reproducible and include test tooling.
- **G5:** A CI skeleton runs focused frontend and backend checks for every change.

---

## 3. Non-goals

- Landing page and authentication UI implementation — PLAN-001.
- Hardware polling and dashboard behaviour — PLAN-002.
- Enterprise and System Admin feature workflows beyond shared authorization foundations — PLAN-002.
- Production hosting or Docker deployment, unless it is required to make local setup reproducible.

---

## 4. Approach

### 4.1 Repository and configuration

1. Add `.gitignore` entries for `.env`, virtual environments, `node_modules/`, frontend build output, Python caches, coverage output, logs, and local database files.
2. Add `.env.example` with placeholder names for MySQL host, port, database, username, password, Flask secret, and hardware polling timeout.
3. Add backend settings loading from environment variables and frontend environment documentation only for public configuration.
4. Keep real credentials, local IP addresses, and secret values outside Git.

### 4.2 Application scaffolding

1. Initialise the React application inside `frontend/` with a documented start command.
2. Initialise the Flask application inside `backend/` with an application factory or equivalent focused structure.
3. Add pytest and React testing dependencies.
4. Pin critical dependencies and record exact versions in `backend/requirements.txt` and `frontend/package.json`.

### 4.3 MySQL schema

1. Create `database.sql` with users, appliances, and energy readings first.
2. Define role values for `Domestic`, `Enterprise`, and `System Admin`.
3. Store password hashes, never plaintext passwords.
4. Link appliances to users and energy readings to appliances, with timestamps and index fields for period aggregation.
5. Add foreign keys and safe delete behaviour appropriate to owned appliances and readings.

Example schema concepts:

```sql
CREATE TABLE users (... role ENUM('Domestic','Enterprise','System Admin') ...);
CREATE TABLE appliances (... user_id BIGINT ..., hardware_ip VARCHAR(45) ...);
CREATE TABLE energy_readings (... appliance_id BIGINT ..., voltage DOUBLE ..., recorded_at DATETIME ...);
```

### 4.4 CI baseline

1. Create a CI workflow that installs dependencies, runs backend tests, and builds or tests the React frontend.
2. Keep the workflow independently runnable locally for the first pass.
3. Add no deployment step until a target environment is specified.

---

## 5. Task breakdown

| # | Task | Est. | Depends on |
|---|------|------|------------|
| 1 | Create root `.gitignore`, backend/frontend directories, and `.env.example` | 30 min | — |
| 2 | Add backend configuration module that validates required environment variables | 45 min | 1 |
| 3 | Scaffold Flask application entry point and health route | 45 min | 2 |
| 4 | Write pytest fixture tests for configuration and health route | 45 min | 2, 3 |
| 5 | Scaffold React application entry point and test setup | 45 min | 1 |
| 6 | Write `database.sql` for users, appliances, and energy readings | 1 hr | — |
| 7 | Load the schema into a clean local MySQL database and verify constraints | 45 min | 6 |
| 8 | Add pinned backend requirements and frontend package dependencies | 45 min | 3, 5 |
| 9 | Add CI workflow for dependency install, tests, and frontend build | 45 min | 4, 5, 8 |
| 10 | Add local setup instructions for MySQL, Flask, and React | 45 min | 7, 8, 9 |
| 11 | Run all baseline checks and update project inventory/status | 30 min | 9, 10 |

---

## 6. Risks & mitigations

| Risk | Likelihood | Impact | Mitigation |
|------|-----------|--------|------------|
| Environment configuration differs across developer machines | Medium | High | Require `.env.example` and fail-fast configuration validation |
| Database schema is revised after feature work starts | Medium | Medium | Reserve users, appliances, readings, timestamps, roles, and foreign keys in this plan |
| Plaintext secrets enter Git | Medium | Critical | `.gitignore`, secret placeholders, and pre-implementation Git-history check |
| Dependency versions drift | Medium | Medium | Pin critical packages and lock frontend dependencies |
| CI skips real application checks because no tests exist | Medium | Medium | Start with configuration, health, and schema smoke tests; expand in later plans |

---

## 7. Success criteria

- [ ] **G1 verified:** `frontend/`, `backend/`, `.env.example`, and `.gitignore` exist and contain no secret values.
- [ ] **G2 verified:** `database.sql` creates all required tables and constraints in a clean MySQL database.
- [ ] **G3 verified:** Backend starts only with valid environment configuration and has no hardcoded credential values.
- [ ] **G4 verified:** Dependency installation succeeds from committed manifests.
- [ ] **G5 verified:** CI executes backend tests and the React build successfully.
- [ ] Setup instructions are sufficient to start MySQL, Flask, and React locally.
- [ ] `plan/current_state_report.md` is updated with the foundation result.

---

## 8. References

- `AGENT_MD/spec.md` — Feature 0 and Feature 7
- `AGENT_MD/plan/rules.md` — plan structure and test-first workflow
- `AGENT_MD/plan/plans/PLAN-000_project_foundation.md`
- `frontend/` — React application target
- `backend/` — Flask application target
- `database.sql` — MySQL schema deliverable
