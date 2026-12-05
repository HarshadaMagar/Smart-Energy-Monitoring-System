# VoltWise — Project Specification

> **Version:** 1.1
> **Created:** 2026-11-28
> **Last Updated:** 2026-12-04
> **Status:** 🟢 Local prototype implemented; MySQL and hardware validation pending
>
> Living document — the AI agent updates **Codebase Inventory**, **Decision Log**, and **Current Focus**
> at the end of every working session. Do not edit those sections manually.

---

## Current Focus

- Per-appliance private IPs are configured in `HARDWARE_IPS_JSON`; dashboards auto-connect and show each appliance's status without an IP input.
- Domestic monitoring and analytics, Enterprise/Admin dashboards implemented and tested locally; Admin analytics are labelled as demonstrations.
- Public Admin signup is disabled; operators provision Admin accounts through the Flask CLI.
- Validate the delivered MySQL schema and physical ESP32 contract when those services/devices are available.

---

## ⚠️ Remaining Validation (Before Hardware/MySQL Deployment)

- [ ] Confirm the `/json` endpoint and cumulative kWh field against the physical Arduino/ESP32 firmware.
- [ ] Execute `database.sql` and the documented startup flow against a clean MySQL 8 instance.
- [x] Require a random Flask secret outside tests and prevent public registration as System Admin; operator provisioning is documented.

---

## Project Overview

VoltWise is an appliance-level electricity monitoring platform with the motto **“Monitor Electricity. Understand Usage. Reduce Waste.”** It connects an Arduino/ESP32 and an energy sensor, such as a PZEM-004T, to a responsive React web application over local Wi-Fi. The system presents live voltage, current, power, and energy readings and translates them into daily, weekly, monthly, and total consumption insights.

The platform supports domestic users monitoring individual appliances, enterprise users monitoring multiple rooms or buildings and managing consumption limits, and system administrators managing users and active hardware connections. Flask provides REST APIs, authentication, role routing, live hardware polling, and data aggregation, while MySQL stores users, appliances, and energy readings.

The System Administrator dashboard is a professional, responsive React.js interface with a left sidebar, top header, dashboard cards, charts, alerts, and a device-status table. It focuses on the administrator dashboard layout and uses clearly identified demonstration data while the Flask and hardware integrations are unavailable. The interface must support the one ESP32/PZEM-004T appliance currently measured and be structured so additional devices can be added later.

### Problem Statement

Traditional whole-home meters show aggregate consumption but make it difficult to determine which appliances consume energy, when wastage occurs, or whether usage exceeds an intended limit. VoltWise solves this by linking a named appliance to a local hardware device and presenting real-time readings and consumption history in a role-specific dashboard.

### Target Users

- **Domestic users:** monitor one or more appliances, connect or disconnect hardware by IP address, view live readings, review consumption summaries, and select appliances in a speedometer gauge.
- **Enterprise users:** monitor multiple rooms or buildings, set consumption limits, and review over-usage alerts.
- **System administrators:** manage Domestic and Enterprise accounts, view active hardware connections, and control system settings.

Updated branding uses a golden-yellow lightning bolt and matching hexagonal border (`#FFD600`) on a Dark Espresso (`#2B2118`) background. The logo text uses Warm Beige (`#D8B98A`) and the tagline is **SMART ENERGY MANAGEMENT**; the descriptor is **Know where every watt goes.**

### Current Operational Reality (as of 2026-11-28)

The local React/Flask prototype includes authentication, role-specific dashboards, local hardware polling, analytics, Enterprise limits/alerts, and Admin settings. SQLite is verified; MySQL runtime behavior and physical hardware compatibility remain unverified.

---

## Success Criteria (v1.0)

