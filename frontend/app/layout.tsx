import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "CYBERME",
  description: "赛博分身问卷、聊天和地图探索的一体化前端。"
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
