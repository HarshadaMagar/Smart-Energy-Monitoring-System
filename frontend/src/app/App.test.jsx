import "@testing-library/jest-dom/vitest";
import { cleanup, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, vi, test, expect } from "vitest";
import App from "./App";
import DomesticDashboard from "../pages/DomesticDashboard";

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
  expect(screen.getByRole("img", { name: /Energy-smart home connected to appliance monitoring/i })).toBeInTheDocument();
  expect(screen.queryByText("About VoltWise")).not.toBeInTheDocument();
  expect(screen.queryByText("Key features")).not.toBeInTheDocument();
  expect(screen.queryByText("How it works")).not.toBeInTheDocument();
  expect(screen.getAllByRole("button", { name: "Contact Us" })).toHaveLength(2);
  expect(screen.getByRole("link", { name: /Email your-email@example\.com/ })).toHaveAttribute("href", "mailto:your-email@example.com");
  expect(screen.getByRole("link", { name: /Call \+91 XXXXX XXXXX/ })).toHaveAttribute("href", "tel:+91");
});

test("opens and switches authentication modals", async () => {
  const user = userEvent.setup();
  render(<App />);
  await screen.findByRole("heading", { name: /Monitor electricity/i });
  await user.click(screen.getByRole("button", { name: "Sign in" }));
  expect(screen.getByRole("dialog")).toBeInTheDocument();
  expect(screen.getByRole("button", { name: "Forgot password?" })).toHaveClass("forgot-password-link");
  await user.click(screen.getByRole("button", { name: "New to VoltWise? Create account" }));
  expect(screen.getByRole("heading", { name: "Create account" })).toBeInTheDocument();
  expect(screen.getByText("User Type")).toBeInTheDocument();
  expect(screen.queryByRole("option", { name: "System Administrator" })).not.toBeInTheDocument();
});

test.each([
  ["Domestic User", "Domestic", "Domestic dashboard"],
  ["Enterprise User", "Enterprise", "Enterprise dashboard"],
  ["System Administrator", "System Admin", "System Admin dashboard"],
])("sign-in selects the %s role and opens its dashboard directly", async (label, role, dashboard) => {
  const fetchMock = vi.fn(async (url) => {
    const path = String(url);
    if (path.endsWith("/api/auth/me")) {
      return new Response(JSON.stringify({ error: "Authentication required" }), { status: 401 });
    }
    if (path.endsWith("/api/auth/login")) {
      return new Response(JSON.stringify({ id: 1, name: "VoltWise User", role }), { status: 200 });
    }
    if (path.endsWith("/api/admin/settings")) {
      return new Response(JSON.stringify({ hardware_poll_timeout: 1.5, hardware_endpoint_path: "/json" }), { status: 200 });
    }
    if (path.endsWith("/api/enterprise/overview")) {
      return new Response(JSON.stringify({ buildings: [], limits: [], alerts: [] }), { status: 200 });
    }
    return new Response(JSON.stringify([]), { status: 200 });
  });
  vi.stubGlobal("fetch", fetchMock);
  const user = userEvent.setup();
  render(<App />);
  await screen.findByRole("heading", { name: /Monitor electricity/i });
  await user.click(screen.getByRole("button", { name: "Sign in" }));
  await user.type(screen.getByLabelText("Email"), "person@example.com");
  await user.type(screen.getByLabelText("Password"), "securepass123");
  await user.selectOptions(screen.getByLabelText("User Type"), role);
  await user.click(screen.getByRole("button", { name: "Continue" }));

  if (role === "System Admin") {
    expect(await screen.findByRole("heading", { name: dashboard })).toBeInTheDocument();
  } else {
    expect(await screen.findByText(dashboard)).toBeInTheDocument();
  }
  expect(screen.queryByText(/verification code|one-time password|email otp/i)).not.toBeInTheDocument();
  expect(fetchMock).toHaveBeenCalledWith(
    expect.stringMatching(/\/api\/auth\/login$/),
    expect.objectContaining({
      method: "POST",
      body: JSON.stringify({ email: "person@example.com", password: "securepass123", role }),
    }),
  );
});

