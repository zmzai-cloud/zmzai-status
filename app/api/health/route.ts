import { NextResponse } from "next/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** GET /api/health — 状态页自身健康（也被纳入探测列表）。 */
export async function GET() {
  return NextResponse.json({ ok: true, deps: {} }, { headers: { "Cache-Control": "no-store" } });
}
