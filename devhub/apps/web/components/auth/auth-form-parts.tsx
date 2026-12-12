import type { InputHTMLAttributes } from "react";

// Building blocks shared by the auth forms (login, register, password reset).

export function GithubButton({ label }: { label: string }) {
  const content = (
    <>
      <svg className="w-5 h-5 fill-current" viewBox="0 0 24 24" aria-hidden="true">
        <path d="M12 0C5.37 0 0 5.37 0 12c0 5.31 3.435 9.795 8.205 11.385.6.105.825-.255.825-.57 0-.285-.015-1.23-.015-2.235-3.015.555-3.795-.735-4.035-1.41-.135-.345-.72-1.41-1.23-1.695-.42-.225-1.02-.78-.015-.795.945-.015 1.62.87 1.845 1.23 1.08 1.815 2.805 1.305 3.495.99.105-.78.42-1.305.765-1.605-2.67-.3-5.46-1.335-5.46-5.925 0-1.305.465-2.385 1.23-3.225-.12-.3-.54-1.53.12-3.18 0 0 1.005-.315 3.3 1.23.96-.27 1.98-.405 3-.405s2.04.135 3 .405c2.295-1.56 3.3-1.23 3.3-1.23.66 1.65.24 2.88.12 3.18.765.84 1.23 1.905 1.23 3.225 0 4.605-2.805 5.625-5.475 5.925.435.375.81 1.095.81 2.22 0 1.605-.015 2.895-.015 3.3 0 .315.225.69.825.57A12.02 12.02 0 0024 12c0-6.63-5.37-12-12-12z" />
      </svg>
      <span className="text-sm font-semibold">{label}</span>
    </>
  );
  const className =
    "relative w-full flex items-center justify-center gap-3 py-3 px-4 rounded-lg bg-surface-container text-on-surface shadow-sm transition-all duration-150";

  // A plain link, not next/link: /api/auth/github is an API redirect, not a page.
  return (
    // eslint-disable-next-line @next/next/no-html-link-for-pages -- full navigation to the API redirect
    <a href="/api/auth/github" className={`${className} hover:bg-surface-container-high`}>
      {content}
    </a>
  );
}

export function Divider({ label }: { label: string }) {
  return (
    <div className="relative flex items-center justify-center my-4">
      <div className="w-full h-px bg-surface-variant" />
      <span className="absolute px-3 bg-surface-container-low font-mono text-[11px] text-on-surface-variant uppercase tracking-wider">
        {label}
      </span>
    </div>
  );
}

interface FieldProps extends InputHTMLAttributes<HTMLInputElement> {
  id: string;
  label: string;
  icon: string;
  hint?: string;
}

export function Field({ id, label, icon, hint, ...input }: FieldProps) {
  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between">
        <label className="text-sm font-medium text-on-surface" htmlFor={id}>
          {label}
        </label>
        {hint && (
          <span id={`${id}-hint`} className="font-mono text-[11px] text-on-surface-variant">
            {hint}
          </span>
        )}
      </div>
      <div className="relative flex items-center">
        <span className="absolute left-3.5 text-on-surface-variant text-lg" aria-hidden="true">
          {icon}
        </span>
        <input
          id={id}
          name={id}
          aria-describedby={hint ? `${id}-hint` : undefined}
          className="w-full h-11 pl-10 pr-4 rounded-lg bg-surface-container-lowest text-on-surface placeholder:text-outline text-sm focus:outline-none focus:ring-2 focus:ring-primary shadow-inner transition-all border border-transparent focus:border-primary/50"
          {...input}
        />
      </div>
    </div>
  );
}

export function FormError({ message }: { message: string | null }) {
  if (!message) return null;
  return (
    <p role="alert" className="text-sm text-error bg-error-container/20 rounded-lg px-3 py-2">
      {message}
    </p>
  );
}

export function Notice({ message }: { message: string | null }) {
  if (!message) return null;
  return (
    <p role="status" className="text-sm text-secondary bg-secondary-container/20 rounded-lg px-3 py-2">
      {message}
    </p>
  );
}

export function AuthHeading({ title, subtitle }: { title: string; subtitle: string }) {
  return (
    <div className="space-y-2">
      <h2 className="text-2xl font-semibold text-on-surface tracking-tight">{title}</h2>
      <p className="text-sm text-on-surface-variant">{subtitle}</p>
    </div>
  );
}

export function SubmitButton({ pending, children }: { pending: boolean; children: string }) {
  return (
    <button
      type="submit"
      disabled={pending}
      className="w-full h-12 mt-2 rounded-lg bg-primary hover:bg-primary-fixed text-on-primary font-medium text-sm transition-all shadow-[0_0_20px_-5px_rgba(192,193,255,0.4)] disabled:opacity-60 disabled:cursor-wait"
    >
      {pending ? "Đang xử lý…" : children}
    </button>
  );
}
