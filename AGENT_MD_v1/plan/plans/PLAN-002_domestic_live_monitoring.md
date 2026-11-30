# PLAN-002: Domestic Live Hardware Monitoring

**Created:** 2026-11-28
**Status:** Completed
**Addresses:** Configure a private Arduino/ESP32 IP per appliance, auto-connect dashboards, and display live readings and status with strict zero-on-disconnect behavior.

---

## 1. Context & motivation

The VoltWise specification's Feature 3 makes appliance-level live monitoring the core domestic workflow. The current application has login and role guards but no hardware connection controls, polling API, live measurement cards, or sensor readings. This plan implements Feature 3 on top of the existing React, Flask, and SQLAlchemy foundation.

The hardware JSON contract includes `voltage`, `current`, `power`, and `energy`; the implementation uses a documented `/json` default and a root `.env` mapping named `HARDWARE_IPS_JSON`. Dashboard users do not enter hardware addresses. Flask validates configured private IPs, checks appliance ownership, uses a strict timeout, and restricts network targets.

---

## 2. Goals

- **G1:** A configured private hardware IP is associated with its exact appliance name and auto-connected for an authenticated owner.
- **G2:** The frontend polls Flask every two seconds while connected and displays voltage, current, power, and energy values with units.
- **G3:** Removing/disconnecting the IP or any invalid, failed, timed-out, or unreachable poll resets all four readings and connection status immediately.
- **G4:** Hardware requests are bounded, authorized, and restricted to approved local device addresses and the configured endpoint.
- **G5:** Automated tests cover normal readings, invalid inputs, timeouts, malformed JSON, authorization, and reset behavior.

---

## 3. Non-goals

- Energy history summaries and radial speedometer gauge — PLAN-003.
- Enterprise rooms/buildings and System Admin tools — PLAN-004.
- Arduino/ESP32 firmware or sensor calibration.
- Remote access to devices outside the user's local network.

---

## 4. Approach

### 4.1 Hardware contract and API

1. Configure each appliance's address in `HARDWARE_IPS_JSON`; document the exact-name mapping and endpoint contract in the setup guide.
2. Add authenticated Flask endpoints to connect/update and disconnect an owned appliance; allow dashboard auto-connect without exposing IP entry fields.
3. Validate configured IPv4/IPv6 addresses and restrict outbound requests to local device address ranges; reject loopback, link-local, multicast, broadcast, and non-approved targets.
4. Proxy reads through Flask using a bounded request timeout no greater than the two-second refresh interval.
5. Normalize valid numeric values into one response shape:

```json
{"voltage": 0, "current": 0, "power": 0, "energy": 0, "connected": false}
```

6. On every error path, return an explicit disconnected response with zero readings; log a concise server-side reason without exposing internals to the client.
7. Store only valid readings with server timestamps for PLAN-003 aggregation.

### 4.2 Domestic React dashboard

1. Show an appliance list with per-appliance Connected/Disconnected status and auto-connect appliances with configured addresses.
2. Poll the Flask reading endpoint every two seconds for connected appliances.
3. Use a single state object for status and the four values so all cards update together.
4. Stop the polling timer on disconnect, route change, and component unmount.
5. Reset client state synchronously on disconnect and on any failed or invalid response; do not keep displaying stale readings.

### 4.3 Test strategy

1. Write pytest tests for IP parsing, user/appliance ownership, and sensor response validation before production changes.
2. Mock HTTP interactions for reachable, timeout, non-success HTTP, invalid JSON, and missing/non-numeric fields.
3. Write React tests using fake timers for 2-second polling, disconnect cleanup, and immediate zero state.
4. Verify one user's session cannot connect to or read another user's appliance.

---

## 5. Task breakdown

| # | Task | Est. | Depends on |
|---|------|------|------------|
| 1 | Confirm and document the ESP32 endpoint path, JSON schema, and unit conventions | 45 min | PLAN-000 |
| 2 | Write pytest cases for IP validation, target restrictions, and hardware response failures | 45 min | 1 |
| 3 | Implement safe hardware URL construction, bounded HTTP client, and normalized zero response | 1 hr | 2 |
| 4 | Add authenticated appliance IP connect/disconnect and live-reading Flask endpoints | 1 hr | 3, PLAN-001 |
| 5 | Write pytest cases for ownership checks and valid reading persistence | 45 min | 4 |
| 6 | Add timestamped valid readings to the SQLAlchemy model and persistence flow | 1 hr | 5 |
| 7 | Write React tests for two-second polling, failure reset, and timer cleanup with fake timers | 45 min | 1 |
| 8 | Implement Domestic IP controls, connection status, and shared live-reading state | 1 hr | 4, 7 |
| 9 | Render four live measurement cards with V, A, W, and kWh units | 45 min | 8 |
| 10 | Run backend/frontend suites and verify all failure paths reset values to zero | 45 min | 6, 9 |

---

## 6. Risks & mitigations

| Risk | Likelihood | Impact | Mitigation |
|------|-----------|--------|------------|
| Hardware endpoint or response differs from the assumed contract | Medium | High | Confirm contract in Task 1 and validate all fields before persisting |
| Misconfigured IP mapping enables requests to unintended private hosts | Medium | High | Validate private addresses, bind requests to the configured hardware endpoint, enforce ownership and short timeouts |
| Network request exceeds the polling period | Medium | High | Set explicit connect/read timeouts and never block the frontend request indefinitely |
| Stale values remain after device loss | Medium | High | Centralize readings/status and reset in every failure/disconnect path |
| Concurrent polls race with a disconnect action | Medium | Medium | Abort/ignore in-flight client responses after disconnect and serialize server connection-state updates |

---

## 7. Success criteria

- [x] **G1 verified:** A configured appliance IP is auto-connected for an authenticated owner; cross-user access is denied.
- [x] **G2 verified:** A mocked successful device returns all four values and the UI refreshes every two seconds.
- [x] **G3 verified:** Disconnect, invalid IP, timeout, connection failure, invalid JSON, and invalid fields each set all readings to zero and status to Disconnected.
- [x] **G4 verified:** Requests cannot target unapproved network addresses and all outbound requests have configured timeouts.
- [x] **G5 verified:** Relevant backend and frontend tests pass, including timer cleanup and ownership cases.
- [x] `plan/current_state_report.md` records Feature 3 implementation and the hardware-contract limitation.

**Implementation note:** Add mappings to the root `.env` as `HARDWARE_IPS_JSON={"Living room AC":"192.168.1.100"}`. The endpoint defaults to `/json` and energy is assumed cumulative kWh; physical firmware has not been available for validation.

---

## 8. References

- `AGENT_MD/spec.md` — Feature 3 and disconnected-state acceptance criteria
- `AGENT_MD/plan/rules.md` — test-first plan conventions
- `AGENT_MD/plan/plans/PLAN-000_project_foundation.md` — database and environment foundation
- `AGENT_MD/plan/plans/PLAN-001_landing_authentication.md` — authenticated user sessions and roles
- `backend/app.py` — current Flask API, models, and authentication
- `database.sql` — appliances and energy readings schema
