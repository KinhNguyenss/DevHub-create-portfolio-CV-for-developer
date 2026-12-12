"use client";

import { useState } from "react";
import { PORTFOLIO_LIMITS as L, type SectionContent, type SectionType } from "@devhub/shared-types";
import { AiPanel, aiOriginal } from "./ai-draft";
import { Button, TagsInput, TextArea, TextInput } from "./fields";
import { ImageUpload } from "./image-upload";

type Props<T extends SectionType> = { portfolioId: string; value: SectionContent<T>; onChange: (v: SectionContent<T>) => void };

// ---------- generic list of items ----------

/** A collapsible item. A new, untitled item starts open and stays open while its title is typed. */
function ItemCard({ startOpen, children }: { startOpen: boolean; children: React.ReactNode }) {
  const [open, setOpen] = useState(startOpen);
  return (
    <details open={open} onToggle={(e) => setOpen(e.currentTarget.open)} className="group rounded-lg border border-surface-container-high bg-surface-container-lowest">
      {children}
    </details>
  );
}

export function ItemList<I>({
  items,
  onChange,
  empty,
  addLabel,
  max = L.maxItems,
  render,
  title,
}: {
  items: I[];
  onChange: (items: I[]) => void;
  empty: I;
  addLabel: string;
  max?: number;
  render: (item: I, set: (patch: Partial<I>) => void, index: number) => React.ReactNode;
  title: (item: I) => string;
}) {
  const move = (i: number, d: -1 | 1) => {
    const next = [...items];
    [next[i], next[i + d]] = [next[i + d]!, next[i]!];
    onChange(next);
  };
  return (
    <div className="space-y-3">
      {items.map((item, i) => (
        <ItemCard key={i} startOpen={!title(item)}>
          <summary className="flex items-center justify-between gap-2 px-4 py-2.5 cursor-pointer text-sm">
            <span className="font-medium truncate">{title(item) || "(chưa đặt tên)"}</span>
            <span className="flex items-center gap-1" onClick={(e) => e.preventDefault()}>
              <Button variant="ghost" disabled={i === 0} onClick={() => move(i, -1)} title="Lên">↑</Button>
              <Button variant="ghost" disabled={i === items.length - 1} onClick={() => move(i, 1)} title="Xuống">↓</Button>
              <Button variant="danger" onClick={() => onChange(items.filter((_, j) => j !== i))} title="Xóa">Xóa</Button>
            </span>
          </summary>
          <div className="grid gap-3 sm:grid-cols-2 p-4 pt-1">{render(item, (patch) => onChange(items.map((it, j) => (j === i ? { ...it, ...patch } : it))), i)}</div>
        </ItemCard>
      ))}
      <Button onClick={() => onChange([...items, empty])} disabled={items.length >= max}>
        + {addLabel}
      </Button>
    </div>
  );
}

// ---------- sections ----------

function AboutEditor({ portfolioId, value, onChange }: Props<"about">) {
  const set = (patch: Partial<SectionContent<"about">>) => onChange({ ...value, ...patch });
  const original = aiOriginal.get(portfolioId, "summary");
  return (
    <div className="space-y-4">
      <div className="grid gap-3 sm:grid-cols-2">
        <TextInput label="Họ tên *" value={value.fullName} onChange={(fullName) => set({ fullName })} maxLength={L.name} />
        <TextInput label="Chức danh" value={value.headline} onChange={(headline) => set({ headline })} maxLength={L.headline} placeholder="VD: Backend Developer" />
        <TextInput label="Nơi sống" value={value.location} onChange={(location) => set({ location })} maxLength={L.shortText} />
        <ImageUpload label="Ảnh đại diện" kind="avatar" value={value.avatarUrl} onChange={(avatarUrl) => set({ avatarUrl })} />
      </div>
      <TextArea label="Giới thiệu bản thân" value={value.bio} onChange={(bio) => set({ bio })} rows={6} maxLength={L.bio} />
      {original && original !== value.bio && (
        <Button variant="ghost" onClick={() => set({ bio: original })}>
          ↺ Quay về bản AI gốc
        </Button>
      )}
      <AiPanel kind="summary" title="Viết đoạn giới thiệu từ dữ liệu GitHub">
        {(draft, close) => <SummaryDraft text={draft.output.summary} onApply={(text, raw) => (aiOriginal.set(portfolioId, "summary", raw), set({ bio: text }), close())} onDiscard={close} />}
      </AiPanel>
    </div>
  );
}

function SummaryDraft({ text, onApply, onDiscard }: { text: string; onApply: (edited: string, original: string) => void; onDiscard: () => void }) {
  const [edited, setEdited] = useState(text);
  return (
    <div className="space-y-2">
      <TextArea label="Bản nháp (sửa trực tiếp nếu muốn)" value={edited} onChange={setEdited} rows={5} maxLength={L.bio} />
      <div className="flex gap-2">
        <Button variant="primary" onClick={() => onApply(edited, text)}>Dùng bản này</Button>
        <Button variant="ghost" onClick={onDiscard}>Bỏ qua</Button>
      </div>
    </div>
  );
}

