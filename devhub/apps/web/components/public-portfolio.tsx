import Link from "next/link";
import type { CSSProperties, ReactNode } from "react";
import type { PublicPortfolio, SectionContent, SectionType } from "@devhub/shared-types";

// Renders a published snapshot. Server component, no client JS. Every link in the
// snapshot was validated as http(s) by the API, and React escapes all text.

const LABELS: Record<SectionType, string> = {
  about: "Giới thiệu",
  skills: "Kỹ năng",
  experience: "Kinh nghiệm",
  education: "Học vấn",
  projects: "Dự án",
  certificates: "Chứng chỉ",
  contact: "Liên hệ",
};

const PALETTE = {
  dark: { bg: "#0b0f17", card: "#131a26", text: "#e6e9ef", muted: "#9aa4b2", border: "#232c3b" },
  light: { bg: "#f7f7f5", card: "#ffffff", text: "#14161a", muted: "#5b6270", border: "#e3e5e8" },
} as const;

function period(start: string, end: string): string {
  if (!start && !end) return "";
  return `${start || "?"} – ${end || "nay"}`;
}

function ExtLink({ href, children }: { href: string; children: ReactNode }) {
  return (
    <a href={href} target="_blank" rel="noopener noreferrer nofollow" className="underline decoration-[var(--accent)] underline-offset-4 hover:text-[var(--accent)] break-all">
      {children}
    </a>
  );
}

