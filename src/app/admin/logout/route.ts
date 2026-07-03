import { NextResponse, type NextRequest } from "next/server";

import { destroyAdminSession } from "@/lib/auth/session";

export const runtime = "nodejs";

function redirectToLogin(request: NextRequest) {
  return NextResponse.redirect(new URL("/admin/login", request.url), {
    status: 303,
  });
}

export async function GET(request: NextRequest) {
  await destroyAdminSession();

  return redirectToLogin(request);
}

export async function POST(request: NextRequest) {
  await destroyAdminSession();

  return redirectToLogin(request);
}