export function SkillsEditor({ value, onChange }: Props<"skills">) {
  return (
    <div className="space-y-4">
      <TagsInput label="Kỹ năng" value={value.items} onChange={(items) => onChange({ items })} max={L.maxSkills} placeholder="VD: TypeScript" />
      <AiPanel kind="skills" title="Gợi ý kỹ năng có căn cứ từ repo">
        {(draft, close) => {
          const fresh = draft.output.skills.filter((s) => !value.items.some((v) => v.toLowerCase() === s.toLowerCase()));
          return (
            <div className="space-y-2">
              <p className="flex flex-wrap gap-1.5">
                {draft.output.skills.map((s) => (
                  <span key={s} className={`rounded-full px-2.5 py-0.5 text-xs ${fresh.includes(s) ? "bg-primary/20 text-primary" : "bg-surface-container-high text-on-surface-variant"}`}>{s}</span>
                ))}
              </p>
              <div className="flex gap-2">
                <Button variant="primary" disabled={fresh.length === 0} onClick={() => (onChange({ items: [...value.items, ...fresh].slice(0, L.maxSkills) }), close())}>
                  Thêm {fresh.length} kỹ năng mới
                </Button>
                <Button onClick={() => (onChange({ items: draft.output.skills.slice(0, L.maxSkills) }), close())}>Thay toàn bộ</Button>
                <Button variant="ghost" onClick={close}>Bỏ qua</Button>
              </div>
            </div>
          );
        }}
      </AiPanel>
    </div>
  );
}

type Project = SectionContent<"projects">["items"][number];

/** AI drafts are keyed by repo name; match them to projects by name or repo URL. */
function matchProject(p: Project, repo: string): boolean {
  const r = repo.toLowerCase();
  return p.name.toLowerCase() === r || p.repoUrl.toLowerCase().replace(/\/+$/, "").endsWith(`/${r}`);
}

export function ProjectsEditor({ portfolioId, value, onChange }: Props<"projects">) {
  const applyDescriptions = (drafts: Array<{ repo: string; description: string }>) => {
    onChange({
      items: value.items.map((p) => {
        const d = drafts.find((x) => matchProject(p, x.repo));
        if (!d) return p;
        aiOriginal.set(portfolioId, `project:${p.name}`, d.description);
        return { ...p, description: d.description, aiAssisted: true };
      }),
    });
  };
  return (
    <div className="space-y-4">
      <ItemList<Project>
        items={value.items}
        onChange={(items) => onChange({ items })}
        empty={{ name: "", description: "", url: "", repoUrl: "", image: "", tech: [], aiAssisted: false }}
        addLabel="Thêm dự án"
        title={(p) => p.name}
        render={(p, set) => {
          const original = aiOriginal.get(portfolioId, `project:${p.name}`);
          return (
            <>
              <TextInput label="Tên dự án *" value={p.name} onChange={(name) => set({ name })} maxLength={L.shortText} />
              <TagsInput label="Công nghệ" value={p.tech} onChange={(tech) => set({ tech })} max={L.maxTech} />
              <TextInput label="Link chạy thử" type="url" value={p.url} onChange={(url) => set({ url })} maxLength={L.url} />
              <TextInput label="Link mã nguồn" type="url" value={p.repoUrl} onChange={(repoUrl) => set({ repoUrl })} maxLength={L.url} />
              <div className="sm:col-span-2">
                <ImageUpload label="Ảnh minh họa" kind="project" value={p.image} onChange={(image) => set({ image })} />
              </div>
              <div className="sm:col-span-2 space-y-2">
                <TextArea label={p.aiAssisted ? "Mô tả (có hỗ trợ AI)" : "Mô tả"} value={p.description} onChange={(description) => set({ description })} maxLength={L.description} />
                {original && original !== p.description && (
                  <Button variant="ghost" onClick={() => set({ description: original })}>↺ Quay về bản AI gốc</Button>
                )}
              </div>
            </>
          );
        }}
      />
      <AiPanel kind="projects" title="Viết mô tả dự án từ README">
        {(draft, close) => (
          <div className="space-y-3">
            {draft.output.projects.map((d) => {
              const target = value.items.find((p) => matchProject(p, d.repo));
              return (
                <div key={d.repo} className="rounded-lg bg-surface-container-lowest p-3 space-y-2">
                  <p className="text-sm font-medium">{d.repo}</p>
                  <p className="text-sm text-on-surface-variant whitespace-pre-line">{d.description}</p>
                  {target ? (
                    <Button onClick={() => applyDescriptions([d])}>Dùng cho “{target.name}”</Button>
                  ) : (
                    <Button
                      onClick={() => {
                        aiOriginal.set(portfolioId, `project:${d.repo}`, d.description);
                        onChange({ items: [...value.items, { name: d.repo, description: d.description, url: "", repoUrl: "", image: "", tech: [], aiAssisted: true }].slice(0, L.maxItems) });
                      }}
                    >
                      Thêm thành dự án mới
                    </Button>
                  )}
                </div>
              );
            })}
            <div className="flex gap-2">
              <Button variant="primary" onClick={() => (applyDescriptions(draft.output.projects), close())}>Dùng tất cả cho dự án khớp tên</Button>
              <Button variant="ghost" onClick={close}>Bỏ qua</Button>
            </div>
          </div>
        )}
      </AiPanel>
    </div>
  );
}

