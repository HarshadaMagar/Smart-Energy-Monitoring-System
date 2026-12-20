# VoltWise

VoltWise is a local React and Flask smart appliance-energy monitoring prototype. 

## Project structure

This repository root is the single project root. Run the backend and frontend
commands from its `backend/` and `frontend/` directories respectively. Project
specification, plans, and reports are kept together in the single
`AGENT_MD_v1/` directory. 

```text
AGENT_MD_v1/                  Project specification, plans, and reports
backend/
  app.py                      Flask app factory, database models, API routes,
                              validation, hardware polling, and admin CLI
  test_app.py                 Backend API and model tests
  requirements.txt            Python dependencies
frontend/
  src/
    app/
      App.jsx                 Session check, auth modal state, and dashboard selection
      App.test.jsx            Frontend application tests
    components/shared/
      DashboardNav.jsx        Shared dashboard sign-out navigation
      SiteFooter.jsx          Shared footer and contact form entry point
      VoltWiseLogo.jsx        Reusable VoltWise logo
    features/
      auth/AuthModal.jsx      Sign-in, registration, and password reset UI
      contact/ContactSection.jsx
                              Contact Us form
      dashboard/constants.js  Shared dashboard reading defaults
    pages/
      LandingPage.jsx         Landing/home page
      DomesticDashboard.jsx   Domestic user dashboard and appliance monitoring
      EnterpriseDashboard.jsx Enterprise buildings, rooms, limits, and alerts
      AdminDashboard.jsx      System administration dashboard
      DashboardPage.jsx       Selects a dashboard based on the user's role
      home/HouseEnergyIllustration.jsx
                              Landing page illustration
    services/api.js           Shared Flask API client
    styles/global.css         Global styles
    main.jsx                  React entry point
  index.html
  package.json
database.sql                  MySQL schema
README.md                     Setup and usage instructions
```

### Backend code map

The backend is currently implemented in `backend/app.py`, rather than the
separate `app/config.py`, `app/models/`, `app/routes/`, and `app/services/`
modules in some proposed layouts. That file defines the SQLAlchemy models,
creates/configures the Flask application, and registers the auth, contact,
domestic, enterprise, and admin API endpoints. It also contains shared
validation, energy-summary, and hardware-polling logic. `backend/test_app.py`
tests that API and its models.

### Frontend page map

- `frontend/src/pages/LandingPage.jsx` contains the public landing page.
- `frontend/src/pages/DomesticDashboard.jsx` contains the domestic dashboard,
  appliance controls, readings, and energy summary.
- `frontend/src/pages/EnterpriseDashboard.jsx` contains the enterprise
  dashboard for buildings, rooms, appliances, consumption limits, and alerts.
- `frontend/src/pages/AdminDashboard.jsx` contains the system-admin page for
  account management and settings.
- `frontend/src/pages/DashboardPage.jsx` chooses the correct dashboard for the
  signed-in user's role. 
- `frontend/src/app/App.jsx` checks the current session, handles sign-in and
  sign-out, and switches between the landing page and dashboard. 
- `frontend/src/features/auth/AuthModal.jsx` contains sign-in, registration,
  and password-recovery forms; `frontend/src/features/contact/ContactSection.jsx`
  contains the Contact Us form.

## Prerequisites

- Python 3.12+
- Node.js 20+
- MySQL 8+ for the database target, or SQLite for a zero-install localhost run 

## Quick start

1. Copy `.env.example` to `.env` and replace `FLASK_SECRET` with a generated value of at least 32 characters. Generate one with `python -c "import secrets; print(secrets.token_hex(32))"`.
2. Install and start the backend:

   ```powershell
   cd backend
   python -m pip install -r requirements.txt
   python app.py
   ```

   The backend listens at `http://127.0.0.1:5000` and uses SQLite by default.

3. Install and start the frontend in another terminal:

   ```powershell
   cd frontend
   npm install
   npm run dev
   ```

   Open `http://127.0.0.1:5173`.

## MySQL setup

Create the schema with a MySQL client:

```powershell
mysql -u root -p < database.sql
```

Set `DATABASE_URL` in `.env` to a SQLAlchemy MySQL URL, for example:

```text
DATABASE_URL=mysql+pymysql://voltwise:password@127.0.0.1:3306/voltwise
```

`PyMySQL` is included in the backend requirements. The ESP32 must be reachable from the Flask host on the local network. Add each exact appliance name and its private IP to `HARDWARE_IPS_JSON` in the root `.env`, for example:

```text
HARDWARE_IPS_JSON={"Living room AC":"192.168.1.100","Refrigerator":"192.168.1.101"}
```

Save `.env` and restart Flask after changing the mapping. The dashboard automatically connects configured appliances and shows each appliance's Connected/Disconnected status; no IP entry is needed in the browser. The default endpoint is `http://<device-ip>/json`; set `HARDWARE_ENDPOINT_PATH` in `.env` if the firmware uses a different path. Readings are expected to contain non-negative numeric `voltage`, `current`, `power`, and cumulative `energy` values.

For the ESP32 hotspot setup, connect the Flask computer to `Energy_Monitor`, then select existing appliance ID 9 on the Domestic dashboard and click **Connect ESP32**. The browser sends `{"hardware_ip":"192.168.4.1"}` to appliance 9's existing connect route. Flask then reads `http://192.168.4.1/json` and saves valid responses as energy readings; the dashboard refreshes live readings every two seconds and displays unavailable values when the meter is disconnected.

The weekly summary uses Monday as the week start. `APP_TIMEZONE` defaults to UTC and accepts an IANA timezone name.

Enterprise accounts start with a private organization created at registration. Enterprise users can add buildings, rooms, and appliances. System Admin can disable or re-enable Domestic/Enterprise accounts and configure the hardware polling timeout and endpoint path.

Registration and sign-in do not require email verification or an email code. Sign in with the account email and password, and select the matching account type: Domestic User, Enterprise User, or System Administrator. The selected type must match the role assigned to that account. Registration still requires a 10-digit Indian contact number (the `+91` prefix is added automatically). Password recovery uses a one-time reset link sent by email; links expire after 15 minutes. Configure `SMTP_HOST` and `SMTP_FROM` in the root `.env` to send reset links; `SMTP_PORT` defaults to 587 with STARTTLS. Set `SMTP_USER` and `SMTP_PASSWORD` together when the server requires authentication, or set `SMTP_USE_SSL=true` for implicit TLS.

Public registration creates Domestic or Enterprise accounts only. System Administrator accounts can be created from the protected dashboard or operator CLI, never through public sign-up. Provision the first System Admin locally with the command below. Signed-in System Admins can create Domestic, Enterprise, or additional System Admin accounts from the protected dashboard.

```powershell
cd backend
python -m flask --app app:create_app create-system-admin
```

Run the command from the project root's `backend` directory. It uses the same root `.env` and `DATABASE_URL` as `python app.py`; with the current `sqlite:///voltwise.db` setting, this is `backend/instance/voltwise.db`. The operator-only prompt accepts a name and email and asks for a password twice without displaying it. The password must be at least eight characters and is stored as a hash; the new System Admin account is active immediately. The command refuses to overwrite an existing account and does not promote another role. Keep admin credentials private.

The public Contact Us section stores submissions in the database. The frontend Flask API URL is configured with `VITE_API_BASE_URL` in `frontend/.env` (default: `http://localhost:5000`). Configure displayed email and phone links by copying `frontend/.env.example` to `frontend/.env` and replacing their placeholder values before starting Vite. Restart Vite after changing frontend environment variables.

## Tests

```powershell
cd backend
python -m pytest -q

cd ../frontend
npm test
npm run build
```
