# VoltWise

VoltWise is a local React and Flask appliance-energy monitoring prototype.

## Project structure

This repository root is the single project root. Run the backend and frontend
commands from its `backend/` and `frontend/` directories respectively. Project
specification, plans, and reports are kept together in the single
`AGENT_MD_v1/` directory.

```text
AGENT_MD_v1/                  Project specification, plans, and reports
backend/                      Flask API and tests
frontend/
  src/
    app/                      React application and tests
    styles/                   Global stylesheets
    main.jsx                  Frontend entry point
  index.html
  package.json
database.sql                  MySQL schema
README.md                     Setup and usage instructions
```

## Prerequisites

- Python 3.12+
- Node.js 20+
- MySQL 8+ for the database target, or SQLite for a zero-install localhost run

## Quick start

1. Copy `.env.example` to `.env`.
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

The weekly summary uses Monday as the week start. `APP_TIMEZONE` defaults to UTC and accepts an IANA timezone name.

Enterprise accounts start with a private organization created at registration. Enterprise users can add buildings, rooms, and appliances. System Admin can disable or re-enable Domestic/Enterprise accounts and configure the hardware polling timeout and endpoint path.

## Tests

```powershell
cd backend
python -m pytest -q

cd ../frontend
npm test
npm run build
```
