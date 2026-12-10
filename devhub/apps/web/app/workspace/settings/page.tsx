"use client";

import { Card, ComingSoon, PageHeader } from "@/components/workspace/page-header";
import { useOnboardingDraft, type OnboardingDraft } from "@/lib/onboarding-draft";

const FIELDS: { key: keyof OnboardingDraft; label: string; type: string; placeholder: string }[] = [
  { key: "fullName", label: "Họ và tên", type: "text", placeholder: "Nguyễn Văn An" },
  { key: "title", label: "Chức danh nghề nghiệp", type: "text", placeholder: "Backend Developer" },
  { key: "email", label: "Email liên hệ", type: "email", placeholder: "ban@example.com" },
  { key: "location", label: "Địa điểm", type: "text", placeholder: "TP. Hồ Chí Minh" },
  { key: "linkedin", label: "LinkedIn", type: "text", placeholder: "linkedin.com/in/username" },
];

export default function SettingsPage() {
  const [draft, update] = useOnboardingDraft();

  return (
    <div className="w-full max-w-[1240px] mx-auto p-8 space-y-8">
      <PageHeader title="Cài đặt" description="Thông tin hồ sơ được lưu tự động trên trình duyệt này." />

      <Card title="Thông tin hồ sơ">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          {FIELDS.map((f) => (
            <div key={f.key} className="space-y-1.5">
              <label htmlFor={`settings-${f.key}`} className="text-sm font-medium text-on-surface">{f.label}</label>
              <input
                id={`settings-${f.key}`}
                type={f.type}
                value={draft[f.key]}
                placeholder={f.placeholder}
                maxLength={200}
                onChange={(e) => update({ [f.key]: e.target.value })}
                className="w-full h-10 px-3 rounded-lg bg-surface-container-lowest border border-surface-variant focus:border-primary focus:ring-1 focus:ring-primary text-sm text-on-surface"
              />
            </div>
          ))}
        </div>
      </Card>

      <Card title="Kết nối">
        <div className="flex items-center justify-between gap-4">
          <div>
            <div className="text-sm font-medium text-on-surface">GitHub</div>
            <div className="text-xs text-on-surface-variant">Chưa kết nối</div>
          </div>
          <ComingSoon />
        </div>
      </Card>

      <Card title="Tài khoản">
        <div className="flex items-center justify-between gap-4">
          <div>
            <div className="text-sm font-medium text-on-surface">Xóa tài khoản và toàn bộ dữ liệu</div>
            <div className="text-xs text-on-surface-variant">Hành động này không thể hoàn tác.</div>
          </div>
          <ComingSoon />
        </div>
      </Card>
    </div>
  );
}