test("Domestic dashboard connects appliance 9 to the ESP32 and displays live readings", async () => {
  const fetchMock = vi.fn(async (url, options = {}) => {
    const path = String(url);
    if (path.endsWith("/api/domestic/appliances")) {
      return new Response(JSON.stringify([{
        id: 9,
        name: "PZEM-004T",
        hardware_configured: false,
        connected: false,
      }]), { status: 200 });
    }
    if (path.endsWith("/api/domestic/appliances/9/summary")) {
      return new Response(JSON.stringify({ today: 0, weekly: 0, monthly: 0, total: 0 }), { status: 200 });
    }
    if (path.endsWith("/api/domestic/appliances/9/connect")) {
      return new Response(JSON.stringify({
        id: 9,
        name: "PZEM-004T",
        hardware_configured: true,
        connected: true,
      }), { status: 200 });
    }
    if (path.endsWith("/api/domestic/appliances/9/readings")) {
      return new Response(JSON.stringify({
        voltage: 229.8,
        current: 0.7,
        power: 160.86,
        energy: 3.42,
        connected: true,
      }), { status: 200 });
    }
    return new Response(JSON.stringify({}), { status: 200 });
  });
  vi.stubGlobal("fetch", fetchMock);
  const user = userEvent.setup();
  render(<DomesticDashboard user={{ name: "VoltWise User" }} onLogout={vi.fn()} />);

  expect(await screen.findByRole("button", { name: "Connect ESP32" })).toBeInTheDocument();
  expect(screen.getByText("Voltage").parentElement).toHaveTextContent("— V");
  await user.click(screen.getByRole("button", { name: "Connect ESP32" }));

  await waitFor(() => expect(fetchMock).toHaveBeenCalledWith(
    expect.stringMatching(/\/api\/domestic\/appliances\/9\/connect$/),
    expect.objectContaining({
      method: "POST",
      body: JSON.stringify({ hardware_ip: "192.168.4.1" }),
    }),
  ));
  await waitFor(() => expect(screen.getByText("Voltage").parentElement).toHaveTextContent("229.80 V"));
  expect(screen.getByText("Current").parentElement).toHaveTextContent("0.70 A");
  expect(screen.getByText("Power").parentElement).toHaveTextContent("160.86 W");
  expect(screen.getByText("Energy").parentElement).toHaveTextContent("3.42 kWh");
});

test("registration uses a fixed +91 prefix and accepts only ten contact digits", async () => {
  const user = userEvent.setup();
  render(<App />);
  await screen.findByRole("heading", { name: /Monitor electricity/i });
  await user.click(screen.getByRole("button", { name: "Sign in" }));
  await user.click(screen.getByRole("button", { name: "New to VoltWise? Create account" }));

  const phone = screen.getByRole("textbox", { name: "Contact number" });
  expect(screen.getByText("+91")).toBeInTheDocument();
  await user.type(phone, "12a3456789012");
  expect(phone).toHaveValue("1234567890");
  expect(phone).toHaveAttribute("maxLength", "10");
});

