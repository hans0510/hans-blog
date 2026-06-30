import { NextResponse } from "next/server";

import { readProbe, writeProbe } from "@/lib/skeleton/probe-store";

export const runtime = "nodejs";

function probeResponse(state: Awaited<ReturnType<typeof readProbe>>) {
  return NextResponse.json({
    status: "ok",
    count: state.count,
    updatedAt: state.updatedAt,
  });
}

export async function GET() {
  return probeResponse(await readProbe());
}

export async function POST() {
  return probeResponse(await writeProbe());
}