type Experience = SectionContent<"experience">["items"][number];
export function ExperienceEditor({ value, onChange }: Props<"experience">) {
  return (
    <ItemList<Experience>
      items={value.items}
      onChange={(items) => onChange({ items })}
      empty={{ company: "", role: "", start: "", end: "", description: "" }}
      addLabel="Thêm kinh nghiệm"
      title={(e) => [e.role, e.company].filter(Boolean).join(" · ")}
      render={(e, set) => (
        <>
          <TextInput label="Công ty *" value={e.company} onChange={(company) => set({ company })} maxLength={L.shortText} />
          <TextInput label="Vị trí" value={e.role} onChange={(role) => set({ role })} maxLength={L.shortText} />
          <TextInput label="Bắt đầu" type="month" value={e.start} onChange={(start) => set({ start })} />
          <TextInput label="Kết thúc (trống = hiện tại)" type="month" value={e.end} onChange={(end) => set({ end })} />
          <div className="sm:col-span-2">
            <TextArea label="Mô tả công việc" value={e.description} onChange={(description) => set({ description })} maxLength={L.description} />
          </div>
        </>
      )}
    />
  );
}

type Education = SectionContent<"education">["items"][number];
export function EducationEditor({ value, onChange }: Props<"education">) {
  return (
    <ItemList<Education>
      items={value.items}
      onChange={(items) => onChange({ items })}
      empty={{ school: "", degree: "", start: "", end: "" }}
      addLabel="Thêm trường"
      title={(e) => e.school}
      render={(e, set) => (
        <>
          <TextInput label="Trường *" value={e.school} onChange={(school) => set({ school })} maxLength={L.shortText} />
          <TextInput label="Chuyên ngành / bằng cấp" value={e.degree} onChange={(degree) => set({ degree })} maxLength={L.shortText} />
          <TextInput label="Bắt đầu" type="month" value={e.start} onChange={(start) => set({ start })} />
          <TextInput label="Kết thúc" type="month" value={e.end} onChange={(end) => set({ end })} />
        </>
      )}
    />
  );
}

type Certificate = SectionContent<"certificates">["items"][number];
export function CertificatesEditor({ value, onChange }: Props<"certificates">) {
  return (
    <ItemList<Certificate>
      items={value.items}
      onChange={(items) => onChange({ items })}
      empty={{ name: "", issuer: "", year: "", url: "" }}
      addLabel="Thêm chứng chỉ"
      title={(c) => c.name}
      render={(c, set) => (
        <>
          <TextInput label="Tên chứng chỉ *" value={c.name} onChange={(name) => set({ name })} maxLength={L.shortText} />
          <TextInput label="Đơn vị cấp" value={c.issuer} onChange={(issuer) => set({ issuer })} maxLength={L.shortText} />
          <TextInput label="Năm" type="month" value={c.year} onChange={(year) => set({ year })} placeholder="YYYY" />
          <TextInput label="Link xác minh" type="url" value={c.url} onChange={(url) => set({ url })} maxLength={L.url} />
        </>
      )}
    />
  );
}

function ContactEditor({ value, onChange }: Props<"contact">) {
  const set = (patch: Partial<SectionContent<"contact">>) => onChange({ ...value, ...patch });
  return (
    <div className="grid gap-3 sm:grid-cols-2">
      <TextInput label="Email công khai" type="email" value={value.email} onChange={(email) => set({ email })} hint="Sẽ hiển thị trên trang công khai" />
      <TextInput label="Điện thoại" type="tel" value={value.phone} onChange={(phone) => set({ phone })} maxLength={30} />
      <TextInput label="Website" type="url" value={value.website} onChange={(website) => set({ website })} />
      <TextInput label="GitHub" type="url" value={value.github} onChange={(github) => set({ github })} />
      <TextInput label="LinkedIn" type="url" value={value.linkedin} onChange={(linkedin) => set({ linkedin })} />
    </div>
  );
}

export function SectionEditor<T extends SectionType>({ type, ...props }: Props<T> & { type: T }) {
  const p = props as unknown as Props<never>;
  switch (type) {
    case "about": return <AboutEditor {...(p as unknown as Props<"about">)} />;
    case "skills": return <SkillsEditor {...(p as unknown as Props<"skills">)} />;
    case "projects": return <ProjectsEditor {...(p as unknown as Props<"projects">)} />;
    case "experience": return <ExperienceEditor {...(p as unknown as Props<"experience">)} />;
    case "education": return <EducationEditor {...(p as unknown as Props<"education">)} />;
    case "certificates": return <CertificatesEditor {...(p as unknown as Props<"certificates">)} />;
    case "contact": return <ContactEditor {...(p as unknown as Props<"contact">)} />;
    default: return null;
  }
}
