import { NextResponse } from "next/server";

import { ensurePolling, statusSnapshot } from "@/lib/poller";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** GET /api/status — 状态页数据源（JSON）。 */
export async function GET() {
  ensurePolling();
  return NextResponse.json(statusSnapshot(), { headers: { "Cache-Control": "no-store" } });
}
