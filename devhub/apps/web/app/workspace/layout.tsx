import type { Metadata } from "next";
import Link from "next/link";
import type { ReactNode } from "react";
import { RequireAuth } from "@/components/auth/require-auth";
import { Breadcrumb, SidebarNav } from "@/components/workspace/sidebar-nav";
import { NotificationBell } from "@/components/workspace/notification-bell";
import { UserBadge } from "@/components/workspace/user-badge";

export const metadata: Metadata = { title: "Workspace · DevHub" };

export default function WorkspaceLayout({ children }: { children: ReactNode }) {
  return (
    <div className="bg-surface text-on-surface min-h-screen flex selection:bg-primary selection:text-on-primary">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 focus:px-4 focus:py-2 focus:rounded-lg focus:bg-primary focus:text-on-primary"
      >
        Bỏ qua tới nội dung chính
      </a>
      {/* Sidebar */}
      <aside className="fixed top-0 left-0 bottom-0 w-64 bg-surface-container-low/95 backdrop-blur border-r border-surface-container flex flex-col z-40 shadow-xl">
        <div className="h-16 flex items-center px-6 border-b border-surface-container">
          <Link href="/" aria-label="DevHub — Trang chủ" className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-lg bg-surface-container-high flex items-center justify-center text-primary font-bold">D</div>
            <span className="font-semibold tracking-tight text-on-surface">DevHub</span>
          </Link>
        </div>

        <SidebarNav />

        <div className="p-4 border-t border-surface-container">
          <UserBadge />
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 ml-64 flex flex-col min-h-screen">
        <header className="h-16 bg-surface-container-lowest/80 backdrop-blur sticky top-0 z-30 border-b border-surface-container px-8 flex items-center justify-between">
          <Breadcrumb />
          <NotificationBell />
        </header>

        <main id="main-content" tabIndex={-1} className="flex-1 w-full bg-surface flex flex-col focus:outline-none">
          <RequireAuth>{children}</RequireAuth>
        </main>
      </div>
    </div>
  );
}
