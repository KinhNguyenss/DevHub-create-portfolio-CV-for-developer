import { TemplateGallery } from "@/components/template-gallery";
import { PageHeader } from "@/components/workspace/page-header";

export default function WorkspaceTemplatesPage() {
  return (
    <div className="w-full max-w-[1240px] mx-auto p-8 space-y-8">
      <PageHeader
        title="Mẫu giao diện"
        description="Mọi mẫu đều miễn phí. Bấm vào một mẫu để dùng cho Portfolio của bạn."
      />
      <TemplateGallery />
    </div>
  );
}
