import { useEffect, useState } from "react";
import DashboardNav from "../components/shared/DashboardNav";
import SiteFooter from "../components/shared/SiteFooter";
import { ZERO_READINGS } from "../features/dashboard/constants";
import { api } from "../services/api";

export default function EnterpriseDashboard({ user, onLogout }) {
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
    .filter((item) => item.hardware_configured)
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
    <main className="dashboard" id="home">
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
      <SiteFooter api={api} />
    </main>
  );
}