function Section({ type, content, bento }: { type: SectionType; content: SectionContent; bento: boolean }) {
  const body = (() => {
    switch (type) {
      case "about": {
        const c = content as SectionContent<"about">;
        return c.bio ? <p className="whitespace-pre-line leading-relaxed">{c.bio}</p> : null;
      }
      case "skills": {
        const c = content as SectionContent<"skills">;
        return (
          <ul className="flex flex-wrap gap-2" aria-label="Kỹ năng">
            {c.items.map((s) => (
              <li key={s} className="px-3 py-1 rounded-full text-sm border border-[var(--border)] bg-[var(--card)]">{s}</li>
            ))}
          </ul>
        );
      }
      case "projects": {
        const c = content as SectionContent<"projects">;
        return (
          <ul className="grid gap-4 @2xl:grid-cols-2">
            {c.items.map((p, i) => (
              <li key={`${p.name}-${i}`} className="p-5 rounded-xl border border-[var(--border)] bg-[var(--card)] space-y-3">
                {p.image && (
                  // eslint-disable-next-line @next/next/no-img-element -- Cloudinary URL already resized; CSP limits hosts
                  <img src={p.image} alt={`Ảnh minh họa dự án ${p.name}`} loading="lazy" className="w-full aspect-video object-cover rounded-lg border border-[var(--border)]" />
                )}
                <h3 className="font-semibold text-lg">{p.name}</h3>
                {p.description && <p className="text-sm leading-relaxed text-[var(--muted)] whitespace-pre-line">{p.description}</p>}
                {p.tech.length > 0 && (
                  <p className="flex flex-wrap gap-1.5">
                    {p.tech.map((t) => (
                      <span key={t} className="text-xs font-mono px-2 py-0.5 rounded bg-[var(--accent-soft)]">{t}</span>
                    ))}
                  </p>
                )}
                <p className="flex gap-4 text-sm">
                  {p.url && <ExtLink href={p.url}>Xem trực tiếp</ExtLink>}
                  {p.repoUrl && <ExtLink href={p.repoUrl}>Mã nguồn</ExtLink>}
                </p>
              </li>
            ))}
          </ul>
        );
      }
      case "experience": {
        const c = content as SectionContent<"experience">;
        return (
          <ol className="space-y-5">
            {c.items.map((e, i) => (
              <li key={`${e.company}-${i}`} className="border-l-2 border-[var(--accent)] pl-4">
                <p className="font-semibold">{e.role ? `${e.role} · ${e.company}` : e.company}</p>
                {period(e.start, e.end) && <p className="text-sm text-[var(--muted)]">{period(e.start, e.end)}</p>}
                {e.description && <p className="mt-2 text-sm leading-relaxed whitespace-pre-line">{e.description}</p>}
              </li>
            ))}
          </ol>
        );
      }
      case "education": {
        const c = content as SectionContent<"education">;
        return (
          <ul className="space-y-3">
            {c.items.map((e, i) => (
              <li key={`${e.school}-${i}`}>
                <p className="font-semibold">{e.school}</p>
                <p className="text-sm text-[var(--muted)]">{[e.degree, period(e.start, e.end)].filter(Boolean).join(" · ")}</p>
              </li>
            ))}
          </ul>
        );
      }
      case "certificates": {
        const c = content as SectionContent<"certificates">;
        return (
          <ul className="space-y-2">
            {c.items.map((e, i) => (
              <li key={`${e.name}-${i}`}>
                {e.url ? <ExtLink href={e.url}>{e.name}</ExtLink> : <span className="font-medium">{e.name}</span>}
                <span className="text-sm text-[var(--muted)]">{[e.issuer, e.year].filter(Boolean).map((x) => ` · ${x}`).join("")}</span>
              </li>
            ))}
          </ul>
        );
      }
      case "contact": {
        const c = content as SectionContent<"contact">;
        const rows: Array<[string, ReactNode]> = [];
        if (c.email) rows.push(["Email", <ExtLink key="e" href={`mailto:${c.email}`}>{c.email}</ExtLink>]);
        if (c.phone) rows.push(["Điện thoại", c.phone]);
        if (c.website) rows.push(["Website", <ExtLink key="w" href={c.website}>{c.website.replace(/^https?:\/\//, "")}</ExtLink>]);
        if (c.github) rows.push(["GitHub", <ExtLink key="g" href={c.github}>{c.github.replace(/^https?:\/\//, "")}</ExtLink>]);
        if (c.linkedin) rows.push(["LinkedIn", <ExtLink key="l" href={c.linkedin}>{c.linkedin.replace(/^https?:\/\//, "")}</ExtLink>]);
        return (
          <dl className="grid grid-cols-[auto_1fr] gap-x-6 gap-y-2 text-sm">
            {rows.map(([k, v]) => (
              <div key={k} className="contents">
                <dt className="text-[var(--muted)]">{k}</dt>
                <dd>{v}</dd>
              </div>
            ))}
          </dl>
        );
      }
    }
  })();
  if (!body) return null;
  return (
    <section aria-labelledby={`sec-${type}`} className={bento ? "p-6 rounded-2xl border border-[var(--border)] bg-[var(--card)] space-y-4" : "space-y-4"}>
      <h2 id={`sec-${type}`} className="text-sm font-mono uppercase tracking-widest text-[var(--accent)]">{LABELS[type]}</h2>
      {body}
    </section>
  );
}

export function PublicPortfolioView({ data }: { data: PublicPortfolio }) {
  const { theme } = data;
  const colors = PALETTE[theme.mode];
  const style = {
    "--bg": colors.bg,
    "--card": colors.card,
    "--text": colors.text,
    "--muted": colors.muted,
    "--border": colors.border,
    "--accent": theme.accent,
    "--accent-soft": `${theme.accent}26`,
  } as CSSProperties;
  const about = data.sections.find((s) => s.type === "about")?.content as SectionContent<"about"> | undefined;
  const rest = data.sections.filter((s) => s.type !== "about" || (about?.bio ?? "") !== "");
  const bento = theme.template === "bento";
  const font = theme.template === "terminal" ? "font-mono" : "font-sans";

  return (
    <div style={style} className={`@container min-h-screen bg-[var(--bg)] text-[var(--text)] ${font}`}>
      <main className={`mx-auto px-5 py-14 @2xl:py-20 ${bento ? "max-w-5xl" : "max-w-3xl"} space-y-12`}>
        <header className="flex flex-col @2xl:flex-row @2xl:items-center gap-6">
          {about?.avatarUrl && (
            // eslint-disable-next-line @next/next/no-img-element -- any https avatar host; CSP limits where it may load from
            <img src={about.avatarUrl} alt="" width={96} height={96} className="w-24 h-24 rounded-full border-2 border-[var(--accent)] object-cover" />
          )}
          <div className="space-y-2">
            {theme.template === "terminal" && <p className="text-[var(--accent)] text-sm">$ whoami</p>}
            <h1 className="text-3xl @2xl:text-5xl font-bold tracking-tight">{about?.fullName || data.title}</h1>
            {about?.headline && <p className="text-lg text-[var(--muted)]">{about.headline}</p>}
            {about?.location && <p className="text-sm text-[var(--muted)]">{about.location}</p>}
          </div>
        </header>

        <div className={bento ? "grid gap-5 @3xl:grid-cols-2 [&>section:has(ul.grid)]:@3xl:col-span-2" : "space-y-12"}>
          {rest.map((s) => (
            <Section key={s.type} type={s.type} content={s.content} bento={bento} />
          ))}
        </div>

        <footer className="pt-8 border-t border-[var(--border)] text-xs text-[var(--muted)] flex justify-between gap-4">
          <span>Cập nhật {new Date(data.publishedAt).toLocaleDateString("vi-VN")}</span>
          <Link href="/" className="hover:text-[var(--accent)]">Tạo bằng DevHub</Link>
        </footer>
      </main>
    </div>
  );
}
