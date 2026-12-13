import nodemailer from "nodemailer";

import { getServerEnv } from "@/config/env";

/**
 * 告警直发（最小实现）：webhook 优先，其次 SMTP 邮件，都未配置只打日志。
 * 通知中枢（workos 收件箱）是另一个会话的事，这里不做重试/去噪/聚合。
 */

export async function sendAlert(subject: string, text: string): Promise<void> {
  const env = getServerEnv();
  const results = await Promise.allSettled([
    env.STATUS_ALERT_WEBHOOK_URL ? sendWebhook(env.STATUS_ALERT_WEBHOOK_URL, subject, text) : Promise.resolve("skipped" as const),
    env.STATUS_ALERT_EMAIL ? sendEmail(subject, text) : Promise.resolve("skipped" as const),
  ]);
  for (const r of results) {
    if (r.status === "rejected") console.error("[status-alert] 通道失败：", r.reason);
  }
}

async function sendWebhook(url: string, subject: string, text: string): Promise<void> {
  const res = await fetch(url, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ subject, text, at: new Date().toISOString(), source: "zmzai-status" }),
    signal: AbortSignal.timeout(5_000),
    cache: "no-store",
  });
  if (!res.ok) throw new Error(`webhook HTTP ${res.status}`);
}

async function sendEmail(subject: string, text: string): Promise<void> {
  const env = getServerEnv();
  const to = env.STATUS_ALERT_EMAIL!;
  if (env.EMAIL_PROVIDER !== "smtp" || !env.SMTP_HOST) {
    // console 模式：仅落服务端日志（对齐 muzhi 的 console/smtp 抽象思路）
    console.info(`[status-email] to=${to} subject=${subject}\n${text}`);
    return;
  }
  const transporter = nodemailer.createTransport({
    host: env.SMTP_HOST,
    port: env.SMTP_PORT,
    secure: env.SMTP_SECURE,
    ...(env.SMTP_USER ? { auth: { user: env.SMTP_USER, pass: env.SMTP_PASSWORD ?? "" } } : {}),
    connectionTimeout: 5_000,
    greetingTimeout: 5_000,
    socketTimeout: 10_000,
    disableFileAccess: true,
    disableUrlAccess: true,
  });
  await transporter.sendMail({
    from: env.EMAIL_FROM ?? env.SMTP_USER ?? "zmzai-status@zmzai.cloud",
    to,
    subject,
    text,
  });
}