- [ ] The landing page loads responsively and presents the appliance-to-dashboard hardware flow and all three user roles.
- [ ] Login and registration modals open and close correctly, apply the background blur/dim effect, and switch between each other.
- [ ] Registration validates required fields and stores a user with `Domestic`, `Enterprise`, or `System Admin` role.
- [ ] Valid credentials redirect to `/domestic`, `/enterprise`, or `/admin` according to the authenticated role.
- [ ] A Domestic dashboard auto-connects configured appliance IPs, polls live readings every two seconds, and displays voltage, current, power, and energy.
- [ ] Receiving an unreachable or invalid hardware response resets all live cards and the gauge to zero within two polling intervals; each appliance shows its own connection status.
- [ ] The Domestic dashboard shows Today, Weekly, Monthly, and Total energy summaries plus one interactive appliance speedometer gauge.
- [ ] Enterprise users can view rooms/buildings, set consumption limits, and see over-usage alerts.
- [ ] System administrators can manage Domestic and Enterprise users, view active connections, and update system settings.
- [ ] The System Administrator dashboard renders responsively with the Dashboard, Device, and Logout sidebar navigation.
- [ ] The administrator overview displays only Total Energy Today, Estimated Bill This Month, and Current Power cards.
- [ ] The administrator dashboard includes an energy trend chart with 1 Day, 1 Week, 1 Month, and 1 Year ranges and excludes Power Factor.
- [ ] Recent alerts and device status are displayed; the device table contains only Device ID, Status, and Last Seen, with no IP address column or IP address text.
- [ ] The dashboard includes Top Consumers horizontal bars and excludes every Monthly Overview, monthly donut, and monthly usage component.
- [ ] The React application uses a separate API service and environment-configured backend URL, with clearly labeled demonstration data before the API is connected.
- [ ] Flask remains responsible for receiving ESP32 readings and persisting them to MySQL; the dashboard does not assume that React is hosted on the ESP32.
- [ ] MySQL contains complete tables for users, appliances, and energy readings; `database.sql` can initialise a clean database.
- [ ] The React and Flask applications start using their dependency manifests and documented setup instructions.

---

## Constraints & Non-Negotiables

- **Team:** Small project team or individual developer.
- **Timeline:** Not specified.
- **Budget:** Not specified.
- **Compliance:** No regulated data or compliance framework is specified for v1.
- **Non-negotiables:** Responsive web UI; React frontend; Flask REST backend; MySQL database; local Arduino/ESP32 Wi-Fi connectivity; strict zero-reset behavior when hardware is disconnected or unreachable.
- **Administrator dashboard palette:** Dark Espresso `#2B2118`, Mocha Brown `#59402B`, Caramel Brown `#89613A`, Golden Sand `#B58B56`, Warm Beige `#D8B98A`, and Ice Blue `#F3E8D3`; do not use a dark page background.
- **Dashboard exclusions:** No Power Factor, IP Address column or IP address display, Monthly Overview section, monthly consumption donut chart, or monthly usage card.
- **Hardware scope:** The dashboard supports one ESP32/PZEM-004T appliance now and must use device-oriented models/components that can scale to multiple devices.
- **Networking:** The ESP32 access point is `EnergyMeter` at `192.168.4.1`, but this address must not be hardcoded in React; the frontend is separate from firmware and uses a configurable backend API URL.

---

## Tech Stack

### Current (what exists today)

| Layer | Technology | Notes |
|---|---|---|
| Language | JavaScript and Python | React frontend and Flask backend |
| Framework | React/Vite and Flask | Local prototype implemented |
| Database | SQLite locally; MySQL target | SQLite verified; MySQL not yet runtime-validated |
| Auth | Flask session authentication | Password hashes and role guards |
| Frontend | React | Role dashboards and responsive styles |
| Testing | pytest and Vitest | Backend/frontend suites passing |
| Containerisation | None | Optional for v1 |
| CI/CD | None | A basic pipeline is required for the project foundation |

### Target (what we are building toward)

| Layer | Technology | Notes |
|---|---|---|
| Language | JavaScript/React and Python | Frontend and backend languages |
| Framework | React.js, Flask | Modular frontend components and REST APIs |
| Database | MySQL | `database.sql` must create all required tables |
| Auth | Session or token-based Flask authentication | Credentials validated by the backend; password data must be hashed |
| Frontend | Responsive CSS or Tailwind, interactive radial gauge | Mobile and desktop browser support |
| Testing | React testing tools and pytest | Test live polling, reset behavior, auth, and aggregation |
| Containerisation | Docker optional | Not specified as mandatory |
| CI/CD | GitHub Actions or equivalent | Run dependency, test, and build checks |

---

## Architectural Principles

- **Backend-owned hardware access:** Browser clients must call Flask APIs; they must not be required to expose or bypass hardware endpoint connectivity directly.
- **Strict disconnected state:** Any disconnect, removal, invalid IP, timeout, or polling error must synchronously publish zero values to live readings and the gauge.
- **Role separation:** Domestic, Enterprise, and System Admin capabilities must be routed and enforced server-side.
- **Database-primary history:** MySQL is authoritative for users, appliances, aggregated readings, alerts, and system data.
- **Modular components:** Keep React views, dashboard cards, gauge, authentication modals, and API clients in focused reusable modules.
- **TDD:** Write focused tests before implementation and target at least 80% coverage on authentication, hardware polling, and aggregation logic.
- **Secure configuration:** Database credentials and application secrets belong in environment variables, never in source control.
- **Responsive and accessible:** Use semantic controls, keyboard operability, clear status text, and layouts that work on desktop and mobile.
- **Separated frontend/backend:** Keep React views and API calls separate from Flask routes, and place API base configuration in an environment file.
- **Demonstration-first data:** When live APIs are unavailable, render realistic, explicitly labeled sample data; never present mock values as live hardware readings.
- **Future multi-device support:** Dashboard data models and reusable components must identify devices by stable IDs and support a future device collection rather than being hardcoded to one appliance.