test("registration creates an account and opens the dashboard without email verification", async () => {
  const fetchMock = vi.fn(async (url) => {
    const path = String(url);
    if (path.endsWith("/api/auth/me")) {
      return new Response(JSON.stringify({ error: "Authentication required" }), { status: 401 });
    }
    if (path.endsWith("/api/auth/register")) {
      return new Response(JSON.stringify({ id: 8, name: "VoltWise User", role: "Domestic" }), { status: 201 });
    }
    return new Response(JSON.stringify([]), { status: 200 });
  });
  vi.stubGlobal("fetch", fetchMock);
  const user = userEvent.setup();
  render(<App />);
  await screen.findByRole("heading", { name: /Monitor electricity/i });
  await user.click(screen.getByRole("button", { name: "Sign in" }));
  await user.click(screen.getByRole("button", { name: "New to VoltWise? Create account" }));
  await user.type(screen.getByLabelText("Name"), "VoltWise User");
  await user.type(screen.getByLabelText("Email"), "person@example.com");
  await user.type(screen.getByLabelText("Contact number"), "9876543210");
  await user.type(screen.getByLabelText("Password"), "securepass123");
  await user.click(within(screen.getByRole("dialog")).getByRole("button", { name: "Create account" }));

  expect(await screen.findByText("Domestic dashboard")).toBeInTheDocument();
  expect(fetchMock).toHaveBeenCalledWith(
    expect.stringMatching(/\/api\/auth\/register$/),
    expect.objectContaining({ method: "POST" }),
  );
});

test("sign-in opens the dashboard immediately after password authentication", async () => {
  const fetchMock = vi.fn(async (url) => {
    const path = String(url);
    if (path.endsWith("/api/auth/me")) {
      return new Response(JSON.stringify({ error: "Authentication required" }), { status: 401 });
    }
    if (path.endsWith("/api/auth/login")) {
      return new Response(JSON.stringify({ id: 1, name: "Home User", role: "Domestic" }), { status: 200 });
    }
    return new Response(JSON.stringify([]), { status: 200 });
  });
  vi.stubGlobal("fetch", fetchMock);
  const user = userEvent.setup();
  render(<App />);
  await screen.findByRole("heading", { name: /Monitor electricity/i });
  await user.click(screen.getByRole("button", { name: "Sign in" }));
  await user.type(screen.getByLabelText("Email"), "person@example.com");
  await user.type(screen.getByLabelText("Password"), "securepass123");
  await user.click(screen.getByRole("button", { name: "Continue" }));

  expect(await screen.findByText("Domestic dashboard")).toBeInTheDocument();
  expect(screen.getByRole("contentinfo")).toBeInTheDocument();
  expect(fetchMock).toHaveBeenCalledWith(
    expect.stringMatching(/\/api\/auth\/login$/),
    expect.objectContaining({ method: "POST" }),
  );
});

test("shows backend unavailability instead of advancing to a fake OTP step", async () => {
  vi.stubGlobal("fetch", vi.fn(async (url) => {
    if (String(url).endsWith("/api/auth/me")) {
      return new Response(JSON.stringify({ error: "Authentication required" }), { status: 401 });
    }
    throw new TypeError("Failed to fetch");
  }));
  const user = userEvent.setup();
  render(<App />);
  await screen.findByRole("heading", { name: /Monitor electricity/i });
  await user.click(screen.getByRole("button", { name: "Sign in" }));
  await user.type(screen.getByLabelText("Email"), "person@example.com");
  await user.type(screen.getByLabelText("Password"), "securepass123");
  await user.click(screen.getByRole("button", { name: "Continue" }));

  expect(await screen.findByRole("alert")).toHaveTextContent(
    "Cannot reach the VoltWise backend. Start Flask and check VITE_API_BASE_URL.",
  );
  expect(screen.getByRole("dialog")).toBeInTheDocument();
  expect(screen.queryByText("Domestic dashboard")).not.toBeInTheDocument();
});

