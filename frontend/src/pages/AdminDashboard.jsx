import { useEffect, useState } from "react";
import SiteFooter from "../components/shared/SiteFooter";
import VoltWiseLogo from "../components/shared/VoltWiseLogo";
import { api } from "../services/api";

const adminTrendValues = {
  "1 Day": [28, 36, 31, 49, 44, 66, 58],
  "1 Week": [35, 29, 48, 42, 63, 55, 74],
  "1 Month": [22, 38, 34, 57, 48, 69, 82],
  "1 Year": [30, 43, 37, 51, 46, 67, 78],
};

const adminTrendLabels = {
  "1 Day": ["00:00", "04:00", "08:00", "12:00", "16:00", "20:00", "Now"],
  "1 Week": ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"],
  "1 Month": ["1", "5", "10", "15", "20", "25", "30"],
  "1 Year": ["Jan", "Mar", "May", "Jul", "Sep", "Nov", "Dec"],
};

const adminAlerts = [
  { label: "Critical high voltage", level: "Critical" },
  { label: "High voltage detected", level: "Warning" },
  { label: "Device offline", level: "Warning" },
  { label: "System returned to normal", level: "Normal" },
];

const adminConsumers = [
  { name: "Cooling", amount: "38%", percent: 38 },
  { name: "Lighting", amount: "27%", percent: 27 },
  { name: "Kitchen", amount: "19%", percent: 19 },
];

function AdminTrendPanel({ range, setRange }) {
  const values = adminTrendValues[range];
  const points = values.map((value, index) => `${30 + index * 82},${145 - value}`).join(" ");
  const labels = adminTrendLabels[range];

  return (
    <section className="panel-card admin-trend-panel" aria-labelledby="admin-trend-title">
      <div className="admin-panel-heading">
        <h2 id="admin-trend-title">Energy Trend</h2>
        <div className="admin-range-selector" aria-label="Energy trend range">
          {Object.keys(adminTrendValues).map((option) => (
            <button
              key={option}
              type="button"
              aria-pressed={range === option}
              onClick={() => setRange(option)}
            >
              {option}
            </button>
          ))}
        </div>
      </div>
      <svg
        className="admin-trend-chart"
        viewBox="0 0 560 190"
        role="img"
        aria-label={`${range} energy consumption in kWh, demonstration data`}
      >
        {[35, 75, 115, 155].map((y) => (
          <line key={y} x1="20" x2="540" y1={y} y2={y} className="admin-chart-gridline" />
        ))}
        <polyline points={points} className="admin-chart-line" />
        {values.map((value, index) => (
          <circle key={`${index}-${value}`} cx={30 + index * 82} cy={145 - value} r="4" className="admin-chart-point" />
        ))}
        {labels.map((label, index) => (
          <text key={label} x={30 + index * 82} y="181" textAnchor="middle" className="admin-chart-label">{label}</text>
        ))}
      </svg>
      <p className="admin-chart-unit">Energy consumption (kWh)</p>
    </section>
  );
}

function formatLastSeen(value) {
  if (!value) return "Never";
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "Unknown" : date.toLocaleString();
}

