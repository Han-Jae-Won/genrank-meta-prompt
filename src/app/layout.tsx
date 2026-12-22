import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "통합 크리에이티브 & App·Web 메타 프롬프트 스튜디오",
  description:
    "숏폼 · 뮤직비디오 · 음악(Suno/Udio) · 슬로건 · 네이밍 · App·Web 통합 원샷 및 단계별 메타 프롬프트 생성기 (쉬운 3클릭 모드 & 인텔리전스 도움말 내장)",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="ko">
      <body className="min-h-screen antialiased selection:bg-indigo-500/30 selection:text-indigo-100">
        {children}
      </body>
    </html>
  );
}
