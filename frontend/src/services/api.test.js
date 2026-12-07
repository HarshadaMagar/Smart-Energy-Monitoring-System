import { afterEach, expect, test, vi } from "vitest";
import { api } from "./api";

afterEach(() => {
  vi.unstubAllGlobals();
});

test("sends credentialed API requests to the configured backend base", async () => {
  const configuredBase = (
    import.meta.env.VITE_API_BASE_URL || "http://localhost:5000"
  ).replace(/\/+$/, "");
  const fetchMock = vi.fn(async () => new Response(JSON.stringify({ status: "ok" }), { status: 200 }));
  vi.stubGlobal("fetch", fetchMock);

  await expect(api("/api/health")).resolves.toEqual({ status: "ok" });

  expect(fetchMock).toHaveBeenCalledWith(
    `${configuredBase}/api/health`,
    expect.objectContaining({
      credentials: "include",
      headers: expect.objectContaining({ "Content-Type": "application/json" }),
    }),
  );
});

test("reports a useful error when the backend cannot be reached", async () => {
  vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new TypeError("Failed to fetch")));

  await expect(api("/api/auth/login")).rejects.toThrow(
    "Cannot reach the VoltWise backend. Start Flask and check VITE_API_BASE_URL.",
  );
});

test("keeps the backend email-delivery error visible", async () => {
  vi.stubGlobal("fetch", vi.fn(async () => new Response(JSON.stringify({
    error: "Unable to send a verification email. Check the email server settings and try again.",
  }), { status: 503 })));

  await expect(api("/api/auth/login")).rejects.toThrow(
    "Unable to send a verification email. Check the email server settings and try again.",
  );
});
