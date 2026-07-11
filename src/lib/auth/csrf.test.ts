import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

import { rejectCrossOriginAdminRequest } from "./csrf";

const originalAdminSiteOrigin = process.env.ADMIN_SITE_ORIGIN;

afterEach(() => {
  if (originalAdminSiteOrigin === undefined) {
    delete process.env.ADMIN_SITE_ORIGIN;
  } else {
    process.env.ADMIN_SITE_ORIGIN = originalAdminSiteOrigin;
  }
});

function request(origin: string, host = "attacker.example") {
  return new Request("http://127.0.0.1:3000/api/admin/posts/delete", {
    method: "POST",
    headers: { Host: host, Origin: origin },
  });
}

describe("rejectCrossOriginAdminRequest", () => {
  it("accepts only the configured canonical origin", () => {
    process.env.ADMIN_SITE_ORIGIN = "https://blog.example";

    expect(
      rejectCrossOriginAdminRequest(request("https://blog.example")),
    ).toBeNull();
    expect(
      rejectCrossOriginAdminRequest(request("http://attacker.example"))
        ?.status,
    ).toBe(403);
  });

  it("uses only request.url origin when no canonical origin is configured", () => {
    delete process.env.ADMIN_SITE_ORIGIN;

    expect(
      rejectCrossOriginAdminRequest(request("http://127.0.0.1:3000")),
    ).toBeNull();
    expect(
      rejectCrossOriginAdminRequest(request("http://attacker.example"))
        ?.status,
    ).toBe(403);
  });

  it.each([
    "not an absolute URL",
    "/admin",
    "ftp://blog.example",
    "https://author:" + "placeholder@blog.example",
    "https://blog.example/admin",
    "https://blog.example/?mode=admin",
    "https://blog.example/#admin",
  ])("fails closed for invalid configured origin %s", (configuredOrigin) => {
    process.env.ADMIN_SITE_ORIGIN = configuredOrigin;

    expect(
      rejectCrossOriginAdminRequest(request("https://blog.example"))?.status,
    ).toBe(403);
  });

  it("rejects an Origin header containing non-origin components", () => {
    process.env.ADMIN_SITE_ORIGIN = "https://blog.example";

    expect(
      rejectCrossOriginAdminRequest(request("https://blog.example/path"))
        ?.status,
    ).toBe(403);
  });
});
