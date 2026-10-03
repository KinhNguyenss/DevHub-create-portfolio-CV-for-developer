"use client";

import Link from "next/link";
import { WizardHeader } from "@/components/onboarding/wizard-header";
import { BIO_MAX_LENGTH, initialsOf, useOnboardingDraft, type OnboardingDraft } from "@/lib/onboarding-draft";

type TextKey = Exclude<keyof OnboardingDraft, "goal" | "templateId" | "bio">;

const IDENTITY: { key: TextKey; label: string; placeholder: string }[] = [
  { key: "fullName", label: "Họ và tên", placeholder: "Nguyễn Văn An" },
  { key: "title", label: "Chức danh nghề nghiệp", placeholder: "Backend Developer" },
];

const CONTACT: { key: TextKey; label: string; icon: string; type: string; placeholder: string }[] = [
  { key: "email", label: "Email công việc", icon: "✉", type: "email", placeholder: "ban@example.com" },
  { key: "linkedin", label: "LinkedIn", icon: "🔗", type: "text", placeholder: "linkedin.com/in/username" },
  { key: "location", label: "Địa điểm", icon: "📍", type: "text", placeholder: "Thành phố, Quốc gia" },
];

const inputClass =
  "w-full h-10 px-3 rounded-lg bg-surface-container-lowest border border-surface-variant focus:border-primary focus:ring-1 focus:ring-primary text-sm text-on-surface";

export default function OnboardingProfilePage() {
  const [draft, update] = useOnboardingDraft();
  const contactLine = [draft.email, draft.location].filter(Boolean).join(" • ");

  return (
    <div className="bg-surface text-on-surface min-h-screen flex flex-col selection:bg-primary selection:text-on-primary">
      <WizardHeader step={3} />

      <main className="flex-1 flex flex-col items-center w-full px-4 md:px-8 py-8">
        <div className="w-full max-w-[1400px]">
          <h1 className="text-3xl font-bold text-on-surface tracking-tight mb-8">Hoàn thiện hồ sơ của bạn</h1>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
            <div className="lg:col-span-7 space-y-6">
              <section className="p-6 rounded-xl bg-surface-container-low shadow-sm border border-surface-container space-y-6">
                <h2 className="text-lg font-semibold text-on-surface border-b border-surface-container pb-4">Định danh cá nhân</h2>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  {IDENTITY.map((f) => (
                    <div key={f.key} className="space-y-1.5">
                      <label htmlFor={f.key} className="text-sm font-medium text-on-surface">{f.label}</label>
                      <input id={f.key} type="text" maxLength={100} className={inputClass} placeholder={f.placeholder} value={draft[f.key]} onChange={(e) => update({ [f.key]: e.target.value })} />
                    </div>
                  ))}
                </div>

                <div className="space-y-1.5">
                  <div className="flex items-center justify-between">
                    <label htmlFor="bio" className="text-sm font-medium text-on-surface">Giới thiệu bản thân (Bio)</label>
                    <span className={`font-mono text-xs ${draft.bio.length >= BIO_MAX_LENGTH ? "text-error" : "text-outline"}`}>
                      {draft.bio.length}/{BIO_MAX_LENGTH}
                    </span>
                  </div>
                  <textarea
                    id="bio"
                    rows={4}
                    maxLength={BIO_MAX_LENGTH}
                    value={draft.bio}
                    onChange={(e) => update({ bio: e.target.value })}
                    placeholder="Vài câu về kinh nghiệm, thế mạnh và mục tiêu nghề nghiệp của bạn."
                    className="w-full p-3 rounded-lg bg-surface-container-lowest border border-surface-variant focus:border-primary focus:ring-1 focus:ring-primary text-sm text-on-surface resize-none"
                  />
                  <p className="text-xs text-outline">Tính năng AI gợi ý viết lại sẽ có ở bản tiếp theo.</p>
                </div>
              </section>

              <section className="p-6 rounded-xl bg-surface-container-low shadow-sm border border-surface-container space-y-6">
                <h2 className="text-lg font-semibold text-on-surface border-b border-surface-container pb-4">Liên hệ &amp; Mạng xã hội</h2>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  {CONTACT.map((f) => (
                    <div key={f.key} className="space-y-1.5">
                      <label htmlFor={f.key} className="text-sm font-medium text-on-surface">{f.label}</label>
                      <div className="relative">
                        <span className="absolute left-3 top-1/2 -translate-y-1/2 text-on-surface-variant text-sm" aria-hidden="true">{f.icon}</span>
                        <input id={f.key} type={f.type} maxLength={200} className={`${inputClass} pl-8`} placeholder={f.placeholder} value={draft[f.key]} onChange={(e) => update({ [f.key]: e.target.value })} />
                      </div>
                    </div>
                  ))}
                </div>
              </section>

              <div className="flex justify-between pt-4">
                <Link href="/onboarding/github" className="px-6 py-3 rounded-lg font-medium text-sm text-on-surface-variant hover:text-on-surface hover:bg-surface-container transition-colors">
                  ← Quay lại
                </Link>
                <Link href="/onboarding/template" className="flex items-center gap-2 px-8 py-3 rounded-lg bg-primary hover:bg-primary-fixed text-on-primary font-semibold text-sm shadow-[0_0_24px_rgba(99,102,241,0.4)] transition-all">
                  Lưu &amp; Tiếp tục <span>→</span>
                </Link>
              </div>
            </div>

            {/* Live Preview */}
            <div className="lg:col-span-5 hidden lg:block">
              <div className="sticky top-24 rounded-2xl bg-surface-container-lowest border border-surface-container shadow-2xl overflow-hidden flex flex-col h-[600px]">
                <div className="h-10 bg-surface-container-low border-b border-surface-container flex items-center px-4 gap-2">
                  <span className="w-3 h-3 rounded-full bg-error" />
                  <span className="w-3 h-3 rounded-full bg-secondary" />
                  <span className="w-3 h-3 rounded-full bg-primary" />
                  <div className="ml-4 font-mono text-[10px] text-on-surface-variant uppercase tracking-wider flex-1 text-center">Xem trước trực tiếp</div>
                </div>

                <div className="flex-1 p-8 bg-surface overflow-y-auto" aria-live="polite">
                  <div className="text-center space-y-4 mb-8">
                    <div className="w-24 h-24 mx-auto rounded-full bg-primary/20 flex items-center justify-center text-3xl font-bold text-primary mb-2">
                      {initialsOf(draft.fullName)}
                    </div>
                    <h2 className="text-3xl font-bold text-on-surface tracking-tight break-words">{draft.fullName || "Họ và tên"}</h2>
                    <p className="text-primary font-medium">{draft.title || "Chức danh nghề nghiệp"}</p>
                    {contactLine && <p className="text-sm text-on-surface-variant font-mono break-all">{contactLine}</p>}
                    {draft.linkedin && <p className="text-xs text-on-surface-variant font-mono break-all">{draft.linkedin}</p>}
                  </div>

                  <div>
                    <h3 className="text-sm uppercase tracking-widest text-outline border-b border-surface-container pb-2 mb-3 font-semibold">Tóm tắt</h3>
                    <p className="text-sm text-on-surface-variant leading-relaxed whitespace-pre-line break-words">
                      {draft.bio || "Phần giới thiệu của bạn sẽ hiển thị ở đây."}
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
