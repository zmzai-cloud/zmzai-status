import { ensurePolling, statusSnapshot } from "@/lib/poller";
import type { ProbeResult, ServiceState } from "@/lib/probe";

export const dynamic = "force-dynamic";

const STATE_META: Record<ServiceState, { label: string; color: string; bg: string }> = {
  ok: { label: "正常", color: "#1d7729", bg: "#e9f5ea" },
  degraded: { label: "降级", color: "#8a6116", bg: "#f7f1e2" },
  down: { label: "故障", color: "#a83232", bg: "#f8e8e8" },
};

function StateBadge({ state }: { state: ServiceState }) {
  const meta = STATE_META[state];
  return (
    <span style={{ display: "inline-block", padding: "2px 10px", borderRadius: 3, background: meta.bg, color: meta.color, fontSize: 12, fontWeight: 600 }}>
      {meta.label}
    </span>
  );
}

function ServiceRow({ result }: { result: ProbeResult }) {
  const latency = result.latencyMs === null ? "—" : `${result.latencyMs} ms`;
  const deps = Object.entries(result.deps);
  return (
    <tr>
      <td style={{ padding: "10px 12px", borderBottom: "1px solid #ececee" }}>
        <span style={{ fontWeight: 600 }}>{result.name}</span>
        <span style={{ color: "#9a9da5", fontSize: 12, marginLeft: 8 }}>{result.name === "status" ? "本页" : ""}</span>
      </td>
      <td style={{ padding: "10px 12px", borderBottom: "1px solid #ececee", color: "#6c6f78", fontSize: 13 }}>{result.code ?? "—"}</td>
      <td style={{ padding: "10px 12px", borderBottom: "1px solid #ececee", color: "#6c6f78", fontSize: 13 }}>{latency}</td>
      <td style={{ padding: "10px 12px", borderBottom: "1px solid #ececee", fontSize: 13 }}>
        {deps.length === 0 ? "—" : deps.map(([k, v]) => (
          <span key={k} style={{ marginRight: 10, color: v ? "#1d7729" : "#a83232" }}>{v ? "●" : "○"} {k}</span>
        ))}
      </td>
      <td style={{ padding: "10px 12px", borderBottom: "1px solid #ececee" }}><StateBadge state={result.state} /></td>
      <td style={{ padding: "10px 12px", borderBottom: "1px solid #ececee", color: "#6c6f78", fontSize: 12 }}>{result.checkedAt.slice(11, 19)} UTC</td>
    </tr>
  );
}

export default function StatusPage() {
  ensurePolling();
  const snapshot = statusSnapshot();
  const allOk = snapshot.results.length > 0 && snapshot.results.every((r) => r.state === "ok");

  return (
    <main style={{ maxWidth: 760, margin: "56px auto", padding: "0 24px" }}>
      <header style={{ marginBottom: 28 }}>
        <h1 style={{ fontSize: 22, fontWeight: 600, margin: 0 }}>
          {allOk ? "所有系统运行正常" : "部分服务异常"}
        </h1>
        <p style={{ color: "#6c6f78", fontSize: 13, margin: "8px 0 0" }}>
          每 30 秒探测一次 · 上次检查：{snapshot.lastPollAt ? snapshot.lastPollAt.replace("T", " ").slice(0, 19) + " UTC" : "进行中…"}
        </p>
      </header>

      <table style={{ width: "100%", borderCollapse: "collapse", border: "1px solid #ececee", borderRadius: 6 }}>
        <thead>
          <tr>
            {["服务", "HTTP", "延迟", "依赖", "状态", "检查时间"].map((h) => (
              <th key={h} style={{ padding: "8px 12px", textAlign: "left", fontSize: 12, fontWeight: 600, background: "#f6f6f7", borderBottom: "1px solid #ececee" }}>{h}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {snapshot.results.map((r) => <ServiceRow key={r.name} result={r} />)}
          {snapshot.results.length === 0 && (
            <tr><td style={{ padding: 16, color: "#6c6f78", fontSize: 13 }} colSpan={6}>首轮探测进行中，请稍候…</td></tr>
          )}
        </tbody>
      </table>

      {snapshot.flips.length > 0 && (
        <section style={{ marginTop: 32 }}>
          <h2 style={{ fontSize: 15, fontWeight: 600 }}>最近状态变化</h2>
          <ul style={{ listStyle: "none", padding: 0, marginTop: 8 }}>
            {snapshot.flips.map((f, i) => (
              <li key={`${f.at}-${i}`} style={{ padding: "8px 0", borderBottom: "1px solid #f1f1f3", fontSize: 13, color: "#44474e" }}>
                <span style={{ color: "#9a9da5", marginRight: 10, fontSize: 12 }}>{f.at.replace("T", " ").slice(0, 19)} UTC</span>
                {f.message}
              </li>
            ))}
          </ul>
        </section>
      )}

      <footer style={{ marginTop: 40, fontSize: 12, color: "#9a9da5" }}>
        zmzai status · 页面每 30 秒自动刷新 · 数据源 /api/status
      </footer>
      <ClientRefresh />
    </main>
  );
}

function ClientRefresh() {
  return (
    <script
      dangerouslySetInnerHTML={{ __html: "setTimeout(function(){location.reload()},30000)" }}
    />
  );
}
