"use client";

import Link from "next/link";
import { WizardHeader } from "@/components/onboarding/wizard-header";
import { TemplateGallery } from "@/components/template-gallery";
import { useOnboardingDraft } from "@/lib/onboarding-draft";
import { findTemplate } from "@/lib/templates";
import { useTemplates } from "@/lib/use-templates";

export default function OnboardingTemplatePage() {
  const [draft] = useOnboardingDraft();
  const templates = useTemplates();

  return (
    <div className="bg-surface text-on-surface min-h-screen flex flex-col selection:bg-primary selection:text-on-primary">
      <WizardHeader step={4} />

      <main className="flex-1 flex flex-col items-center w-full px-4 md:px-8 py-8 pb-32">
        <div className="w-full max-w-7xl mx-auto">
          <h1 className="text-4xl md:text-5xl font-bold text-on-surface tracking-tight text-center mb-3">Chọn mẫu Portfolio</h1>
          <p className="text-center text-on-surface-variant mb-10">Mọi mẫu đều miễn phí. Bạn có thể đổi mẫu bất cứ lúc nào.</p>
          <TemplateGallery />
        </div>
      </main>

      <footer className="fixed bottom-0 left-0 right-0 p-4 border-t border-surface-container bg-surface-container-lowest/80 backdrop-blur-md z-50 flex items-center justify-between shadow-[0_-4px_20px_rgba(0,0,0,0.2)]">
        <div className="flex flex-col md:flex-row md:items-center gap-2 md:gap-6">
          <Link href="/onboarding/profile" className="text-sm font-medium text-on-surface-variant hover:text-on-surface">← Quay lại</Link>
          <div className="hidden md:flex items-center gap-2 border-l border-surface-variant pl-6">
            <span className="text-xs text-outline">Giao diện đã chọn:</span>
            <span className="text-sm font-semibold text-primary">{findTemplate(draft.templateId, templates).name}</span>
          </div>
        </div>
        <Link href="/workspace/overview" className="px-8 py-3 rounded-lg bg-primary hover:bg-primary-fixed text-on-primary font-bold text-sm shadow-[0_0_24px_rgba(99,102,241,0.4)] transition-all flex items-center gap-2">
          Hoàn tất &amp; Chuyển đến Workspace <span className="text-lg leading-none">🚀</span>
        </Link>
      </footer>
    </div>
  );
}