test("password recovery accepts an emailed reset link without a code", async () => {
  const fetchMock = vi.fn(async (url) => {
    if (String(url).endsWith("/api/auth/me")) {
      return new Response(JSON.stringify({ error: "Authentication required" }), { status: 401 });
    }
    if (String(url).endsWith("/api/auth/forgot-password")) {
      return new Response(JSON.stringify({ message: "If an active account exists, a password reset link has been sent. Check your email shortly." }), { status: 200 });
    }
    return new Response(JSON.stringify({ message: "ok" }), { status: 200 });
  });
  vi.stubGlobal("fetch", fetchMock);
  const user = userEvent.setup();
  render(<App />);
  await screen.findByRole("heading", { name: /Monitor electricity/i });
  await user.click(screen.getByRole("button", { name: "Sign in" }));
  await user.click(screen.getByRole("button", { name: "Forgot password?" }));
  await user.type(screen.getByLabelText("Email"), "person@example.com");
  await user.click(screen.getByRole("button", { name: "Send reset link" }));
  expect(await screen.findByRole("status")).toHaveTextContent("password reset link has been sent");

  cleanup();
  window.history.replaceState({}, "", "/#reset_token=one-time-reset-token");
  render(<App />);
  expect(await screen.findByLabelText("New password")).toBeInTheDocument();
  await user.type(screen.getByLabelText("New password"), "newsecurepass123");
  await user.type(screen.getByLabelText("Confirm password"), "newsecurepass123");
  await user.click(screen.getByLabelText("Show passwords"));
  expect(screen.getByLabelText("New password")).toHaveAttribute("type", "text");
  await user.click(screen.getByRole("button", { name: "Reset password" }));

  expect(await screen.findByRole("heading", { name: "Sign in" })).toBeInTheDocument();
  expect(fetchMock).toHaveBeenCalledWith(
    expect.stringMatching(/\/api\/auth\/reset-password$/),
    expect.objectContaining({
      body: JSON.stringify({
        token: "one-time-reset-token",
        password: "newsecurepass123",
        confirm_password: "newsecurepass123",
      }),
    }),
  );
});

test("System Administrators can create additional admins from the protected dashboard", async () => {
  const admins = [{ id: 1, name: "Primary Admin", email: "admin@example.com" }];
  const fetchMock = vi.fn(async (url, options = {}) => {
    const path = String(url);
    if (path.endsWith("/api/auth/me")) {
      return new Response(JSON.stringify({ error: "Authentication required" }), { status: 401 });
    }
    if (path.endsWith("/api/auth/login")) {
      return new Response(JSON.stringify({ id: 1, name: "Primary Admin", role: "System Admin" }), { status: 200 });
    }
    if (path.endsWith("/api/admin/accounts") && options.method === "POST") {
      const body = JSON.parse(options.body);
      if (body.role === "System Admin") {
        admins.push({ id: 2, name: body.name, email: body.email });
      }
      return new Response(JSON.stringify({
        id: 2,
        name: body.name,
        email: body.email,
        role: body.role,
      }), { status: 201 });
    }
    if (path.endsWith("/api/admin/system-admins")) {
      return new Response(JSON.stringify(admins), { status: 200 });
    }
    if (path.endsWith("/api/admin/settings")) {
      return new Response(JSON.stringify({ hardware_poll_timeout: 1.5, hardware_endpoint_path: "/json" }), { status: 200 });
    }
    return new Response(JSON.stringify([]), { status: 200 });
  });
  vi.stubGlobal("fetch", fetchMock);
  const user = userEvent.setup();
  render(<App />);
  await screen.findByRole("heading", { name: /Monitor electricity/i });
  await user.click(screen.getByRole("button", { name: "Sign in" }));
  await user.type(screen.getByLabelText("Email"), "admin@example.com");
  await user.type(screen.getByLabelText("Password"), "securepass123");
  await user.click(screen.getByRole("button", { name: "Continue" }));

  await screen.findByRole("heading", { name: "System Administrator accounts" });
  await user.selectOptions(screen.getByLabelText("Account type"), "System Admin");
  expect(screen.queryByLabelText("Contact number")).not.toBeInTheDocument();
  await user.type(screen.getByLabelText("Name"), "Second Admin");
  await user.type(screen.getByLabelText("Email"), "second-admin@example.com");
  await user.type(screen.getByLabelText("Password"), "securepass123");
  await user.type(screen.getByLabelText("Confirm password"), "securepass123");
  await user.click(screen.getByRole("button", { name: "Create account" }));

  expect(await screen.findByText("Account created.")).toBeInTheDocument();
  expect(screen.getByText("second-admin@example.com")).toBeInTheDocument();
  expect(fetchMock).toHaveBeenCalledWith(
    expect.stringMatching(/\/api\/admin\/accounts$/),
    expect.objectContaining({
      method: "POST",
      body: JSON.stringify({
        name: "Second Admin",
        email: "second-admin@example.com",
        phone_number: "",
        password: "securepass123",
        confirm_password: "securepass123",
        role: "System Admin",
      }),
    }),
  );

});

