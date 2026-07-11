import { NextResponse, type NextRequest } from "next/server.js";

import { rejectCrossOriginAdminRequest } from "@/lib/auth/csrf";
import { destroyAdminSession } from "@/lib/auth/session";

export const runtime = "nodejs";

const INTERNAL_SERVER_ERROR = "Internal Server Error";

function resolveLoginUrl(request: NextRequest) {
  const configuredOrigin = process.env.ADMIN_SITE_ORIGIN?.trim();

  if (!configuredOrigin) {
    try {
      return new URL("/admin/login", new URL(request.url).origin);
    } catch {
      return null;
    }
  }

  try {
    const url = new URL(configuredOrigin);
    const isHttp = url.protocol === "http:" || url.protocol === "https:";
    const isOriginOnly = url.href === `${url.origin}/`;

    if (
      !isHttp ||
      !isOriginOnly ||
      url.username ||
      url.password ||
      url.pathname !== "/" ||
      url.search ||
      url.hash
    ) {
      return null;
    }

    return new URL("/admin/login", url.origin);
  } catch {
    return null;
  }
}

function invalidOriginResponse() {
  return new NextResponse(INTERNAL_SERVER_ERROR, { status: 500 });
}

function redirectToLogin(loginUrl: URL) {
  return NextResponse.redirect(loginUrl, {
    status: 303,
  });
}

export async function GET(request: NextRequest) {
  const loginUrl = resolveLoginUrl(request);

  if (!loginUrl) {
    return invalidOriginResponse();
  }

  return redirectToLogin(loginUrl);
}

export async function POST(request: NextRequest) {
  const loginUrl = resolveLoginUrl(request);

  if (!loginUrl) {
    return invalidOriginResponse();
  }

  const csrfFailure = rejectCrossOriginAdminRequest(request);

  if (csrfFailure) {
    return csrfFailure;
  }

  await destroyAdminSession();

  return redirectToLogin(loginUrl);
}
