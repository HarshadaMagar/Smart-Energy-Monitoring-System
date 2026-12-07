import { useEffect, useState } from "react";
import DashboardNav from "../components/shared/DashboardNav";
import SiteFooter from "../components/shared/SiteFooter";
import { ZERO_READINGS } from "../features/dashboard/constants";
import { api } from "../services/api";

const ESP32_APPLIANCE_ID = 9;
const ESP32_HARDWARE_IP = "192.168.4.1";

function Speedometer({ power }) {
  const maximum = 3000;
  const connected = Number.isFinite(power);
  const displayedPower = connected ? power : 0;
  const ratio = Math.min(Math.max(displayedPower / maximum, 0), 1);
  const angle = Math.PI * (1 - ratio);
  const needleX = 120 + 76 * Math.cos(angle);
  const needleY = 120 - 76 * Math.sin(angle);

  return (
    <div className="gauge-wrap">
      <svg className="speedometer" viewBox="0 0 240 145" role="img" aria-label={connected ? `Appliance load ${power.toFixed(1)} watts` : "Appliance load unavailable"}>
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
      <strong title={connected ? `${power.toFixed(1)} W` : "Appliance load unavailable"}>
        {connected ? `${power.toFixed(1)} W` : "—"}
      </strong>
      <span className="muted-copy">{connected ? "Live appliance load" : "Connect the ESP32 to view live load"}</span>
    </div>
  );
}

export default function DomesticDashboard({ user, onLogout }) {
  const [appliances, setAppliances] = useState([]);
  const [selectedId, setSelectedId] = useState("");
  const [name, setName] = useState("");
  const [readings, setReadings] = useState(ZERO_READINGS);
  const [summary, setSummary] = useState({ today: 0, weekly: 0, monthly: 0, total: 0 });
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [connectingId, setConnectingId] = useState(null);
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
        body: JSON.stringify(appliance.id === ESP32_APPLIANCE_ID
          ? { hardware_ip: ESP32_HARDWARE_IP }
          : {}),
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

  async function connectEsp32(appliance) {
    setConnectingId(appliance.id);
    setError("");
    try {
      const connected = await api(`/api/domestic/appliances/${appliance.id}/connect`, {
        method: "POST",
        body: JSON.stringify({ hardware_ip: ESP32_HARDWARE_IP }),
      });
      setAppliances((items) => items.map((item) => item.id === connected.id ? connected : item));
    } catch (connectError) {
      setError(`${appliance.name}: ${connectError.message}`);
    } finally {
      setConnectingId(null);
    }
  }

  return (
    <main className="dashboard" id="home">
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
            <div className="appliance-status-item" key={item.id}>
              <button
                className={`appliance-status-card ${item.id === selected?.id ? "is-selected" : ""}`}
                type="button"
                aria-pressed={item.id === selected?.id}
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
              {item.id === ESP32_APPLIANCE_ID && !item.connected && (
                <button
                  className="secondary-button"
                  type="button"
                  disabled={connectingId === item.id}
                  onClick={() => connectEsp32(item)}
                >
                  {connectingId === item.id ? "Connecting…" : "Connect ESP32"}
                </button>
              )}
            </div>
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
              <span>{label}</span>
              <strong>{readings.connected ? Number(value).toFixed(2) : "—"} <small>{unit}</small></strong>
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
            <Speedometer power={readings.connected ? Number(readings.power) : null} />
          </div>
        </section>
      </div>
      <SiteFooter api={api} />
    </main>
  );
}
