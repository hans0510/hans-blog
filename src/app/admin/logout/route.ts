import { NextResponse, type NextRequest } from "next/server.js";

import { rejectCrossOriginAdminRequest } from "@/lib/auth/csrf";
import { destroyAdminSession } from "@/lib/auth/session";

export const runtime = "nodejs";

function redirectToLogin(request: NextRequest) {
  return NextResponse.redirect(new URL("/admin/login", request.url), {
    status: 303,
  });
}

export async function GET(request: NextRequest) {
  return redirectToLogin(request);
}

export async function POST(request: NextRequest) {
  const csrfFailure = rejectCrossOriginAdminRequest(request);

  if (csrfFailure) {
    return csrfFailure;
  }

  await destroyAdminSession();

  return redirectToLogin(request);
}
