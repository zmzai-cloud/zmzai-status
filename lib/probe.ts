/**
 * 探针 + 状态判定（纯函数，便于测试）。
 *
 * 判定规则：
 * - HTTP 200 且 body.ok === true → ok
 * - HTTP 200 且 body.ok === false，或 200 但依赖异常 → degraded
 * - 超时 / 非 200 / 网络错误 → down
 */

export type ServiceState = "ok" | "degraded" | "down";

export interface ProbeResult {
  name: string;
  state: ServiceState;
  latencyMs: number | null;
  code: number | null;
  deps: Record<string, boolean>;
  checkedAt: string;
  error?: string;
}

export interface HealthBody {
  ok?: unknown;
  deps?: unknown;
}

/** 从 /api/health 响应体解析状态（纯函数）。 */
export function classifyHealth(name: string, code: number | null, body: unknown, latencyMs: number | null, checkedAt: string, error?: string): ProbeResult {
  if (code === null) {
    return { name, state: "down", latencyMs: null, code: null, deps: {}, checkedAt, error: error ?? "network error" };
  }
  if (code !== 200) {
    return { name, state: "down", latencyMs, code, deps: {}, checkedAt, error: `HTTP ${code}` };
  }
  const health = (body ?? {}) as HealthBody;
  const deps: Record<string, boolean> = {};
  if (health.deps && typeof health.deps === "object") {
    for (const [k, v] of Object.entries(health.deps as Record<string, unknown>)) {
      deps[k] = Boolean(v);
    }
  }
  const depsAllOk = Object.values(deps).every(Boolean);
  const okFlag = health.ok === true;
  const state: ServiceState = okFlag ? (depsAllOk ? "ok" : "degraded") : "degraded";
  return { name, state, latencyMs, code, deps, checkedAt };
}

/** 状态翻转判定（纯函数）：ok→down / down→ok（含 degraded→down / down→degraded）都算翻转。 */
export function stateFlipped(previous: ServiceState | undefined, current: ServiceState): boolean {
  if (!previous) return false;
  return previous !== current;
}

/** 人类可读的告警文案。 */
export function alertMessage(result: ProbeResult, previous: ServiceState): string {
  const dir = currentWorse(previous, result.state)
    ? `🔴 ${result.name} 故障`
    : `🟢 ${result.name} 恢复`;
  const latency = result.latencyMs === null ? "-" : `${result.latencyMs} ms`;
  return `${dir}：${previous} → ${result.state}（HTTP ${result.code ?? "-"}，${latency}）${result.error ? `，${result.error}` : ""}`;
}

function currentWorse(prev: ServiceState, curr: ServiceState): boolean {
  const rank: Record<ServiceState, number> = { ok: 0, degraded: 1, down: 2 };
  return rank[curr] > rank[prev];
}
