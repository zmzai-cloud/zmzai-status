import { describe, expect, it } from "vitest";

import { probeTargets } from "@/lib/targets";
import { alertMessage, classifyHealth, stateFlipped, type ProbeResult } from "@/lib/probe";
import { summarizeTargets } from "@/lib/__tests__/helpers";

describe("探针目标", () => {
  it("默认目标包含 9 服务 + billing", () => {
    const names = summarizeTargets(probeTargets());
    for (const n of ["auth", "relay", "hub", "muzhi", "sandbox", "agent", "workos", "arena", "memory", "billing"]) {
      expect(names).toContain(n);
    }
  });

  it("STATUS_TARGETS 覆盖默认列表", () => {
    process.env.STATUS_TARGETS = JSON.stringify([{ name: "local-billing", url: "http://127.0.0.1:3005/api/health" }]);
    const targets = probeTargets();
    expect(targets).toHaveLength(1);
    expect(targets[0]?.name).toBe("local-billing");
    delete process.env.STATUS_TARGETS;
  });

  it("STATUS_TARGETS 非法 JSON 回退默认", () => {
    process.env.STATUS_TARGETS = "not-json";
    expect(probeTargets().length).toBeGreaterThan(5);
    delete process.env.STATUS_TARGETS;
  });
});

describe("探针解析", () => {
  const at = "2026-08-30T02:00:00.000Z";

  it("200 + ok:true + deps 全绿 → ok", () => {
    const r = classifyHealth("relay", 200, { ok: true, deps: { mongo: true } }, 42, at);
    expect(r.state).toBe("ok");
    expect(r.latencyMs).toBe(42);
    expect(r.deps).toEqual({ mongo: true });
  });

  it("200 + ok:true + 依赖异常 → degraded", () => {
    const r = classifyHealth("relay", 200, { ok: true, deps: { mongo: false } }, 42, at);
    expect(r.state).toBe("degraded");
  });

  it("200 + ok:false → degraded", () => {
    const r = classifyHealth("relay", 200, { ok: false }, 42, at);
    expect(r.state).toBe("degraded");
  });

  it("非 200 → down（带 HTTP 码）", () => {
    const r = classifyHealth("relay", 502, null, 42, at);
    expect(r.state).toBe("down");
    expect(r.error).toBe("HTTP 502");
  });

  it("网络错误（code=null）→ down", () => {
    const r = classifyHealth("relay", null, null, null, at, "timeout");
    expect(r.state).toBe("down");
    expect(r.error).toBe("timeout");
    expect(r.latencyMs).toBeNull();
  });

  it("畸形 body 按降级处理不抛错", () => {
    const r = classifyHealth("relay", 200, "garbage", 10, at);
    expect(r.state).toBe("degraded");
  });
});

describe("状态翻转判定", () => {
  it("ok→down / down→ok 触发", () => {
    expect(stateFlipped("ok", "down")).toBe(true);
    expect(stateFlipped("down", "ok")).toBe(true);
  });

  it("degraded 边界变化也触发", () => {
    expect(stateFlipped("ok", "degraded")).toBe(true);
    expect(stateFlipped("degraded", "down")).toBe(true);
    expect(stateFlipped("down", "degraded")).toBe(true);
  });

  it("首次探测（无前值）不触发", () => {
    expect(stateFlipped(undefined, "down")).toBe(false);
  });

  it("同状态不触发", () => {
    expect(stateFlipped("ok", "ok")).toBe(false);
    expect(stateFlipped("down", "down")).toBe(false);
  });
});

describe("告警文案", () => {
  const base: ProbeResult = {
    name: "relay", state: "down", latencyMs: null, code: null, deps: {},
    checkedAt: "2026-08-30T02:00:00.000Z", error: "network error",
  };

  it("故障方向", () => {
    const msg = alertMessage({ ...base, state: "down" }, "ok");
    expect(msg).toContain("🔴 relay 故障");
    expect(msg).toContain("ok → down");
    expect(msg).toContain("network error");
  });

  it("恢复方向", () => {
    const msg = alertMessage({ ...base, state: "ok", latencyMs: 88, code: 200 }, "down");
    expect(msg).toContain("🟢 relay 恢复");
    expect(msg).toContain("88 ms");
  });
});
