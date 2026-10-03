import Link from "next/link";
import { WizardHeader } from "@/components/onboarding/wizard-header";

const BENEFITS = [
  { icon: "📁", color: "text-primary", title: "Kho mã Repository", desc: "Tự động lấy danh sách dự án nổi bật và các repo bạn ghim." },
  { icon: "⚡", color: "text-secondary", title: "Ngôn ngữ & Tech Stack", desc: "Phân tích ngôn ngữ sử dụng để vẽ biểu đồ kỹ năng." },
  { icon: "⭐", color: "text-tertiary", title: "Stars & Đóng góp", desc: "Hiển thị số sao và mức độ đóng góp của bạn." },
  { icon: "👤", color: "text-primary-fixed", title: "Hồ sơ Developer", desc: "Đồng bộ avatar, bio và các liên kết công khai." },
];

export default function OnboardingGithubPage() {
  return (
    <div className="bg-surface text-on-surface min-h-screen flex flex-col selection:bg-primary selection:text-on-primary relative overflow-hidden">
      <div className="absolute top-0 right-0 w-[500px] h-[500px] bg-primary-container/10 rounded-full blur-[120px] pointer-events-none -z-10" />
      <div className="absolute bottom-0 left-0 w-[600px] h-[600px] bg-secondary/10 rounded-full blur-[150px] pointer-events-none -z-10" />

      <WizardHeader step={2} />

      <main className="flex-1 flex items-center justify-center w-full px-4 md:px-12 py-12">
        <div className="w-full max-w-[1200px] mx-auto grid grid-cols-1 lg:grid-cols-12 gap-12 items-center">
          <div className="lg:col-span-7 space-y-10">
            <div className="space-y-4">
              <h1 className="text-4xl lg:text-5xl font-bold text-on-surface tracking-tight leading-tight">
                Kết nối GitHub của bạn. <br />
                <span className="text-transparent bg-clip-text bg-gradient-to-r from-primary to-secondary">Mọi thứ sẽ tự động hóa.</span>
              </h1>
              <p className="text-lg text-on-surface-variant max-w-xl">
                DevHub dùng GitHub API để đọc các kho lưu trữ công khai và tạo hồ sơ năng lực của bạn trong vài giây.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {BENEFITS.map((b) => (
                <div key={b.title} className="p-4 rounded-xl bg-surface-container-low border border-surface-container">
                  <div className={`text-2xl mb-2 ${b.color}`}>{b.icon}</div>
                  <div className="font-semibold text-on-surface mb-1">{b.title}</div>
                  <div className="text-xs text-on-surface-variant leading-relaxed">{b.desc}</div>
                </div>
              ))}
            </div>
          </div>

          <div className="lg:col-span-5 flex justify-center">
            <div className="w-full max-w-[420px] p-8 rounded-2xl bg-surface-container-low shadow-2xl border border-surface-container text-center space-y-8 relative overflow-hidden">
              <div className="absolute top-0 left-0 w-full h-1 bg-gradient-to-r from-primary via-secondary to-primary-container" />
              <div className="space-y-2">
                <h2 className="text-xl font-semibold text-on-surface">Cấp quyền truy cập</h2>
                <p className="text-sm text-on-surface-variant px-4">
                  DevHub chỉ xin quyền đọc dữ liệu công khai (<code className="font-mono text-xs">read:user</code>). Không đọc mã nguồn riêng tư.
                </p>
              </div>

              <div className="space-y-4 pt-2">
                {/* GitHub OAuth arrives in stage 4. */}
                <button type="button" disabled className="flex items-center justify-center gap-2 w-full py-3.5 rounded-xl bg-on-surface text-background font-semibold text-sm opacity-60 cursor-not-allowed">
                  Kết nối với GitHub (sắp có)
                </button>
                <Link href="/onboarding/profile" className="block w-full py-3 rounded-xl bg-surface-container hover:bg-surface-container-high text-on-surface text-sm font-medium transition-colors">
                  Tiếp tục, kết nối sau →
                </Link>
                <Link href="/onboarding/goal" className="block text-sm text-on-surface-variant hover:text-on-surface">
                  ← Quay lại
                </Link>
              </div>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
