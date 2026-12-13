import { classifyHealth, stateFlipped, alertMessage, type ProbeResult, type ServiceState } from "@/lib/probe";
import { probeTargets } from "@/lib/targets";
import { sendAlert } from "@/lib/alert";

/**
 * 服务端轮询器：30s 一轮，结果缓存在 globalThis（Next.js dev 热重载/多实例安全）。
 * 状态翻转（ok→down / down→ok，含 degraded 边界变化）→ 触发一次告警。
 */

const POLL_INTERVAL_MS = 30_000;
const PROBE_TIMEOUT_MS = 5_000;
const MAX_FLIP_LOG = 50;

interface StatusCache {
  results: Map<string, ProbeResult>;
  previous: Map<string, ServiceState>;
  flips: Array<{ at: string; message: string }>;
  lastPollAt: string | null;
  polling: boolean;
  timer?: ReturnType<typeof setInterval>;
}

const globalCache = globalThis as typeof globalThis & { __zmzaiStatusCache?: StatusCache };
const cache: StatusCache = globalCache.__zmzaiStatusCache ?? {
  results: new Map(),
  previous: new Map(),
  flips: [],
  lastPollAt: null,
  polling: false,
};
globalCache.__zmzaiStatusCache = cache;

export async function probeOne(name: string, url: string): Promise<ProbeResult> {
  const started = Date.now();
  try {
    const res = await fetch(url, {
      cache: "no-store",
      signal: AbortSignal.timeout(PROBE_TIMEOUT_MS),
      headers: { "user-agent": "zmzai-status/0.1" },
    });
    const latencyMs = Date.now() - started;
    const body = await res.json().catch(() => null);
    return classifyHealth(name, res.status, body, latencyMs, new Date().toISOString());
  } catch (err) {
    const error = err instanceof Error ? err.message : String(err);
    return classifyHealth(name, null, null, null, new Date().toISOString(), error);
  }
}

export async function pollAll(): Promise<ProbeResult[]> {
  const targets = probeTargets();
  const settled = await Promise.all(targets.map((t) => probeOne(t.name, t.url)));
  cache.lastPollAt = new Date().toISOString();
  for (const result of settled) {
    const prev = cache.results.get(result.name)?.state;
    cache.results.set(result.name, result);
    if (stateFlipped(prev, result.state)) {
      const message = alertMessage(result, prev ?? "ok");
      cache.flips.unshift({ at: result.checkedAt, message });
      if (cache.flips.length > MAX_FLIP_LOG) cache.flips.length = MAX_FLIP_LOG;
      // 告警直发，失败只打日志（sendAlert 内部 allSettled）
      void sendAlert(`[zmzai status] ${result.name} ${prev}→${result.state}`, message);
    }
  }
  return settled;
}

export function ensurePolling(): void {
  if (cache.timer) return;
  // 首次访问/启动先探一轮（不阻塞响应），再挂定时器。
  void pollAll();
  cache.timer = setInterval(() => {
    if (cache.polling) return;
    cache.polling = true;
    void pollAll().finally(() => {
      cache.polling = false;
    });
  }, POLL_INTERVAL_MS);
  // 不阻止进程退出
  if (cache.timer && typeof cache.timer.unref === "function") cache.timer.unref();
}

export interface StatusSnapshot {
  lastPollAt: string | null;
  results: ProbeResult[];
  flips: Array<{ at: string; message: string }>;
}

export function statusSnapshot(): StatusSnapshot {
  return {
    lastPollAt: cache.lastPollAt,
    results: [...cache.results.values()].sort((a, b) => a.name.localeCompare(b.name)),
    flips: cache.flips.slice(0, 20),
  };
}
