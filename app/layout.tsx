import type { Metadata } from "next";
import "./globals.css";
import { LanguageProvider } from "@/lib/i18n";
import { getAccountUser } from "@/lib/auth";
import { AchievementProvider } from "@/components/achievement-provider";

export const metadata: Metadata = {
  title: "学习空间",
  description: "按课程和章节组织、上传并在线阅读课件与学习文档。",
  icons: {
    icon: "/favicon.svg",
    shortcut: "/favicon.svg",
  },
};

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const user = await getAccountUser();
  return (
    <html lang="zh-CN">
      <body className="antialiased"><LanguageProvider><AchievementProvider key={user?.userId ?? "guest"} accountId={user?.userId ?? null}>{children}</AchievementProvider></LanguageProvider></body>
    </html>
  );
}
