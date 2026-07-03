import "server-only";

import { NextResponse } from "next/server.js";

const FORBIDDEN_ORIGIN_MESSAGE = "Forbidden admin request origin.";

function getConfiguredAdminOrigin() {
  const configuredOrigin = process.env.ADMIN_SITE_ORIGIN?.trim();

  if (!configuredOrigin) {
    return null;
  }

  return new URL(configuredOrigin).origin;
}

function getExpectedOrigins(request: Request) {
  const requestUrl = new URL(request.url);
  const host = request.headers.get("host")?.trim();
  const origins = new Set<string>([requestUrl.origin]);
  const configuredOrigin = getConfiguredAdminOrigin();

  if (host) {
    origins.add(`${requestUrl.protocol}//${host}`);
  }

  if (configuredOrigin) {
    origins.add(configuredOrigin);
  }

  return origins;
}

export function rejectCrossOriginAdminRequest(request: Request) {
  const origin = request.headers.get("origin");

  if (!origin) {
    return new NextResponse(FORBIDDEN_ORIGIN_MESSAGE, { status: 403 });
  }

  try {
    if (getExpectedOrigins(request).has(new URL(origin).origin)) {
      return null;
    }
  } catch {
    return new NextResponse(FORBIDDEN_ORIGIN_MESSAGE, { status: 403 });
  }

  return new NextResponse(FORBIDDEN_ORIGIN_MESSAGE, { status: 403 });
}
