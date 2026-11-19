import type { ReactNode } from "react";
import type { CvContent } from "@devhub/shared-types";

// One-column, ATS-friendly CV (plain headings, no tables or icons, links written
// out so they survive printing). Same markup is shown on screen and printed to A4.

function period(start: string, end: string): string {
  if (!start && !end) return "";
  return `${start || "?"} – ${end || "Hiện tại"}`;
}

const bare = (url: string) => url.replace(/^https?:\/\//, "").replace(/\/$/, "");

function Block({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="space-y-2">
      <h2 className="text-[11pt] font-bold uppercase tracking-wide border-b border-zinc-400 pb-0.5">{title}</h2>
      {children}
    </section>
  );
}

export function CvSheet({ content: c }: { content: CvContent }) {
  const p = c.personal;
  const contact = [p.email, p.phone, p.location, p.website && bare(p.website), p.github && bare(p.github), p.linkedin && bare(p.linkedin)].filter(Boolean);
  return (
    <article className="cv-sheet bg-white text-zinc-900 font-sans text-[10pt] leading-snug p-[14mm] space-y-4 shadow-xl rounded-sm" style={{ width: "210mm", minHeight: "297mm" }}>
      <header className="space-y-1">
        <h1 className="text-[20pt] font-bold leading-tight">{p.fullName || "Họ và tên"}</h1>
        {p.headline && <p className="text-[12pt]">{p.headline}</p>}
        {contact.length > 0 && <p className="text-[9.5pt] text-zinc-700">{contact.join(" | ")}</p>}
      </header>

      {c.objective && (
        <Block title="Mục tiêu nghề nghiệp">
          <p className="whitespace-pre-line">{c.objective}</p>
        </Block>
      )}

      {c.skills.length > 0 && (
        <Block title="Kỹ năng">
          <p>{c.skills.join(", ")}</p>
        </Block>
      )}

      {c.experience.length > 0 && (
        <Block title="Kinh nghiệm làm việc">
          <ul className="space-y-2.5">
            {c.experience.map((e, i) => (
              <li key={i}>
                <p className="flex justify-between gap-4">
                  <span className="font-semibold">{[e.role, e.company].filter(Boolean).join(" – ")}</span>
                  <span className="shrink-0 text-zinc-700">{period(e.start, e.end)}</span>
                </p>
                {e.description && <p className="whitespace-pre-line">{e.description}</p>}
              </li>
            ))}
          </ul>
        </Block>
      )}

      {c.projects.length > 0 && (
        <Block title="Dự án">
          <ul className="space-y-2.5">
            {c.projects.map((pr, i) => (
              <li key={i}>
                <p className="font-semibold">
                  {pr.name}
                  {pr.tech.length > 0 && <span className="font-normal text-zinc-700"> ({pr.tech.join(", ")})</span>}
                </p>
                {pr.description && <p className="whitespace-pre-line">{pr.description}</p>}
                {(pr.url || pr.repoUrl) && <p className="text-[9pt] text-zinc-700">{[pr.url && bare(pr.url), pr.repoUrl && bare(pr.repoUrl)].filter(Boolean).join(" | ")}</p>}
              </li>
            ))}
          </ul>
        </Block>
      )}

      {c.education.length > 0 && (
        <Block title="Học vấn">
          <ul className="space-y-1.5">
            {c.education.map((e, i) => (
              <li key={i} className="flex justify-between gap-4">
                <span>
                  <span className="font-semibold">{e.school}</span>
                  {e.degree && ` – ${e.degree}`}
                </span>
                <span className="shrink-0 text-zinc-700">{period(e.start, e.end)}</span>
              </li>
            ))}
          </ul>
        </Block>
      )}

      {c.certificates.length > 0 && (
        <Block title="Chứng chỉ">
          <ul className="space-y-1">
            {c.certificates.map((x, i) => (
              <li key={i}>
                <span className="font-semibold">{x.name}</span>
                {[x.issuer, x.year].filter(Boolean).map((v) => ` – ${v}`).join("")}
              </li>
            ))}
          </ul>
        </Block>
      )}

      {c.awards.length > 0 && (
        <Block title="Giải thưởng">
          <ul className="space-y-1">
            {c.awards.map((a, i) => (
              <li key={i}>
                <span className="font-semibold">{a.name}</span>
                {[a.issuer, a.year].filter(Boolean).map((v) => ` – ${v}`).join("")}
              </li>
            ))}
          </ul>
        </Block>
      )}
    </article>
  );
}
