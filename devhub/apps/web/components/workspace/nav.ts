export interface WorkspaceNavItem {
  href: string;
  label: string;
  icon: string;
}

export const WORKSPACE_NAV: readonly WorkspaceNavItem[] = [
  { href: "/workspace/overview", label: "Tổng quan", icon: "📊" },
  { href: "/workspace/portfolio", label: "Portfolio Web", icon: "🌐" },
  { href: "/workspace/projects", label: "Dự án GitHub", icon: "💻" },
  { href: "/workspace/cv", label: "Quản lý CV / Resume", icon: "📄" },
  { href: "/workspace/templates", label: "Mẫu giao diện", icon: "🎨" },
  { href: "/workspace/settings", label: "Cài đặt", icon: "⚙️" },
];

/** Shown only to admins; the API checks the role on every request anyway. */
export const ADMIN_NAV_ITEM: WorkspaceNavItem = { href: "/workspace/admin", label: "Quản trị", icon: "🛡️" };

export function findNavItem(pathname: string): WorkspaceNavItem | undefined {
  return [...WORKSPACE_NAV, ADMIN_NAV_ITEM].find((item) => pathname === item.href || pathname.startsWith(`${item.href}/`));
}