---

## Codebase Inventory

| File | Role | Status | Last Updated |
|---|---|---|---|
| `AGENT_MD/spec.md` | Living project specification | ✅ Active | 2026-12-01 |
| `AGENT_MD/plan/rules.md` | AI agent authoring conventions | ✅ Active | 2026-11-28 |
| `frontend/` | React landing page and role authentication UI | ✅ Active | 2026-11-28 |
| `backend/app.py` | Flask API, SQLite/MySQL data layer, sessions, and role guards | ✅ Active | 2026-11-28 |
| `database.sql` | MySQL schema for users, appliances, and readings | ✅ Active | 2026-11-28 |

---

## Feature Index

| # | Feature | Status | Priority | Notes |
|---|---|---|---|---|
| 0 | Pre-Work: Setup & Security | 🔄 | P0 | SQLite local setup is verified; MySQL runtime validation pending |
| 1 | Landing Page & Navigation | ✅ | P0 | Responsive hero, hardware flow, roles, auth entry points |
| 2 | Authentication & Role Routing | ✅ | P0 | Login/register modals, validation, role redirects |
| 3 | Domestic Live Hardware Dashboard | ✅ | P0 | Per-appliance IP map, automatic connection, status cards, polling, strict zero-reset behavior |
| 4 | Consumption Analytics & Gauge | ✅ | P0 | Calendar summaries, cumulative meter semantics, one selector and gauge |
| 5 | Enterprise Dashboard | ✅ | P1 | Organization-scoped locations, limits, and alerts |
| 6 | System Admin Dashboard | ✅ | P1 | Responsive administrator layout, overview cards, trend chart, alerts, device table, top consumers, user/settings management |
| 7 | Database, Setup & Delivery | 🔄 | P0 | SQLite and setup guide verified; MySQL schema runtime validation pending |

---

## Known Issues & Technical Debt

- MySQL `database.sql` has not been executed against a live MySQL server.
- Physical ESP32 firmware has not confirmed the default `/json` endpoint or cumulative kWh semantics.
- Admin energy summaries, trend, alerts, and Top Consumers remain demonstration data until live aggregate APIs are implemented.

---

## Known Unknowns

- Whether the physical firmware matches the documented `/json` response and cumulative kWh assumptions.
- `HARDWARE_IPS_JSON` maps exact appliance names to private IPs; duplicate names use the same configured address.
- MySQL-specific behavior until tested against a live MySQL 8 instance.
- Whether Docker is required for production deployment.
- Production hosting environment and public-domain requirements.
- The v1 Enterprise model creates one private organization per Enterprise registration; organization invitations are not implemented.

---

## Decision Log

| Date | Decision | Rationale | Alternatives Considered |
|---|---|---|---|
| 2026-11-28 | Created v1.0 spec.md | Initialise the greenfield VoltWise project | n/a |
| 2026-11-28 | Use React.js for the frontend | Supports modular responsive views and interactive gauge components | Server-rendered pages |
| 2026-11-28 | Use Flask for the backend | Provides REST APIs and live hardware access with a lightweight Python stack | FastAPI, Django |
| 2026-11-28 | Use MySQL | Explicit project requirement for relational storage and `database.sql` delivery | PostgreSQL |
| 2026-12-01 | Specify a dedicated responsive System Administrator dashboard | Establishes the presentation, data, navigation, branding, and networking requirements for the implementation | Direct reuse of Domestic or Enterprise dashboard layouts |

---

# FEATURE 0 — Pre-Work: Setup & Security

## Goal

Establish a secure, reproducible foundation before application feature work begins.

## Tasks

- [ ] Initialise Git and add `.gitignore` for secrets, virtual environments, frontend build output, logs, and local database files.
- [ ] Add `.env.example` and backend environment loading; keep real credentials out of source control.
- [ ] Create `frontend/` and `backend/` project directories.
- [ ] Install and pin the React and Flask dependency sets.
- [ ] Configure a local MySQL instance and document it in setup instructions.
- [ ] Add a test runner and a CI configuration skeleton.

