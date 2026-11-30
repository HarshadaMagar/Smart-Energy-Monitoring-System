import "@testing-library/jest-dom/vitest";
import { cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, vi, test, expect } from "vitest";
import App from "./App";

beforeEach(() => {
  window.history.replaceState({}, "", "/");
  vi.stubGlobal("fetch", vi.fn(async (url) => {
    if (String(url).endsWith("/api/auth/me")) {
      return new Response(JSON.stringify({ error: "Authentication required" }), { status: 401 });
    }
    return new Response(JSON.stringify({}), { status: 200 });
  }));
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

test("renders landing flow", async () => {
  render(<App />);
  expect(await screen.findByRole("heading", { name: /Monitor electricity/i })).toBeInTheDocument();
  expect(screen.getByText("Appliance")).toBeInTheDocument();
  expect(screen.getByText("Live dashboard")).toBeInTheDocument();
});

test("opens and switches authentication modals", async () => {
  const user = userEvent.setup();
  render(<App />);
  await screen.findByRole("heading", { name: /Monitor electricity/i });
  await user.click(screen.getByRole("button", { name: "Sign in" }));
  expect(screen.getByRole("dialog")).toBeInTheDocument();
  await user.click(screen.getByRole("button", { name: "New to VoltWise? Create account" }));
  expect(screen.getByRole("heading", { name: "Create account" })).toBeInTheDocument();
  expect(screen.getByText("User Type")).toBeInTheDocument();
});

test("renders Domestic hardware controls, zero readings, summaries, and one gauge", async () => {
  vi.stubGlobal("fetch", vi.fn(async (url) => {
    if (String(url).endsWith("/api/auth/me")) {
      return new Response(JSON.stringify({ id: 1, name: "Home User", role: "Domestic" }), { status: 200 });
    }
    return new Response(JSON.stringify([]), { status: 200 });
  }));
  render(<App />);
  expect(await screen.findByText("Domestic dashboard")).toBeInTheDocument();
  expect(screen.getByLabelText("Appliance name")).toBeInTheDocument();
  expect(screen.queryByLabelText(/hardware IP/i)).not.toBeInTheDocument();
  expect(screen.getByText("Voltage")).toBeInTheDocument();
  expect(screen.getByText("Today")).toBeInTheDocument();
  expect(screen.getByRole("img", { name: /Appliance load 0\.0 watts/i })).toBeInTheDocument();
  expect(document.querySelectorAll(".speedometer")).toHaveLength(1);
});

test("auto-connects configured appliances and shows their connection status", async () => {
  const fetchMock = vi.fn(async (url, options = {}) => {
    const path = String(url);
    if (path.endsWith("/api/auth/me")) {
      return new Response(JSON.stringify({ id: 1, name: "Home User", role: "Domestic" }), { status: 200 });
    }
    if (path.endsWith("/api/domestic/appliances")) {
      return new Response(JSON.stringify([{
        id: 14,
        name: "Kitchen AC",
        hardware_configured: true,
        connected: false,
      }]), { status: 200 });
    }
    if (path.endsWith("/connect")) {
      return new Response(JSON.stringify({
        id: 14,
        name: "Kitchen AC",
        hardware_configured: true,
        connected: true,
      }), { status: 200 });
    }
    if (path.endsWith("/summary")) {
      return new Response(JSON.stringify({ today: 0, weekly: 0, monthly: 0, total: 0 }), { status: 200 });
    }
    if (path.endsWith("/readings")) {
      return new Response(JSON.stringify({
        voltage: 230, current: 1, power: 230, energy: 1, connected: true,
      }), { status: 200 });
    }
    return new Response(JSON.stringify({}), { status: 200 });
  });
  vi.stubGlobal("fetch", fetchMock);
  render(<App />);
  expect(await screen.findByText("Kitchen AC")).toBeInTheDocument();
  expect(await screen.findByText("Connected")).toBeInTheDocument();
  expect(screen.queryByLabelText(/IP/i)).not.toBeInTheDocument();
  expect(fetchMock).toHaveBeenCalledWith(
    expect.stringMatching(/\/api\/domestic\/appliances\/14\/connect$/),
    expect.objectContaining({ method: "POST", body: "{}" }),
  );
});

test("renders Enterprise room and limit controls", async () => {
  vi.stubGlobal("fetch", vi.fn(async (url) => {
    const body = String(url).endsWith("/api/auth/me")
      ? { id: 2, name: "Enterprise User", role: "Enterprise" }
      : { buildings: [], limits: [], alerts: [] };
    return new Response(JSON.stringify(body), { status: 200 });
  }));
  render(<App />);
  expect(await screen.findByText("Enterprise dashboard")).toBeInTheDocument();
  expect(screen.getByRole("heading", { name: "Consumption limit" })).toBeInTheDocument();
  expect(screen.getByRole("button", { name: "Add building" })).toBeInTheDocument();
});

test("auto-connects configured Enterprise appliances without an IP field", async () => {
  const fetchMock = vi.fn(async (url) => {
    const path = String(url);
    if (path.endsWith("/api/auth/me")) {
      return new Response(JSON.stringify({ id: 2, name: "Enterprise User", role: "Enterprise" }), { status: 200 });
    }
    if (path.endsWith("/api/enterprise/overview")) {
      return new Response(JSON.stringify({
        buildings: [{
          id: 1,
          name: "Office",
          rooms: [{
            id: 3,
            name: "Server room",
            appliances: [{
              id: 12,
              name: "Cooling unit",
              hardware_configured: true,
              connected: false,
              summary: { monthly: 0 },
            }],
          }],
        }],
        limits: [],
        alerts: [],
      }), { status: 200 });
    }
    if (path.endsWith("/connect")) {
      return new Response(JSON.stringify({
        id: 12,
        name: "Cooling unit",
        hardware_configured: true,
        connected: true,
      }), { status: 200 });
    }
    if (path.endsWith("/readings")) {
      return new Response(JSON.stringify({ connected: true }), { status: 200 });
    }
    return new Response(JSON.stringify({}), { status: 200 });
  });
  vi.stubGlobal("fetch", fetchMock);
  render(<App />);
  expect(await screen.findByText(/Cooling unit/)).toBeInTheDocument();
  expect(await screen.findByText("Connected")).toBeInTheDocument();
  expect(screen.queryByLabelText(/hardware IP/i)).not.toBeInTheDocument();
  expect(fetchMock).toHaveBeenCalledWith(
    expect.stringMatching(/\/api\/enterprise\/appliances\/12\/connect$/),
    expect.objectContaining({ method: "POST", body: "{}" }),
  );
});

test("renders System Admin user and settings panels", async () => {
  vi.stubGlobal("fetch", vi.fn(async (url) => {
    const path = String(url);
    if (path.endsWith("/api/auth/me")) {
      return new Response(JSON.stringify({ id: 3, name: "Admin", role: "System Admin" }), { status: 200 });
    }
    if (path.endsWith("/api/admin/users") || path.endsWith("/api/admin/connections")) {
      return new Response(JSON.stringify([]), { status: 200 });
    }
    return new Response(JSON.stringify({ hardware_poll_timeout: 1.5, hardware_endpoint_path: "/json" }), { status: 200 });
  }));
  render(<App />);
  expect(await screen.findByRole("heading", { name: "System overview" })).toBeInTheDocument();
  expect(screen.getByRole("heading", { name: "Active hardware connections" })).toBeInTheDocument();
  expect(screen.getByRole("button", { name: "Save settings" })).toBeInTheDocument();
});

test("polls connected hardware and resets readings when a poll fails", async () => {
  let readingCalls = 0;
  vi.stubGlobal("fetch", vi.fn(async (url) => {
    const path = String(url);
    if (path.endsWith("/api/auth/me")) {
      return new Response(JSON.stringify({ id: 1, name: "Home User", role: "Domestic" }), { status: 200 });
    }
    if (path.endsWith("/api/domestic/appliances")) {
      return new Response(JSON.stringify([{
        id: 10,
        name: "Kitchen appliance",
        hardware_ip: "192.168.1.50",
        connected: true,
      }]), { status: 200 });
    }
    if (path.endsWith("/summary")) {
      return new Response(JSON.stringify({ today: 0, weekly: 0, monthly: 0, total: 0 }), { status: 200 });
    }
    if (path.endsWith("/readings")) {
      readingCalls += 1;
      const readings = readingCalls === 1
        ? { voltage: 230, current: 1, power: 230, energy: 1, connected: true }
        : { voltage: 0, current: 0, power: 0, energy: 0, connected: false };
      return new Response(JSON.stringify(readings), { status: 200 });
    }
    return new Response(JSON.stringify({}), { status: 200 });
  }));
  render(<App />);
  expect(await screen.findByText("Connected")).toBeInTheDocument();
  expect(screen.getByText("Kitchen appliance")).toBeInTheDocument();
  await waitFor(() => expect(readingCalls).toBeGreaterThanOrEqual(2), { timeout: 3500 });
  expect(await screen.findByText("Disconnected")).toBeInTheDocument();
  expect(screen.getByRole("img", { name: /Appliance load 0\.0 watts/i })).toBeInTheDocument();
});
