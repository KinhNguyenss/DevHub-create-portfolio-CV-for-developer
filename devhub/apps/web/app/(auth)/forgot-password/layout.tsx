import type { Metadata } from "next";

// The page itself is a client component, so its tab title lives here.
export const metadata: Metadata = { title: "Quên mật khẩu · DevHub" };

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
