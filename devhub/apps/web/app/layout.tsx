import type { Metadata, Viewport } from "next";
import { Inter, JetBrains_Mono } from "next/font/google";
import { siteUrl } from "@/lib/site";
import "./globals.css";

// Both fonts ship a Vietnamese subset, so diacritics (ơ, ư, ạ, ễ…) render in the
// intended typeface instead of falling back to a system font.
const inter = Inter({
  variable: "--font-inter",
  subsets: ["latin", "vietnamese"],
  display: "swap",
});

const jetbrainsMono = JetBrains_Mono({
  variable: "--font-jetbrains-mono",
  subsets: ["latin", "vietnamese"],
  display: "swap",
});

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl()),
  title: "DevHub — Nền tảng Portfolio & CV cho Lập trình viên",
  description:
    "Biến hồ sơ GitHub thành Portfolio và CV lập trình viên chuyên nghiệp. Nhập dự án tự động, nâng tầm nội dung với AI, chọn giao diện mẫu tinh tế và xuất bản chỉ trong vài phút.",
  keywords: ["portfolio", "developer", "github", "cv", "resume", "lập trình viên"],
  authors: [{ name: "DevHub Team" }],
  openGraph: {
    title: "DevHub — Nền tảng Portfolio & CV cho Lập trình viên",
    description: "Xây dựng Portfolio giúp bạn luôn nổi bật.",
    type: "website",
    locale: "vi_VN",
    siteName: "DevHub",
  },
  twitter: {
    card: "summary_large_image",
    title: "DevHub — Nền tảng Portfolio & CV cho Lập trình viên",
    description: "Xây dựng Portfolio giúp bạn luôn nổi bật.",
  },
};

// Matches --background so mobile browser chrome blends with the dark theme.
export const viewport: Viewport = { themeColor: "#0f131d", colorScheme: "dark" };

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="vi"
      className={`${inter.variable} ${jetbrainsMono.variable} dark h-full antialiased`}
    >
      <body className="min-h-full flex flex-col bg-background text-on-surface font-sans">
        {children}
      </body>
    </html>
  );
}
