"use client";

import Link from "next/link";
import { normalizeSlug } from "@devhub/shared-types";
import { TemplatePreview } from "@/components/template-preview";
import { Card, ComingSoon, PageHeader } from "@/components/workspace/page-header";
import { useOnboardingDraft } from "@/lib/onboarding-draft";
import { findTemplate } from "@/lib/templates";

export default function PortfolioPage() {
  const [draft] = useOnboardingDraft();
  const template = findTemplate(draft.templateId);
  const slug = normalizeSlug(draft.fullName) || "ten-cua-ban";

  return (
    <div className="w-full max-w-[1240px] mx-auto p-8 space-y-8">
      <PageHeader
        title="Portfolio Web"
        description="Xem trước trang Portfolio công khai và quản lý đường dẫn chia sẻ."
        actions={
          <button type="button" disabled className="flex items-center gap-2 px-4 py-2 rounded-lg bg-primary text-on-primary text-sm font-medium opacity-60 cursor-not-allowed">
            Xuất bản <ComingSoon />
          </button>
        }
      />

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <Card title="Đường dẫn công khai" className="lg:col-span-2">
          <p className="font-mono text-sm text-on-surface bg-surface-container-lowest rounded-lg px-4 py-3 break-all">
            {`devhub-web-delta.vercel.app/${slug}`}
          </p>
          <p className="text-xs text-on-surface-variant">
            Đường dẫn được tạo từ họ tên của bạn. Bạn sẽ chọn được đường dẫn riêng khi xuất bản.
          </p>
        </Card>
        <Card title="Trạng thái">
          <p className="text-sm text-on-surface">Bản nháp — chưa ai xem được.</p>
          <Link href="/workspace/settings" className="text-sm text-primary hover:underline">Cập nhật thông tin →</Link>
        </Card>
      </div>

      <Card title={`Mẫu đang dùng: ${template.name}`}>
        <div className="relative aspect-[16/9] max-w-2xl rounded-xl bg-surface-container-lowest overflow-hidden">
          <TemplatePreview id={template.id} />
        </div>
        <Link href="/workspace/templates" className="inline-block text-sm text-primary hover:underline">Đổi mẫu giao diện →</Link>
      </Card>
    </div>
  );
}
