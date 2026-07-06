import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Hans 的技术实验室",
  description: "记录技术笔记、系统草图和软件构建实验的个人技术实验室。",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="zh-Hans" className="h-full antialiased">
      <body>{children}</body>
    </html>
  );
}