## Verification

- `git status --short` shows no generated dependencies or secret environment files.
- `git log --all -p | grep -Ei "(password|secret|api[_-]?key)"` returns no committed credentials.
- Frontend and backend dependency checks pass.
- CI passes a clean build-and-test run.

---

# FEATURE 1 — Landing Page & Navigation

## Goal

Create a polished first impression that explains the VoltWise platform and provides access to login and registration.

## Tasks

- [ ] Build the responsive landing page header with Sign In and Register buttons.
- [ ] Add a project hero explaining appliance-level monitoring versus whole-home metering.
- [ ] Add an interactive visual flow: Appliance → Sensor & Arduino/ESP32 → Local Wi-Fi IP → VoltWise Live Dashboard.
- [ ] Present Domestic, Enterprise, and System Admin user tiers.
- [ ] Ensure the layout works across desktop, tablet, and mobile widths.

## Acceptance Criteria

- [ ] The landing page renders without layout overflow on mobile and desktop.
- [ ] Both authentication entry buttons open the corresponding modal.
- [ ] The hardware and role sections are present and clearly labelled.

---

# FEATURE 2 — Authentication & Role Routing

## Goal

Provide account creation and login with role-aware navigation.

## Tasks

- [ ] Implement registration fields for Name, Email, Password, and User Type.
- [ ] Render User Type as a scrollable dropdown containing Domestic, Enterprise, and System Admin.
- [ ] Implement login fields for Email and Password.
- [ ] Hash passwords and validate credentials in Flask.
- [ ] Return role information from the backend and redirect to `/domestic`, `/enterprise`, or `/admin`.
- [ ] Implement modal switching and close controls.
- [ ] Blur and dim the page behind an open modal with `backdrop-filter: blur(8px)`.

## Acceptance Criteria

- [ ] A registration cannot succeed with missing or invalid required fields.
- [ ] Passwords are stored only as secure hashes.
- [ ] Invalid credentials are rejected without redirect.
- [ ] Domestic, Enterprise, and System Admin users reach their own routes.
- [ ] Unauthorized access to another role's route is denied by the backend.
- [ ] Opening or closing a modal restores the page correctly.

---

# FEATURE 3 — Domestic Live Hardware Dashboard

## Goal

Give Domestic users a reliable live view of their selected appliance through its connected Arduino/ESP32.

## Tasks

- [ ] Configure each appliance's private IP in `HARDWARE_IPS_JSON` in the root `.env`; do not ask users to enter hardware IPs in the browser.
- [ ] Automatically connect configured appliances when a Domestic or Enterprise dashboard loads, and display each appliance's connection status.
- [ ] Validate configured addresses before initiating a connection.
- [ ] Add Flask endpoints that fetch the hardware JSON values from the configured IP.
- [ ] Poll connected hardware every two seconds.
- [ ] Reset live values when hardware disconnects or polling fails.
- [ ] Reset live values when polling fails, times out, receives invalid data, or becomes unreachable.
- [ ] Display live Voltage, Current, Power, and Energy cards.

## Acceptance Criteria

- [ ] A configured, reachable IP changes the appliance status to Connected.
- [ ] Valid readings update all four cards within the two-second polling cycle.
- [ ] Each appliance displays its own Connected/Disconnected status without an IP input field.
- [ ] Invalid configuration, timeout, and unreachable hardware reset voltage, current, power, energy, and gauge to zero.
- [ ] No stale hardware readings remain visible after loss of connection.

---

# FEATURE 4 — Consumption Analytics & Gauge

## Goal

Show useful consumption summaries and an appliance-specific interactive load gauge.

## Tasks

- [ ] Add compact Today's, Weekly, Monthly, and Total Energy Consumption metrics.
- [ ] Aggregate readings in Flask and MySQL for each supported period.
- [ ] Add the appliance selector for AC, Refrigerator, Heater, Washing Machine, and other registered appliances.
- [ ] Add one interactive radial speedometer gauge with hover tooltips.
- [ ] Reset the gauge needle to zero whenever hardware is disconnected or removed.

## Acceptance Criteria

- [ ] The dashboard contains exactly one speedometer gauge.
- [ ] Selecting an appliance updates its gauge data.
- [ ] The four summary metrics report kWh values.
- [ ] Gauge tooltips show readable values and units.
- [ ] A disconnected or unreachable appliance has gauge and live-card values of zero.

---

# FEATURE 5 — Enterprise Dashboard

## Goal

Let Enterprise users monitor multiple rooms or buildings and control usage limits.

## Tasks

