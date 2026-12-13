/**
 * 探测目标注册表。
 *
 * 默认列表 = zmzai-cloud/scripts/deploy-targets.sh 的副本（勿耦合，读副本）+ memory。
 * 生产：每个服务探公网域名；本地开发：STATUS_TARGETS 环境变量覆盖（JSON 数组），
 * 支持指向 http://127.0.0.1:PORT。
 *
 * 格式：name|repo|port|domain（与 deploy-targets.sh 一致）
 */

export interface ProbeTarget {
  name: string;
  /** 探测 URL（GET /api/health） */
  url: string;
  /** 展示用域名 */
  domain: string;
}

const DEFAULT_TARGETS: ProbeTarget[] = [
  { name: "auth", url: "https://auth.zmzai.cloud/api/health", domain: "auth.zmzai.cloud" },
  { name: "relay", url: "https://m.zmzai.cloud/api/health", domain: "m.zmzai.cloud" },
  { name: "hub", url: "https://zmzai.cloud/api/health", domain: "zmzai.cloud" },
  { name: "muzhi", url: "https://muzhi.zmzai.cloud/api/health", domain: "muzhi.zmzai.cloud" },
  { name: "sandbox", url: "https://z.zmzai.cloud/api/health", domain: "z.zmzai.cloud" },
  { name: "agent", url: "https://a.zmzai.cloud/api/health", domain: "a.zmzai.cloud" },
  { name: "workos", url: "https://i.zmzai.cloud/api/health", domain: "i.zmzai.cloud" },
  { name: "arena", url: "https://arena.zmzai.cloud/api/health", domain: "arena.zmzai.cloud" },
  { name: "memory", url: "https://k.zmzai.cloud/api/health", domain: "k.zmzai.cloud" },
  { name: "billing", url: "http://127.0.0.1:3005/api/health", domain: "b.zmzai.cloud" },
];

/** 状态页探针到自己，也纳入列表（自监控）。 */
export function probeTargets(): ProbeTarget[] {
  const override = process.env.STATUS_TARGETS?.trim();
  if (override) {
    try {
      const parsed = JSON.parse(override) as Array<{ name?: unknown; url?: unknown; domain?: unknown }>;
      if (Array.isArray(parsed) && parsed.length) {
        return parsed
          .filter((t) => typeof t?.url === "string" && typeof t?.name === "string")
          .map((t) => ({
            name: t.name as string,
            url: t.url as string,
            domain: typeof t.domain === "string" ? t.domain : (t.url as string),
          }));
      }
    } catch {
      console.error("[status] STATUS_TARGETS 解析失败，回退默认目标列表");
    }
  }
  return DEFAULT_TARGETS;
}