export default function AdminDashboard({ user, onLogout }) {
  const [users, setUsers] = useState([]);
  const [systemAdmins, setSystemAdmins] = useState([]);
  const [connections, setConnections] = useState([]);
  const [settings, setSettings] = useState({ hardware_poll_timeout: 1.5, hardware_endpoint_path: "/json" });
  const [newAdmin, setNewAdmin] = useState({
    name: "",
    email: "",
    phoneNumber: "",
    password: "",
    confirmPassword: "",
    role: "Domestic",
  });
  const [trendRange, setTrendRange] = useState("1 Week");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  async function refresh() {
    const [userItems, adminItems, connectionItems, settingItems] = await Promise.all([
      api("/api/admin/users"),
      api("/api/admin/system-admins"),
      api("/api/admin/connections"),
      api("/api/admin/settings"),
    ]);
    setUsers(userItems);
    setSystemAdmins(adminItems);
    setConnections(connectionItems);
    setSettings(settingItems);
  }

  useEffect(() => {
    refresh()
      .catch((loadError) => setError(loadError.message))
      .finally(() => setLoading(false));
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

  async function createAccount(event) {
    event.preventDefault();
    setError("");
    setNotice("");
    try {
      await api("/api/admin/accounts", {
        method: "POST",
        body: JSON.stringify({
          name: newAdmin.name,
          email: newAdmin.email,
          phone_number: newAdmin.phoneNumber,
          password: newAdmin.password,
          confirm_password: newAdmin.confirmPassword,
          role: newAdmin.role,
        }),
      });
      setNewAdmin({
        name: "",
        email: "",
        phoneNumber: "",
        password: "",
        confirmPassword: "",
        role: "Domestic",
      });
      setNotice("Account created.");
      await refresh();
    } catch (createError) {
      setError(createError.message);
    }
  }

  return (
    <main className="dashboard admin-dashboard" id="home">
      <aside className="admin-sidebar">
        <div className="admin-brand">
          <VoltWiseLogo />
          <span>SMART ENERGY MANAGEMENT</span>
        </div>
        <nav aria-label="System Admin navigation">
          <a href="#admin-overview">Dashboard</a>
          <a href="#admin-devices">Device</a>
          <a href="#admin-accounts">Accounts</a>
          <a href="#admin-system-admins">System Admins</a>
          <a href="#admin-settings">Settings</a>
        </nav>
        <button className="admin-logout" type="button" onClick={onLogout}>Logout</button>
      </aside>
      <div className="admin-main">
        <header className="admin-topbar">
          <div><p className="eyebrow">System Admin</p><h1>System Admin dashboard</h1></div>
          <span className="muted-copy">Signed in as {user.name}</span>
        </header>
        <div className="admin-content" id="admin-overview">
          {error && <p className="dashboard-error" role="alert">{error}</p>}
          {notice && <p className="dashboard-notice" role="status">{notice}</p>}
          <p className="admin-demo-notice" role="status">
            Demonstration data — dashboard figures and trends are illustrative, not live readings.
          </p>
          <section className="admin-overview-grid" aria-label="Energy overview">
            <article className="admin-metric-card"><h2>Total Energy Today</h2><strong>1.8 kWh</strong></article>
            <article className="admin-metric-card"><h2>Estimated Bill This Month</h2><strong>₹42.00</strong></article>
            <article className="admin-metric-card"><h2>Current Power</h2><strong>230 W</strong></article>
          </section>
          <section className="admin-primary-grid">
            <AdminTrendPanel range={trendRange} setRange={setTrendRange} />
            <section className="panel-card admin-alert-panel">
              <h2>Recent Alerts</h2>
              <ul className="admin-alert-list">
                {adminAlerts.map((alert) => (
                  <li key={alert.label} className={`admin-alert-${alert.level.toLowerCase()}`}>
                    <span aria-hidden="true" />
                    <strong>{alert.label}</strong>
                    <small>{alert.level}</small>
                  </li>
                ))}
              </ul>
            </section>
          </section>
          <section className="admin-secondary-grid">
            <section className="panel-card admin-device-panel" id="admin-devices">
              <h2>Device Status</h2>
              <div className="admin-table-wrap">
                <table className="admin-table admin-device-table" aria-label="Device status">
                  <thead><tr><th>Device ID</th><th>Status</th><th>Last Seen</th></tr></thead>
                  <tbody>{connections.map((device) => (
                    <tr key={device.id}>
                      <td>
                        <strong>VW-{String(device.id).padStart(4, "0")}</strong>
                        {device.name && <small className="admin-device-name">{device.name}</small>}
                      </td>
                      <td><span className={`admin-device-status ${device.status === "Online" ? "online" : "offline"}`}>{device.status}</span></td>
                      <td>{formatLastSeen(device.last_seen)}</td>
                    </tr>
                  ))}</tbody>
                </table>
                {!connections.length && <p className="muted-copy">{loading ? "Loading devices…" : "No registered devices."}</p>}
              </div>
            </section>
            <section className="panel-card admin-consumer-panel">
              <h2>Top Consumers</h2>
              <ul className="admin-consumer-list">
                {adminConsumers.map((consumer) => (
                  <li key={consumer.name}>
                    <div><strong>{consumer.name}</strong><span>{consumer.amount}</span></div>
                    <span className="admin-consumer-track"><span style={{ width: `${consumer.percent}%` }} /></span>
                  </li>
                ))}
              </ul>
            </section>
          </section>
          <section className="admin-management-grid">
            <section className="panel-card" id="admin-accounts">
              <h2>Domestic and Enterprise users</h2>
              <div className="admin-table-wrap">
                <table className="admin-table">
                  <thead><tr><th>Name</th><th>Email</th><th>Role</th><th>Status</th><th>Action</th></tr></thead>
                  <tbody>{users.map((item) => (
                    <tr key={item.id}>
                      <td>{item.name}</td><td>{item.email}</td><td>{item.role}</td>
                      <td>{item.is_active ? "Active" : "Disabled"}</td>
                      <td>
                        <button className="secondary-button small-button" onClick={() => updateUser(item.id, !item.is_active)}>
                          {item.is_active ? "Disable" : "Enable"}
                        </button>
                      </td>
                    </tr>
                  ))}</tbody>
                </table>
                {!users.length && <p className="muted-copy">{loading ? "Loading accounts…" : "No Domestic or Enterprise accounts."}</p>}
              </div>
            </section>
            <form className="panel-card settings-form" id="admin-settings" onSubmit={saveSettings}>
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
          <section className="admin-management-grid" id="admin-system-admins">
            <section className="panel-card">
              <h2>System Administrator accounts</h2>
              <div className="admin-table-wrap">
                <table className="admin-table">
                  <thead><tr><th>Name</th><th>Email</th></tr></thead>
                  <tbody>{systemAdmins.map((admin) => (
                    <tr key={admin.id}><td>{admin.name}</td><td>{admin.email}</td></tr>
                  ))}</tbody>
                </table>
                {!systemAdmins.length && <p className="muted-copy">{loading ? "Loading accounts…" : "No System Administrator accounts."}</p>}
              </div>
            </section>
            <form className="panel-card settings-form" onSubmit={createAccount}>
              <h2>Create account</h2>
              <label>Account type
                <select value={newAdmin.role} onChange={(event) => setNewAdmin({ ...newAdmin, role: event.target.value })}>
                  <option value="Domestic">Domestic</option>
                  <option value="Enterprise">Enterprise</option>
                  <option value="System Admin">System Administrator</option>
                </select>
              </label>
              <label>Name
                <input value={newAdmin.name} onChange={(event) => setNewAdmin({ ...newAdmin, name: event.target.value })} autoComplete="name" required maxLength={120} />
              </label>
              <label>Email
                <input type="email" value={newAdmin.email} onChange={(event) => setNewAdmin({ ...newAdmin, email: event.target.value })} autoComplete="email" required maxLength={255} />
              </label>
              {newAdmin.role !== "System Admin" && (
                <label>Contact number
                  <span className="phone-input">
                    <span aria-hidden="true">+91</span>
                    <input type="tel" inputMode="numeric" autoComplete="tel-national" pattern="[0-9]{10}" maxLength={10} value={newAdmin.phoneNumber}
                      onChange={(event) => setNewAdmin({ ...newAdmin, phoneNumber: event.target.value.replace(/\D/g, "").slice(0, 10) })} required />
                  </span>
                </label>
              )}
              <label>Password
                <input type="password" value={newAdmin.password} onChange={(event) => setNewAdmin({ ...newAdmin, password: event.target.value })} autoComplete="new-password" required minLength={8} />
              </label>
              <label>Confirm password
                <input type="password" value={newAdmin.confirmPassword} onChange={(event) => setNewAdmin({ ...newAdmin, confirmPassword: event.target.value })} autoComplete="new-password" required minLength={8} />
              </label>
              <button className="primary-button">Create account</button>
            </form>
          </section>
        </div>
      </div>
      <SiteFooter api={api} />
    </main>
  );
}
