import type { Metadata } from "next";
import "./globals.css";
import "../styles/legacy.css";
import "../styles/base.css";
import "../styles/app-shell.css";
import "../styles/operations.css";
import "../styles/governance.css";
import "../styles/digital-twin.css";

export const metadata: Metadata = {
  title: "AIDC 智能化运维管理平台",
  description: "面向 AIDC 高密基础设施的运维决策、风险闭环与控制审批平台"
};

export default function RootLayout({
  children
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="zh-CN">
      <body>{children}</body>
    </html>
  );
}