test("contact form displays configurable links and sends messages to the backend", async () => {
  const fetchMock = vi.fn(async (url) => {
    if (String(url).endsWith("/api/auth/me")) {
      return new Response(JSON.stringify({ error: "Authentication required" }), { status: 401 });
    }
    return new Response(JSON.stringify({ message: "Your message has been received." }), { status: 201 });
  });
  vi.stubGlobal("fetch", fetchMock);
  const user = userEvent.setup();
  render(<App />);
  await screen.findByRole("heading", { name: /Monitor electricity/i });
  await user.click(screen.getAllByRole("button", { name: "Contact Us" })[0]);
  expect(screen.getByRole("dialog", { name: "Contact Us" })).toBeInTheDocument();
  expect(screen.getAllByRole("link", { name: /your-email@example\.com/ })[0]).toHaveAttribute("href", "mailto:your-email@example.com");

  await user.type(screen.getByLabelText("Full Name"), "VoltWise User");
  await user.type(screen.getByLabelText("Email Address"), "user@example.com");
  await user.type(screen.getByLabelText("Phone Number"), "+91 9876543210");
  await user.type(screen.getByLabelText("Subject"), "Product question");
  await user.type(screen.getByLabelText("Message"), "How does the dashboard work?");
  await user.click(screen.getByRole("button", { name: "Send Message" }));

  expect(await screen.findByRole("status")).toHaveTextContent("Your message has been received.");
  expect(fetchMock).toHaveBeenCalledWith(
    expect.stringMatching(/\/api\/contact$/),
    expect.objectContaining({
      body: JSON.stringify({
        full_name: "VoltWise User",
        email: "user@example.com",
        phone_number: "+91 9876543210",
        subject: "Product question",
        message: "How does the dashboard work?",
      }),
    }),
  );
});

