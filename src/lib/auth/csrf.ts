import "server-only";

import { NextResponse } from "next/server.js";

const FORBIDDEN_ORIGIN_MESSAGE = "Forbidden admin request origin.";

function getExpectedOrigin(request: Request) {
  const forwardedHost = request.headers.get("x-forwarded-host")?.trim();
  const host = forwardedHost || request.headers.get("host")?.trim();
  const forwardedProto = request.headers.get("x-forwarded-proto")?.trim();
  const protocol =
    forwardedProto || new URL(request.url).protocol.replace(/:$/, "");

  if (!host) {
    return new URL(request.url).origin;
  }

  return `${protocol}://${host}`;
}

export function rejectCrossOriginAdminRequest(request: Request) {
  const origin = request.headers.get("origin");

  if (!origin) {
    return new NextResponse(FORBIDDEN_ORIGIN_MESSAGE, { status: 403 });
  }

  try {
    if (new URL(origin).origin === getExpectedOrigin(request)) {
      return null;
    }
  } catch {
    return new NextResponse(FORBIDDEN_ORIGIN_MESSAGE, { status: 403 });
  }

  return new NextResponse(FORBIDDEN_ORIGIN_MESSAGE, { status: 403 });
}
