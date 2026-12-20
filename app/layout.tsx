import type { Metadata } from "next";
import "./landing.css";

export const metadata: Metadata = {
  title: "EduAI — Luyện viết IELTS thông minh hơn",
  description:
    "EduAI là nền tảng API AI cho giáo dục — bắt đầu với AIWriting, sinh bài tập luyện viết bám đúng lỗi sai thật của học viên.",
};

export default function LandingLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="vi">
      <head>
        <link rel="stylesheet" href="/meltano-source.css" />
      </head>
      <body>{children}</body>
    </html>
  );
}
