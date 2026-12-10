import type { ReactNode } from "react";

export function PageHeader({ title, description, actions }: { title: string; description: string; actions?: ReactNode }) {
  return (
    <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
      <div>
        <h1 className="text-3xl font-bold text-on-surface tracking-tight mb-2">{title}</h1>
        <p className="text-sm text-on-surface-variant max-w-2xl">{description}</p>
      </div>
      {actions && <div className="flex items-center gap-3">{actions}</div>}
    </div>
  );
}

/** Badge for features that arrive in a later stage, so buttons never look broken. */
export function ComingSoon({ children = "Sắp có" }: { children?: string }) {
  return (
    <span className="font-mono text-[10px] uppercase tracking-wider px-2 py-0.5 rounded-full bg-surface-container-highest text-on-surface-variant">
      {children}
    </span>
  );
}

export function Card({ title, children, className = "" }: { title?: string; children: ReactNode; className?: string }) {
  return (
    <section className={`p-6 rounded-xl bg-surface-container-low border border-surface-container shadow-sm space-y-4 ${className}`}>
      {title && <h2 className="text-lg font-semibold text-on-surface border-b border-surface-container pb-3">{title}</h2>}
      {children}
    </section>
  );
}
