import "server-only";

import { NextResponse } from "next/server.js";

const FORBIDDEN_ORIGIN_MESSAGE = "管理员请求来源不被允许。";

export function parseStrictHttpOrigin(value: string) {
  try {
    const url = new URL(value);
    const isHttp = url.protocol === "http:" || url.protocol === "https:";

    if (
      !isHttp ||
      url.username ||
      url.password ||
      url.pathname !== "/" ||
      url.search ||
      url.hash ||
      url.href !== `${url.origin}/`
    ) {
      return null;
    }

    return url.origin;
  } catch {
    return null;
  }
}

export function resolveAdminSiteOrigin(request: Request) {
  const configuredOrigin = process.env.ADMIN_SITE_ORIGIN?.trim();

  if (configuredOrigin) {
    return parseStrictHttpOrigin(configuredOrigin);
  }

  try {
    return parseStrictHttpOrigin(new URL(request.url).origin);
  } catch {
    return null;
  }
}

export function rejectCrossOriginAdminRequest(request: Request) {
  const origin = request.headers.get("origin");

  if (!origin) {
    return new NextResponse(FORBIDDEN_ORIGIN_MESSAGE, { status: 403 });
  }

  const expectedOrigin = resolveAdminSiteOrigin(request);
  const requestOrigin = origin ? parseStrictHttpOrigin(origin) : null;

  if (expectedOrigin && requestOrigin === expectedOrigin) {
    return null;
  }

  return new NextResponse(FORBIDDEN_ORIGIN_MESSAGE, { status: 403 });
}
