"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useSession } from "@/lib/session";
import { ADMIN_NAV_ITEM, WORKSPACE_NAV, findNavItem } from "./nav";

export function SidebarNav() {
  const active = findNavItem(usePathname());
  const { user } = useSession();
  const items = user?.role === "admin" ? [...WORKSPACE_NAV, ADMIN_NAV_ITEM] : WORKSPACE_NAV;
  return (
    <nav className="flex-1 overflow-y-auto py-6 px-4 space-y-1" aria-label="Workspace">
      <div className="text-xs font-semibold text-outline uppercase tracking-wider mb-3 px-2">Workspace</div>
      {items.map((item) => {
        const isActive = item === active;
        return (
          <Link
            key={item.href}
            href={item.href}
            aria-current={isActive ? "page" : undefined}
            className={`flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm transition-colors ${
              item.href === "/workspace/settings" ? "mt-4" : ""
            } ${
              isActive
                ? "bg-primary-container/80 text-on-primary-container font-medium shadow-sm border border-primary/20"
                : "text-on-surface-variant hover:bg-surface-container hover:text-on-surface"
            }`}
          >
            <span className="text-lg" aria-hidden="true">{item.icon}</span> {item.label}
          </Link>
        );
      })}
    </nav>
  );
}

export function Breadcrumb() {
  const active = findNavItem(usePathname());
  return (
    <nav aria-label="Breadcrumb" className="flex items-center gap-2 text-sm text-on-surface-variant font-medium">
      <span>Workspace</span>
      <span className="text-outline">/</span>
      <span className="text-on-surface" aria-current="page">{active?.label ?? "Tổng quan"}</span>
    </nav>
  );
}