- [ ] Create an Enterprise overview for multiple rooms/buildings.
- [ ] Add consumption-limit settings for rooms, buildings, or appliances.
- [ ] Generate and display over-usage alerts when configured limits are exceeded.
- [ ] Expose Enterprise data through role-protected Flask APIs.

## Acceptance Criteria

- [ ] Enterprise users can view aggregated room/building information.
- [ ] Valid consumption limits are persisted and applied.
- [ ] Over-limit data produces a visible alert.
- [ ] Domestic users cannot access Enterprise management APIs.

---

# FEATURE 6 — System Admin Dashboard

## Goal

Give System Admin users account, hardware, energy, and system visibility through a responsive dashboard that is ready for live Flask/MySQL data but remains usable with clearly identified demonstration data.

## Tasks

- [x] Build a left sidebar containing Dashboard, Device, and Logout controls.
- [x] Build a top header and responsive dashboard content using the approved VoltWise colour palette.
- [x] Create reusable cards for Total Energy Today (kWh), Estimated Bill This Month (INR), and Current Power (W).
- [x] Create a reusable line chart for energy consumption with 1 Day, 1 Week, 1 Month, and 1 Year selectors and kWh labels.
- [x] Create a Recent Alerts panel for critical high voltage, high voltage, device offline, and system returned to normal states.
- [x] Create a Device Status table with only Device ID, Status (`Online` / `Offline`), and Last Seen columns.
- [x] Create Top Consumers horizontal bars using sample rooms or appliances and their percentage or kWh consumption.
- [x] Keep an explicit demonstration-data state until Flask API integration is active.
- [x] Put the Flask API base URL in environment configuration and keep endpoint calls in a separate frontend API service module.
- [x] Keep device data in stable-ID-oriented reusable structures so one ESP32/PZEM-004T device can expand to multiple devices.
- [x] Do not add Power Factor, IP address data, Monthly Overview, monthly donut charts, or monthly usage cards.
- [x] Apply the VoltWise logo colors and description consistently: yellow `#FFD600` bolt and hexagon, Dark Espresso `#2B2118` background, Warm Beige `#D8B98A` text, and `SMART ENERGY MANAGEMENT` tagline.
- [x] Add user management for Domestic and Enterprise accounts.
- [x] Add a view for active hardware connections.
- [x] Add system settings controls.
- [x] Protect every administrative action with role authorization.

## Acceptance Criteria

- [x] The dashboard is readable and responsive on desktop and mobile without a dark page background.
- [x] The sidebar and header are present and navigation elements work.
- [x] The overview contains exactly three required cards and no Power Factor metric.
- [x] The trend chart changes its selected time range and is clearly labelled in kWh.
- [x] Recent alerts are visible and use clear status indicators.
- [x] The device table contains exactly Device ID, Status, and Last Seen; no IP address appears in the dashboard.
- [x] Top Consumers uses horizontal bars and shows the consumer name plus percentage or kWh.
- [x] No Monthly Overview section, monthly donut chart, or monthly usage card is rendered.
- [x] Mock values are visibly identified as demonstration data and are not presented as live readings.
- [x] API calls use the environment-configured backend URL rather than a hardcoded ESP32 address.
- [x] The implementation does not host the React frontend on the ESP32 and does not assume direct browser access to ESP32 endpoints.
- [x] An administrator can list and manage Domestic and Enterprise users.
- [x] The active hardware view shows connection state and linked devices.
- [ ] Administrative settings persist through Flask and MySQL. SQLite has been verified; MySQL runtime is blocked because MySQL is unavailable.
- [x] Non-admin users cannot access administrative APIs or routes.

---

# FEATURE 7 — Database, Setup & Delivery

## Goal

Deliver a complete database, runnable applications, dependencies, and setup documentation.

## Tasks

- [ ] Create MySQL tables for users, appliances, and energy readings.
- [ ] Add foreign keys and indexes appropriate to user, appliance, and timestamp queries.
- [ ] Create `backend/requirements.txt`.
- [ ] Create `frontend/package.json` and all required frontend dependency entries.
- [ ] Add Flask application entry points and configuration.
- [ ] Add React application entry points and routing.
- [ ] Add `database.sql` or equivalent scripts for initial schema creation.
- [ ] Document MySQL, hardware IP, backend, and frontend setup steps.

## Acceptance Criteria

- [ ] A clean MySQL database can be initialised by the provided SQL.
- [ ] `pip install -r requirements.txt` and the documented Flask start command succeed.
- [ ] `npm install` and the documented React start command succeed.
- [ ] The setup guide allows a developer to run the full application locally.
