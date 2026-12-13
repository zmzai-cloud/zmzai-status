# zmzai-status

zmzai 全站状态页（独立 Next.js 服务，端口 3006）。

## 职责

1. 轮询 9+2 个服务的 `GET /api/health`（auth / relay / hub / muzhi / sandbox / agent / workos / arena / memory / billing + 自身）
2. 状态页 `/`：每服务心跳（ok / degraded / down）+ HTTP 码 + 探针延迟 + 依赖项；SSR + 30s 自动刷新
3. 告警：探针状态翻转（ok→down / down→ok，含 degraded 边界）→ webhook 或 SMTP 邮件直发（最小实现，通知中枢另有规划）

判定规则：
- `200 + {ok:true}` 且 deps 全绿 → **ok**
- `200 + {ok:true}` 但依赖异常，或 `ok:false` → **degraded**
- 非 200 / 超时（5s）/ 网络错误 → **down**

## 目标列表

默认列表是 `zmzai-cloud/scripts/deploy-targets.sh` 的**读副本**（`lib/targets.ts`，勿耦合），外加 memory（k.zmzai.cloud）与 billing（本机 3005）。
本地开发用 env 覆盖：

```bash
STATUS_TARGETS='[{"name":"billing","url":"http://127.0.0.1:3005/api/health","domain":"127.0.0.1:3005"}]'
```

## 告警通道

- `STATUS_ALERT_WEBHOOK_URL`：POST `{subject, text, at}` JSON（优先）
- `STATUS_ALERT_EMAIL` + `EMAIL_PROVIDER=smtp` + `SMTP_*`：nodemailer 直发
- 都未配置：仅服务端日志记录

## 本地运行

```bash
pnpm install
cp .env.example .env.local
pnpm dev          # http://localhost:3006
pnpm typecheck && pnpm test
```

## 部署

- 端口 3006；`deploy-targets.sh` 注册 `status|zmzai-status|3006|status.zmzai.cloud`；Caddy 反代 `status.zmzai.cloud → 127.0.0.1:3006`。
- 生产 env：服务器 `envget status` 下发 `/opt/zmzai/envs/status/.env.production`。
- CI：复制 relay 的 `.github/workflows/deploy.yml` 改 `APP_NAME=status`。

## 被探服务的 /api/health 契约

只加路由不改业务：返回 `{ok: boolean, deps?: {mongo?: boolean, relay?: boolean, ...}}`。
deps 里任一依赖为 false → 状态页显示 degraded。