test("renders Domestic hardware controls, unavailable readings, summaries, and one gauge", async () => {
  vi.stubGlobal("fetch", vi.fn(async (url) => {
    if (String(url).endsWith("/api/auth/me")) {
      return new Response(JSON.stringify({ id: 1, name: "Home User", role: "Domestic" }), { status: 200 });
    }
    return new Response(JSON.stringify([]), { status: 200 });
  }));
  const user = userEvent.setup();
  render(<App />);
  expect(await screen.findByText("Domestic dashboard")).toBeInTheDocument();
  expect(screen.getByLabelText("Appliance name")).toBeInTheDocument();
  expect(screen.queryByLabelText(/hardware IP/i)).not.toBeInTheDocument();
  expect(screen.getByText("Voltage")).toBeInTheDocument();
  expect(screen.getByText("Today")).toBeInTheDocument();
  expect(screen.getByRole("img", { name: "Appliance load unavailable" })).toBeInTheDocument();
  expect(document.querySelectorAll(".speedometer")).toHaveLength(1);
  await user.click(screen.getByRole("button", { name: "Contact Us" }));
  expect(screen.getByRole("dialog", { name: "Contact Us" })).toBeInTheDocument();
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
  expect(screen.getByRole("contentinfo")).toBeInTheDocument();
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

test("renders the System Admin dashboard contract without exposing hardware IPs", async () => {
  const user = userEvent.setup();
  vi.stubGlobal("fetch", vi.fn(async (url) => {
    const path = String(url);
    if (path.endsWith("/api/auth/me")) {
      return new Response(JSON.stringify({ id: 3, name: "Admin", role: "System Admin" }), { status: 200 });
    }
    if (path.endsWith("/api/admin/users")) {
      return new Response(JSON.stringify([]), { status: 200 });
    }
    if (path.endsWith("/api/admin/system-admins")) {
      return new Response(JSON.stringify([{ id: 3, name: "Admin", email: "admin@example.com" }]), { status: 200 });
    }
    if (path.endsWith("/api/admin/connections")) {
      return new Response(JSON.stringify([{
        id: 8,
        name: "Kitchen meter",
        status: "Online",
        last_seen: "2026-12-04T10:00:00Z",
        hardware_ip: "192.168.1.50",
      }]), { status: 200 });
    }
    return new Response(JSON.stringify({ hardware_poll_timeout: 1.5, hardware_endpoint_path: "/json" }), { status: 200 });
  }));
  render(<App />);
  expect(await screen.findByRole("heading", { name: "System Admin dashboard" })).toBeInTheDocument();
  expect(screen.getByRole("contentinfo")).toBeInTheDocument();
  expect(screen.getByText("SMART ENERGY MANAGEMENT")).toBeInTheDocument();
  expect(screen.getByRole("heading", { name: "Total Energy Today" })).toBeInTheDocument();
  expect(screen.getByRole("heading", { name: "Estimated Bill This Month" })).toBeInTheDocument();
  expect(screen.getByRole("heading", { name: "Current Power" })).toBeInTheDocument();
  expect(document.querySelectorAll(".admin-metric-card")).toHaveLength(3);
  expect(screen.getByText(/Demonstration data/)).toBeInTheDocument();
  expect(screen.getByRole("heading", { name: "Recent Alerts" })).toBeInTheDocument();
  expect(screen.getByText("Critical high voltage")).toBeInTheDocument();
  expect(screen.getByText("High voltage detected")).toBeInTheDocument();
  expect(screen.getByText("Device offline")).toBeInTheDocument();
  expect(screen.getByText("System returned to normal")).toBeInTheDocument();
  expect(screen.getByRole("heading", { name: "Top Consumers" })).toBeInTheDocument();
  expect(screen.getByText("Cooling")).toBeInTheDocument();
  expect(screen.getByText("38%")).toBeInTheDocument();
  expect(screen.getByRole("heading", { name: "Device Status" })).toBeInTheDocument();
  expect(screen.getByRole("button", { name: "1 Day" })).toBeInTheDocument();
  expect(screen.getByRole("button", { name: "1 Week" })).toBeInTheDocument();
  expect(screen.getByRole("button", { name: "1 Month" })).toBeInTheDocument();
  expect(screen.getByRole("button", { name: "1 Year" })).toBeInTheDocument();
  await user.click(screen.getByRole("button", { name: "1 Year" }));
  expect(screen.getByRole("button", { name: "1 Year" })).toHaveAttribute("aria-pressed", "true");
  expect(screen.getByRole("img", { name: /1 Year energy consumption in kWh/ })).toBeInTheDocument();
  expect(screen.getByText("Kitchen meter")).toBeInTheDocument();
  expect(screen.getByText("VW-0008")).toBeInTheDocument();
  expect(screen.queryByText("192.168.1.50")).not.toBeInTheDocument();
  const deviceTable = screen.getByRole("table", { name: "Device status" });
  expect(within(deviceTable).getAllByRole("columnheader").map((header) => header.textContent)).toEqual([
    "Device ID", "Status", "Last Seen",
  ]);
  expect(screen.queryByText(/Power Factor|Monthly Overview/i)).not.toBeInTheDocument();
  expect(screen.getByRole("button", { name: "Save settings" })).toBeInTheDocument();
});

test("polls connected hardware and marks readings unavailable when a poll fails", async () => {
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
  expect(screen.getByRole("img", { name: "Appliance load unavailable" })).toBeInTheDocument();
  expect(screen.getByText("Voltage").parentElement).toHaveTextContent("— V");
});
