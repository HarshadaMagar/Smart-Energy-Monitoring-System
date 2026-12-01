import { useEffect, useState } from "react";

const API = "http://127.0.0.1:5000";

async function api(path, options = {}) {
  const response = await fetch(`${API}${path}`, {
    credentials: "include",
    headers: { "Content-Type": "application/json", ...(options.headers || {}) },
    ...options,
  });
  const body = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(body.error || "Request failed");
  return body;
}

function Modal({ mode, setMode, close, onAuth }) {
  const [form, setForm] = useState({
    name: "",
    email: "",
    password: "",
    role: "Domestic",
  });
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  function update(event) {
    setForm({ ...form, [event.target.name]: event.target.value });
  }

  async function submit(event) {
    event.preventDefault();
    setLoading(true);
    setError("");
    try {
      const path = mode === "register" ? "/api/auth/register" : "/api/auth/login";
      const payload = mode === "register"
        ? form
        : { email: form.email, password: form.password };
      const user = await api(path, {
        method: "POST",
        body: JSON.stringify(payload),
      });
      onAuth(user);
    } catch (submissionError) {
      setError(submissionError.message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="modal-backdrop" role="presentation" onMouseDown={close}>
      <section
        className="auth-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="auth-title"
        onMouseDown={(event) => event.stopPropagation()}
      >
        <button className="modal-close" type="button" aria-label="Close" onClick={close}>×</button>
        <p className="eyebrow">Welcome to VoltWise</p>
        <h2 id="auth-title">{mode === "register" ? "Create account" : "Sign in"}</h2>
        <form onSubmit={submit}>
          {mode === "register" && (
            <label>
              Name
              <input name="name" value={form.name} onChange={update} required />
            </label>
          )}
          <label>
            Email
            <input name="email" type="email" value={form.email} onChange={update} required />
          </label>
          <label>
            Password
            <input name="password" type="password" value={form.password} onChange={update} required minLength={mode === "register" ? 8 : undefined} />
          </label>
          {mode === "register" && (
            <label>
              User Type
              <select name="role" value={form.role} onChange={update}>
                <option>Domestic</option>
                <option>Enterprise</option>
                <option>System Admin</option>
              </select>
            </label>
          )}
          {error && <p className="form-error" role="alert">{error}</p>}
          <button className="primary-button full" type="submit" disabled={loading}>
            {loading ? "Please wait…" : mode === "register" ? "Create account" : "Sign in"}
          </button>
        </form>
        <button className="text-button" type="button" onClick={() => setMode(mode === "register" ? "login" : "register")}>
          {mode === "register" ? "Already have an account? Sign in" : "New to VoltWise? Create account"}
        </button>
      </section>
    </div>
  );
}

function VoltWiseLogo() {
  return (
    <div className="brand" aria-label="VoltWise">
      <svg className="brand-mark" viewBox="0 0 48 48" role="img" aria-label="VoltWise energy logo">
        <polygon points="24,2 43,13 43,35 24,46 5,35 5,13" fill="#2B2118" stroke="#FFD600" strokeWidth="3" />
        <polygon points="27,8 15,27 22,27 19,40 34,20 26,20" fill="#FFD600" />
      </svg>
      <span>VoltWise</span>
    </div>
  );
}

function Landing({ openModal }) {
  return (
    <main>
      <nav className="nav">
        <VoltWiseLogo />
        <div className="nav-actions">
          <button className="text-button nav-button" type="button" onClick={() => openModal("login")}>Sign in</button>
          <button className="primary-button" type="button" onClick={() => openModal("register")}>Create account</button>
        </div>
      </nav>

      <section className="hero">
        <div className="hero-copy">
          <p className="eyebrow">Smart appliance intelligence</p>
          <h1>Monitor electricity.<br /><span>Reduce waste.</span></h1>
          <p className="hero-description">
            VoltWise connects appliance-level sensors to clear, real-time energy insights across homes and buildings.
          </p>
          <button className="primary-button hero-button" type="button" onClick={() => openModal("register")}>
            Start monitoring
          </button>
        </div>
        <div className="flow-card" aria-label="Hardware to dashboard flow">
          <div className="flow-node"><strong>01</strong><span>Appliance</span></div>
          <div className="flow-line" />
          <div className="flow-node"><strong>02</strong><span>Sensor + ESP32</span></div>
          <div className="flow-line" />
          <div className="flow-node"><strong>03</strong><span>Local Wi-Fi IP</span></div>
          <div className="flow-line" />
          <div className="flow-node"><strong>04</strong><span>Live dashboard</span></div>
        </div>
      </section>

    </main>
  );
}

function DashboardNav({ onLogout }) {
  return (
    <nav className="nav dashboard-nav">
      <VoltWiseLogo />
      <button className="text-button" type="button" onClick={onLogout}>Sign out</button>
    </nav>
  );
}

const ZERO_READINGS = { voltage: 0, current: 0, power: 0, energy: 0, connected: false };

function Speedometer({ power }) {
  const maximum = 3000;
  const ratio = Math.min(Math.max(power / maximum, 0), 1);
  const angle = Math.PI * (1 - ratio);
  const needleX = 120 + 76 * Math.cos(angle);
  const needleY = 120 - 76 * Math.sin(angle);

  return (
    <div className="gauge-wrap">
      <svg className="speedometer" viewBox="0 0 240 145" role="img" aria-label={`Appliance load ${power.toFixed(1)} watts`}>
        <path d="M 28 120 A 92 92 0 0 1 212 120" className="gauge-track" />
        <path
          d="M 28 120 A 92 92 0 0 1 212 120"
          className="gauge-fill"
          pathLength="100"
          strokeDasharray={`${ratio * 100} 100`}
        />
        <line x1="120" y1="120" x2={needleX} y2={needleY} className="gauge-needle" />
        <circle cx="120" cy="120" r="7" className="gauge-hub" />
        <text x="24" y="139" className="gauge-label">0 W</text>
        <text x="184" y="139" className="gauge-label">3 kW</text>
      </svg>
      <strong title={`${power.toFixed(1)} W`}>{power.toFixed(1)} W</strong>
      <span className="muted-copy">Live appliance load</span>
    </div>
  );
}

function DomesticDashboard({ user, onLogout }) {
  const [appliances, setAppliances] = useState([]);
  const [selectedId, setSelectedId] = useState("");
  const [name, setName] = useState("");
  const [readings, setReadings] = useState(ZERO_READINGS);
  const [summary, setSummary] = useState({ today: 0, weekly: 0, monthly: 0, total: 0 });
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const selected = appliances.find((item) => item.id === Number(selectedId));
  const connectedApplianceIds = appliances
    .filter((item) => item.connected)
    .map((item) => item.id)
    .join(",");

  async function connectConfiguredAppliance(appliance) {
    if (!appliance.hardware_configured || appliance.connected) return appliance;
    try {
      return await api(`/api/domestic/appliances/${appliance.id}/connect`, {
        method: "POST",
        body: "{}",
      });
    } catch (connectError) {
      setError(`${appliance.name}: ${connectError.message}`);
      return { ...appliance, connected: false };
    }
  }

  async function loadAppliances() {
    const items = await api("/api/domestic/appliances");
    const initialized = await Promise.all(items.map(connectConfiguredAppliance));
    setAppliances(initialized);
    setSelectedId((current) => (
      current && initialized.some((item) => item.id === Number(current))
        ? current
        : initialized.length ? String(initialized[0].id) : ""
    ));
  }

  useEffect(() => {
    loadAppliances().catch((loadError) => setError(loadError.message));
  }, []);

  useEffect(() => {
    setReadings(ZERO_READINGS);
    if (!selectedId) {
      setSummary({ today: 0, weekly: 0, monthly: 0, total: 0 });
      return undefined;
    }

    let active = true;
    const refreshSummary = () => api(`/api/domestic/appliances/${selectedId}/summary`)
      .then((values) => active && setSummary(values))
      .catch((summaryError) => active && setError(summaryError.message));
    refreshSummary();
    const timer = window.setInterval(refreshSummary, 30000);
    return () => {
      active = false;
      window.clearInterval(timer);
    };
  }, [selectedId]);

  useEffect(() => {
    if (!connectedApplianceIds) {
      setReadings(ZERO_READINGS);
      return undefined;
    }
    let active = true;
    const ids = connectedApplianceIds.split(",").map(Number);
    const poll = async () => {
      const results = await Promise.all(ids.map(async (id) => {
        try {
          return { id, readings: await api(`/api/domestic/appliances/${id}/readings`) };
        } catch (pollError) {
          if (active) setError(pollError.message);
          return { id, readings: ZERO_READINGS };
        }
      }));
      if (!active) return;
      setAppliances((items) => items.map((item) => {
        const result = results.find((entry) => entry.id === item.id);
        return result ? { ...item, connected: result.readings.connected } : item;
      }));
      const selectedResult = results.find((entry) => entry.id === Number(selectedId));
      setReadings(selectedResult?.readings.connected ? selectedResult.readings : ZERO_READINGS);
    };

    poll();
    const timer = window.setInterval(poll, 2000);
    return () => {
      active = false;
      window.clearInterval(timer);
    };
  }, [connectedApplianceIds, selectedId]);

  async function addAppliance(event) {
    event.preventDefault();
    setLoading(true);
    setError("");
    try {
      const created = await api("/api/domestic/appliances", {
        method: "POST",
        body: JSON.stringify({ name: name.trim() }),
      });
      const initialized = await connectConfiguredAppliance(created);
      setAppliances((items) => [...items, initialized]);
      setSelectedId(String(initialized.id));
      setName("");
    } catch (createError) {
      setError(createError.message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="dashboard">
      <DashboardNav onLogout={onLogout} />
      <div className="dashboard-content">
        <div className="dashboard-heading">
          <div><p className="eyebrow">Domestic dashboard</p><h1>Welcome, {user.name}</h1></div>
        </div>
        <form className="add-appliance-form" onSubmit={addAppliance}>
          <label>
            Add appliance
            <input aria-label="Appliance name" value={name} onChange={(event) => setName(event.target.value)} placeholder="e.g. Living room AC" required />
          </label>
          <button className="primary-button" disabled={loading || !name.trim()}>{loading ? "Adding…" : "Add appliance"}</button>
        </form>
        {error && <p className="dashboard-error" role="alert">{error}</p>}

        <section className="appliance-status-list" aria-label="Appliances and connection status">
          <h2>Appliances</h2>
          {appliances.length ? appliances.map((item) => (
            <button
              className={`appliance-status-card ${item.id === selected?.id ? "is-selected" : ""}`}
              type="button"
              aria-pressed={item.id === selected?.id}
              key={item.id}
              onClick={() => {
                setSelectedId(String(item.id));
                setReadings(ZERO_READINGS);
              }}
            >
              <span>{item.name}</span>
              <span className={`connection-pill ${item.connected ? "is-connected" : ""}`}>
                <i /> {item.connected ? "Connected" : "Disconnected"}
              </span>
            </button>
          )) : <p className="muted-copy">Add an appliance to get started.</p>}
        </section>

        <section className="reading-grid" aria-label="Live measurements">
          {[
            ["Voltage", readings.voltage, "V"],
            ["Current", readings.current, "A"],
            ["Power", readings.power, "W"],
            ["Energy", readings.energy, "kWh"],
          ].map(([label, value, unit]) => (
            <article className="reading-card" key={label}>
              <span>{label}</span><strong>{Number(value).toFixed(2)} <small>{unit}</small></strong>
            </article>
          ))}
        </section>

        <section className="analytics-layout">
          <div>
            <h2>Energy consumption</h2>
            <div className="summary-grid">
              {[
                ["Today", summary.today],
                ["This week", summary.weekly],
                ["This month", summary.monthly],
                ["Total", summary.total],
              ].map(([label, value]) => (
                <article className="summary-card" key={label}>
                  <span>{label}</span><strong>{Number(value || 0).toFixed(3)} <small>kWh</small></strong>
                </article>
              ))}
            </div>
          </div>
          <div className="gauge-card">
            <Speedometer power={readings.connected ? Number(readings.power) : 0} />
          </div>
        </section>
      </div>
    </main>
  );
}

function EnterpriseDashboard({ user, onLogout }) {
  const [overview, setOverview] = useState({ buildings: [], limits: [], alerts: [] });
  const [buildingName, setBuildingName] = useState("");
  const [roomName, setRoomName] = useState("");
  const [applianceName, setApplianceName] = useState("");
  const [limit, setLimit] = useState("");
  const [period, setPeriod] = useState("daily");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [selectedBuilding, setSelectedBuilding] = useState("");
  const [selectedRoom, setSelectedRoom] = useState("");

  async function refresh() {
    const data = await api("/api/enterprise/overview");
    const appliances = data.buildings.flatMap((building) => (
      building.rooms.flatMap((room) => room.appliances)
    ));
    const connections = await Promise.all(appliances
      .filter((item) => item.hardware_configured && !item.connected)
      .map(async (item) => {
        try {
          return {
            id: item.id,
            appliance: await api(`/api/enterprise/appliances/${item.id}/connect`, {
              method: "POST",
              body: "{}",
            }),
          };
        } catch (connectError) {
          setError(`${item.name}: ${connectError.message}`);
          return { id: item.id, appliance: { ...item, connected: false } };
        }
      }));
    const connectionById = new Map(connections.map((item) => [item.id, item.appliance]));
    data.buildings = data.buildings.map((building) => ({
      ...building,
      rooms: building.rooms.map((room) => ({
        ...room,
        appliances: room.appliances.map((item) => ({
          ...item,
          ...(connectionById.get(item.id) || {}),
        })),
      })),
    }));
    setOverview(data);
  }

  useEffect(() => {
    refresh().catch((loadError) => setError(loadError.message));
  }, []);

  async function submit(event, path, payload, after) {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      await api(path, { method: "POST", body: JSON.stringify(payload) });
      if (after) after();
      await refresh();
    } catch (submitError) {
      setError(submitError.message);
    } finally {
      setBusy(false);
    }
  }

  const buildings = overview.buildings || [];
  const rooms = buildings.flatMap((building) => building.rooms.map((room) => ({
    ...room,
    buildingName: building.name,
    buildingId: building.id,
  })));
  const connectedApplianceIds = buildings
    .flatMap((building) => building.rooms)
    .flatMap((room) => room.appliances)
    .filter((item) => item.hardware_configured || item.hardware_ip)
    .map((item) => item.id)
    .sort((left, right) => left - right)
    .join(",");

  useEffect(() => {
    if (!connectedApplianceIds) return undefined;
    let active = true;
    const ids = connectedApplianceIds.split(",").map(Number);
    const poll = async () => {
      const results = await Promise.all(ids.map(async (id) => {
        try {
          return { id, readings: await api(`/api/enterprise/appliances/${id}/readings`) };
        } catch (pollError) {
          if (active) setError(pollError.message);
          return { id, readings: ZERO_READINGS };
        }
      }));
      if (!active) return;
      setOverview((current) => ({
        ...current,
        buildings: current.buildings.map((building) => ({
          ...building,
          rooms: building.rooms.map((room) => ({
            ...room,
            appliances: room.appliances.map((item) => {
              const result = results.find((entry) => entry.id === item.id);
              return result ? { ...item, connected: result.readings.connected } : item;
            }),
          })),
        })),
      }));
    };
    poll();
    const timer = window.setInterval(poll, 2000);
    return () => {
      active = false;
      window.clearInterval(timer);
    };
  }, [connectedApplianceIds]);

  useEffect(() => {
    const timer = window.setInterval(() => {
      refresh().catch((loadError) => setError(loadError.message));
    }, 30000);
    return () => window.clearInterval(timer);
  }, []);

  return (
    <main className="dashboard">
      <DashboardNav onLogout={onLogout} />
      <div className="dashboard-content">
        <div className="dashboard-heading"><div><p className="eyebrow">Enterprise dashboard</p><h1>{user.name}'s organization</h1></div></div>
        {error && <p className="dashboard-error" role="alert">{error}</p>}
        <div className="enterprise-forms">
          <form className="compact-form" onSubmit={(event) => submit(event, "/api/enterprise/buildings", { name: buildingName }, () => setBuildingName(""))}>
            <h2>Add building</h2><input aria-label="Building name" value={buildingName} onChange={(event) => setBuildingName(event.target.value)} placeholder="Building name" required />
            <button className="primary-button" disabled={busy}>Add building</button>
          </form>
          <form className="compact-form" onSubmit={(event) => submit(event, `/api/enterprise/buildings/${selectedBuilding}/rooms`, { name: roomName }, () => setRoomName(""))}>
            <h2>Add room</h2>
            <select aria-label="Building for room" value={selectedBuilding} onChange={(event) => setSelectedBuilding(event.target.value)} required>
              <option value="">Choose building</option>{buildings.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
            </select>
            <input aria-label="Room name" value={roomName} onChange={(event) => setRoomName(event.target.value)} placeholder="Room name" required />
            <button className="primary-button" disabled={busy || !selectedBuilding}>Add room</button>
          </form>
          <form className="compact-form" onSubmit={(event) => submit(event, `/api/enterprise/rooms/${selectedRoom}/appliances`, { name: applianceName }, () => setApplianceName(""))}>
            <h2>Add appliance</h2>
            <select aria-label="Room for appliance" value={selectedRoom} onChange={(event) => setSelectedRoom(event.target.value)} required>
              <option value="">Choose room</option>{rooms.map((room) => <option key={room.id} value={room.id}>{room.buildingName} / {room.name}</option>)}
            </select>
            <input aria-label="Appliance name" value={applianceName} onChange={(event) => setApplianceName(event.target.value)} placeholder="Appliance name" required />
            <button className="primary-button" disabled={busy || !selectedRoom}>Add appliance</button>
          </form>
          <form className="compact-form" onSubmit={(event) => submit(event, "/api/enterprise/limits", {
            room_id: selectedRoom ? Number(selectedRoom) : null,
            period,
            limit_kwh: limit,
          }, () => setLimit(""))}>
            <h2>Consumption limit</h2>
            <select aria-label="Limit room" value={selectedRoom} onChange={(event) => setSelectedRoom(event.target.value)}>
              <option value="">All organization</option>{rooms.map((room) => <option key={room.id} value={room.id}>{room.buildingName} / {room.name}</option>)}
            </select>
            <div className="form-row">
              <select aria-label="Limit period" value={period} onChange={(event) => setPeriod(event.target.value)}>
                <option value="daily">Daily</option><option value="weekly">Weekly</option><option value="monthly">Monthly</option>
              </select>
              <input aria-label="Limit kWh" type="number" min="0.001" step="0.001" value={limit} onChange={(event) => setLimit(event.target.value)} placeholder="kWh" required />
            </div>
            <button className="primary-button" disabled={busy}>Save limit</button>
          </form>
        </div>
        <section className="enterprise-overview">
          <h2>Buildings and appliance usage</h2>
          {!buildings.length && <p className="muted-copy">Add a building to begin organizing energy monitoring.</p>}
          {buildings.map((building) => (
            <article className="building-card" key={building.id}>
              <h3>{building.name}</h3>
              {building.rooms.map((room) => (
                <div className="room-row" key={room.id}>
                  <strong>{room.name}</strong>
                  {room.appliances.map((item) => (
                    <div className="device-connect" key={item.id}>
                      <span className="enterprise-appliance">{item.name} · {item.summary.monthly.toFixed(3)} kWh this month</span>
                      <span className={`connection-pill ${item.connected ? "is-connected" : ""}`}>
                        <i /> {item.connected ? "Connected" : "Disconnected"}
                      </span>
                    </div>
                  ))}
                  {!room.appliances.length && <span className="muted-copy">No appliances added.</span>}
                </div>
              ))}
              {!building.rooms.length && <p className="muted-copy">No rooms added yet.</p>}
            </article>
          ))}
        </section>
        <section className="alert-limit-grid">
          <article className="panel-card"><h2>Consumption limits</h2>
            {overview.limits.length ? overview.limits.map((item) => (
              <p key={item.id}>{item.period} · {item.usage_kwh.toFixed(3)} / {item.limit_kwh.toFixed(3)} kWh</p>
            )) : <p className="muted-copy">No limits configured.</p>}
          </article>
          <article className="panel-card"><h2>Over-usage alerts</h2>
            {overview.alerts.length ? overview.alerts.map((item) => (
              <p className="alert-item" key={`${item.limit_id}-${item.period_key}`}>Usage {item.usage_kwh.toFixed(3)} kWh exceeds {item.limit_kwh.toFixed(3)} kWh ({item.period}).</p>
            )) : <p className="muted-copy">No over-usage alerts.</p>}
          </article>
        </section>
      </div>
    </main>
  );
}

function AdminDashboard({ user, onLogout }) {
  const [users, setUsers] = useState([]);
  const [connections, setConnections] = useState([]);
  const [settings, setSettings] = useState({ hardware_poll_timeout: 1.5, hardware_endpoint_path: "/json" });
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  async function refresh() {
    const [userItems, connectionItems, settingItems] = await Promise.all([
      api("/api/admin/users"),
      api("/api/admin/connections"),
      api("/api/admin/settings"),
    ]);
    setUsers(userItems);
    setConnections(connectionItems);
    setSettings(settingItems);
  }

  useEffect(() => {
    refresh().catch((loadError) => setError(loadError.message));
  }, []);

  async function updateUser(id, isActive) {
    setError("");
    setNotice("");
    try {
      await api(`/api/admin/users/${id}`, {
        method: "PATCH",
        body: JSON.stringify({ is_active: isActive }),
      });
      setNotice("User status updated.");
      await refresh();
    } catch (updateError) {
      setError(updateError.message);
    }
  }

  async function saveSettings(event) {
    event.preventDefault();
    setError("");
    setNotice("");
    try {
      const saved = await api("/api/admin/settings", {
        method: "PUT",
        body: JSON.stringify({
          hardware_poll_timeout: Number(settings.hardware_poll_timeout),
          hardware_endpoint_path: settings.hardware_endpoint_path,
        }),
      });
      setSettings(saved);
      setNotice("System settings saved.");
    } catch (saveError) {
      setError(saveError.message);
    }
  }

  return (
    <main className="dashboard">
      <DashboardNav onLogout={onLogout} />
      <div className="dashboard-content">
        <div className="dashboard-heading"><div><p className="eyebrow">System Admin</p><h1>System overview</h1></div><span className="muted-copy">Signed in as {user.name}</span></div>
        {error && <p className="dashboard-error" role="alert">{error}</p>}
        {notice && <p className="dashboard-notice" role="status">{notice}</p>}
        <section className="panel-card">
          <h2>Domestic and Enterprise users</h2>
          <div className="admin-table-wrap">
            <table className="admin-table">
              <thead><tr><th>Name</th><th>Email</th><th>Role</th><th>Status</th><th>Action</th></tr></thead>
              <tbody>{users.map((item) => (
                <tr key={item.id}>
                  <td>{item.name}</td><td>{item.email}</td><td>{item.role}</td>
                  <td>{item.is_active ? "Active" : "Disabled"}</td>
                  <td><button className="secondary-button small-button" onClick={() => updateUser(item.id, !item.is_active)}>
                    {item.is_active ? "Disable" : "Enable"}
                  </button></td>
                </tr>
              ))}</tbody>
            </table>
            {!users.length && <p className="muted-copy">No Domestic or Enterprise accounts.</p>}
          </div>
        </section>
        <section className="admin-bottom-grid">
          <article className="panel-card"><h2>Active hardware connections</h2>
            {connections.length ? connections.map((item) => (
              <p key={item.id}>{item.name} · {item.hardware_ip} · {item.owner || "Organization appliance"}</p>
            )) : <p className="muted-copy">No active hardware connections.</p>}
          </article>
          <form className="panel-card settings-form" onSubmit={saveSettings}>
            <h2>System settings</h2>
            <label>Polling timeout (0.1–2 seconds)
              <input type="number" min="0.1" max="2" step="0.1" value={settings.hardware_poll_timeout}
                onChange={(event) => setSettings({ ...settings, hardware_poll_timeout: event.target.value })} required />
            </label>
            <label>Hardware endpoint path
              <input value={settings.hardware_endpoint_path}
                onChange={(event) => setSettings({ ...settings, hardware_endpoint_path: event.target.value })} required />
            </label>
            <button className="primary-button">Save settings</button>
          </form>
        </section>
      </div>
    </main>
  );
}

function Dashboard({ user, onLogout }) {
  if (user.role === "Enterprise") return <EnterpriseDashboard user={user} onLogout={onLogout} />;
  if (user.role === "System Admin") return <AdminDashboard user={user} onLogout={onLogout} />;
  return <DomesticDashboard user={user} onLogout={onLogout} />;
}

export default function App() {
  const [modal, setModal] = useState(null);
  const [user, setUser] = useState(null);
  const [checking, setChecking] = useState(true);

  function syncRoute(authenticatedUser) {
    if (!authenticatedUser) {
      window.history.replaceState({}, "", "/");
      return;
    }
    const route = authenticatedUser.role === "Enterprise"
      ? "/enterprise"
      : authenticatedUser.role === "System Admin"
        ? "/admin"
        : "/domestic";
    window.history.replaceState({}, "", route);
  }

  useEffect(() => {
    api("/api/auth/me")
      .then((authenticatedUser) => {
        setUser(authenticatedUser);
        syncRoute(authenticatedUser);
      })
      .catch(() => setUser(null))
      .finally(() => setChecking(false));
  }, []);

  useEffect(() => {
    if (!modal) return undefined;
    function escape(event) {
      if (event.key === "Escape") setModal(null);
    }
    window.addEventListener("keydown", escape);
    return () => window.removeEventListener("keydown", escape);
  }, [modal]);

  async function logout() {
    await api("/api/auth/logout", { method: "POST", body: "{}" });
    setUser(null);
    syncRoute(null);
  }

  function onAuth(authenticatedUser) {
    setUser(authenticatedUser);
    setModal(null);
    syncRoute(authenticatedUser);
  }

  if (checking) return <div className="loading">Loading VoltWise…</div>;

  return (
    <>
      {user
        ? <Dashboard user={user} onLogout={logout} />
        : <Landing openModal={setModal} />}
      {modal && (
        <Modal mode={modal} setMode={setModal} close={() => setModal(null)} onAuth={onAuth} />
      )}
    </>
  );
}
