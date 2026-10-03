"use client";

import Link from "next/link";
import { WizardHeader } from "@/components/onboarding/wizard-header";
import { useOnboardingDraft, type Goal } from "@/lib/onboarding-draft";

const OPTIONS: { id: Goal; icon: string; title: string; desc: string; points: string[]; recommended?: boolean }[] = [
  {
    id: "portfolio",
    icon: "🌐",
    title: "Portfolio Trực Tuyến",
    desc: "Trưng bày dự án và kỹ năng trên một trang web cá nhân chuyên nghiệp.",
    points: ["Đường dẫn công khai để chia sẻ", "Giao diện tương tác", "Thống kê lượt xem"],
  },
  {
    id: "cv",
    icon: "📄",
    title: "CV / Resume",
    desc: "Tạo CV một cột chuẩn ATS để nộp cho các công ty công nghệ.",
    points: ["Chuẩn ATS một cột", "Tối ưu từ khóa", "Xuất PDF để in"],
  },
  {
    id: "both",
    icon: "✨",
    title: "Bộ đôi hoàn hảo",
    desc: "Kết hợp cả Portfolio Web và CV từ một nguồn dữ liệu duy nhất.",
    points: ["Nhập dữ liệu một lần", "Dùng cho cả hai định dạng", "Tối đa cơ hội việc làm"],
    recommended: true,
  },
];

export default function OnboardingGoalPage() {
  const [draft, update] = useOnboardingDraft();

  return (
    <div className="bg-background text-on-surface min-h-screen flex flex-col selection:bg-primary selection:text-on-primary">
      <WizardHeader step={1} />

      <main className="flex-1 flex flex-col items-center px-4 py-12">
        <div className="w-full max-w-4xl mx-auto flex flex-col items-center">
          <div className="text-center mb-12 space-y-3">
            <h1 className="text-4xl font-bold text-on-surface tracking-tight">Bạn muốn tạo gì trên DevHub?</h1>
            <p className="text-base text-on-surface-variant">Chọn mục tiêu chính để chúng tôi tối ưu trải nghiệm thiết lập cho bạn.</p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6 w-full mb-12" role="radiogroup" aria-label="Mục tiêu">
            {OPTIONS.map((o) => {
              const selected = draft.goal === o.id;
              return (
                <button
                  key={o.id}
                  type="button"
                  role="radio"
                  aria-checked={selected}
                  onClick={() => update({ goal: o.id })}
                  className={`relative p-6 rounded-2xl cursor-pointer transition-all flex flex-col items-center text-center ${
                    selected ? "bg-surface-container-high ring-2 ring-primary" : "bg-surface-container hover:bg-surface-container-high border border-transparent hover:border-primary/30"
                  }`}
                >
                  {o.recommended && (
                    <span className="absolute -top-3 px-3 py-1 bg-primary text-on-primary font-mono text-[10px] uppercase font-bold tracking-wider rounded-full">Đề xuất</span>
                  )}
                  {selected && (
                    <span className="absolute top-4 right-4 w-6 h-6 rounded-full bg-primary flex items-center justify-center text-on-primary" aria-hidden="true">✓</span>
                  )}
                  <span className={`w-14 h-14 rounded-xl flex items-center justify-center text-2xl mb-4 ${selected ? "bg-primary/20 text-primary" : "bg-surface-container-highest text-on-surface-variant"}`}>
                    {o.icon}
                  </span>
                  <span className="text-xl font-semibold text-on-surface mb-2">{o.title}</span>
                  <span className="text-sm text-on-surface-variant mb-6">{o.desc}</span>
                  <span className="space-y-2 text-left w-full text-sm">
                    {o.points.map((p) => (
                      <span key={p} className={`flex items-center gap-2 ${selected ? "text-on-surface" : "text-on-surface-variant"}`}>
                        <span className="text-secondary text-base">✓</span> {p}
                      </span>
                    ))}
                  </span>
                </button>
              );
            })}
          </div>

          <div className="flex items-center gap-4">
            <Link href="/" className="px-6 py-3 rounded-lg font-medium text-sm text-on-surface-variant hover:text-on-surface hover:bg-surface-container transition-colors">
              Quay lại
            </Link>
            <Link href="/onboarding/github" className="px-8 py-3 rounded-lg bg-primary hover:bg-primary-fixed text-on-primary font-semibold text-sm shadow-[0_0_24px_rgba(99,102,241,0.4)] transition-all">
              Tiếp tục bước 2
            </Link>
          </div>
        </div>
      </main>
    </div>
  );
}
