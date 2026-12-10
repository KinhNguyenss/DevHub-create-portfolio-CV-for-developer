// Single source of truth for the portfolio templates shown on the landing page,
// in onboarding step 4 and in /workspace/templates. Every template is free:
// the Premium tier was dropped on 2026-12-05 (see implementation_plan_v2 §4).

export const TEMPLATE_CATEGORIES = [
  "Tối giản",
  "Chuyên nghiệp",
  "Hiện đại",
  "Sáng tạo",
  "Developer",
] as const;

export type TemplateCategory = (typeof TEMPLATE_CATEGORIES)[number];

export type TemplateId = "terminal" | "dev-dark" | "swiss" | "bento";

export interface PortfolioTemplate {
  id: TemplateId;
  name: string;
  tagline: string;
  categories: readonly TemplateCategory[];
}

export const TEMPLATES: readonly PortfolioTemplate[] = [
  {
    id: "dev-dark",
    name: "Developer Dark",
    tagline: "Bố cục rõ ràng, tối ưu cho cả Portfolio và CV.",
    categories: ["Chuyên nghiệp", "Hiện đại", "Developer"],
  },
  {
    id: "terminal",
    name: "Classic Terminal",
    tagline: "Dành cho người yêu dòng lệnh.",
    categories: ["Developer", "Sáng tạo"],
  },
  {
    id: "swiss",
    name: "Swiss Clean",
    tagline: "Tối giản, chữ đen trên nền trắng, dễ đọc khi in.",
    categories: ["Tối giản", "Chuyên nghiệp"],
  },
  {
    id: "bento",
    name: "Bento Grid",
    tagline: "Các khối thông tin dạng lưới, nổi bật dự án.",
    categories: ["Hiện đại", "Sáng tạo"],
  },
];

export const DEFAULT_TEMPLATE_ID: TemplateId = "dev-dark";

export function findTemplate(id: string): PortfolioTemplate {
  return TEMPLATES.find((t) => t.id === id) ?? TEMPLATES[0];
}
