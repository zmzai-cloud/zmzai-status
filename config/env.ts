import { z } from "zod";

const optionalEnvString = z.preprocess(
  (value) => (typeof value === "string" && value.trim() === "" ? undefined : value),
  z.string().optional(),
);

const envSchema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  APP_URL: z.string().url().default("http://localhost:3006"),
  /** 覆盖默认探测目标（JSON 数组 [{name,url,domain}]，本地开发用） */
  STATUS_TARGETS: optionalEnvString,
  // 告警通道（最小实现：webhook 优先，SMTP 按需）
  STATUS_ALERT_WEBHOOK_URL: optionalEnvString,
  STATUS_ALERT_EMAIL: optionalEnvString,
  EMAIL_PROVIDER: z.enum(["console", "smtp"]).default("console"),
  EMAIL_FROM: optionalEnvString,
  SMTP_HOST: optionalEnvString,
  SMTP_PORT: z.coerce.number().int().min(1).max(65535).default(465),
  SMTP_SECURE: z.preprocess(
    (v) => v === undefined || v === null || v === "" ? undefined : v === "true" || v === "1",
    z.boolean().default(true),
  ),
  SMTP_USER: optionalEnvString,
  SMTP_PASSWORD: optionalEnvString,
});

export type ServerEnv = z.infer<typeof envSchema>;

let cachedEnv: ServerEnv | undefined;

export function getServerEnv(): ServerEnv {
  cachedEnv ??= envSchema.parse(process.env);
  return cachedEnv;
}
