export const metadata = {
  title: "zmzai status",
  description: "zmzai 全站服务健康状态",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="zh-CN">
      <body style={{ margin: 0, background: "#ffffff", color: "#16181c", fontFamily: "MiSans, -apple-system, PingFang SC, sans-serif" }}>
        {children}
      </body>
    </html>
  );
}
