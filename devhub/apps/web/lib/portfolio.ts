import type {
  AiDraft,
  AiKind,
  AiQuota,
  CreatePortfolioRequest,
  PortfolioDto,
  PortfolioSectionDto,
  PortfolioSummaryDto,
  ImportSection,
  ResumeImportDraft,
  SectionContent,
  SectionType,
  SlugCheck,
  ThemeConfig,
  ViewStatsDto,
  ViewStatsRange,
} from "@devhub/shared-types";
import { authRequest } from "./session";

export const SECTION_LABELS: Record<SectionType, string> = {
  about: "Giới thiệu",
  skills: "Kỹ năng",
  experience: "Kinh nghiệm",
  education: "Học vấn",
  projects: "Dự án",
  certificates: "Chứng chỉ",
  contact: "Liên hệ",
};

export const STATUS_LABELS: Record<PortfolioSummaryDto["status"], string> = {
  draft: "Bản nháp",
  published: "Đã xuất bản",
  hidden: "Bị ẩn bởi quản trị viên",
};

export const portfolioApi = {
  list: () => authRequest<PortfolioSummaryDto[]>("/portfolios"),
  get: (id: string) => authRequest<PortfolioDto>(`/portfolios/${id}`),
  create: (body: CreatePortfolioRequest) => authRequest<PortfolioDto>("/portfolios", { method: "POST", body }),
  update: (id: string, body: { updatedAt: string; title?: string; slug?: string; theme?: Partial<ThemeConfig> }) =>
    authRequest<PortfolioDto>(`/portfolios/${id}`, { method: "PATCH", body }),
  remove: (id: string) => authRequest<void>(`/portfolios/${id}`, { method: "DELETE" }),
  duplicate: (id: string) => authRequest<PortfolioDto>(`/portfolios/${id}/duplicate`, { method: "POST" }),
  views: (id: string, days: ViewStatsRange) => authRequest<ViewStatsDto>(`/portfolios/${id}/views?days=${days}`),
  saveSection: <T extends SectionType>(id: string, type: T, updatedAt: string, content: SectionContent<T>) =>
    authRequest<PortfolioSectionDto<T>>(`/portfolios/${id}/sections/${type}`, { method: "PUT", body: { updatedAt, content } }),
  reorder: (id: string, order: SectionType[]) => authRequest<PortfolioDto>(`/portfolios/${id}/order`, { method: "PUT", body: { order } }),
  publish: (id: string) => authRequest<PortfolioDto>(`/portfolios/${id}/publish`, { method: "POST" }),
  setPublic: (id: string, isPublic: boolean) => authRequest<PortfolioDto>(`/portfolios/${id}/visibility`, { method: "PATCH", body: { isPublic } }),
  importPreview: (text: string) => authRequest<ResumeImportDraft>("/portfolios/import/preview", { method: "POST", body: { text } }),
  importApply: (id: string, text: string, sections: ImportSection[]) =>
    authRequest<PortfolioDto>(`/portfolios/${id}/import`, { method: "POST", body: { text, sections } }),
  checkSlug: (slug: string, exclude?: string) =>
    authRequest<SlugCheck>(`/portfolios/slug-check?slug=${encodeURIComponent(slug)}${exclude ? `&exclude=${exclude}` : ""}`),
};

export const aiApi = {
  generate: <K extends AiKind>(kind: K, language: "vi" | "en" = "vi", fresh = false) =>
    authRequest<AiDraft<K>>("/ai/generate", { method: "POST", body: { kind, language, fresh } }),
  quota: () => authRequest<AiQuota>("/ai/quota"),
};

export function publicUrl(slug: string): string {
  return typeof window === "undefined" ? `/${slug}` : `${window.location.origin}/${slug}`;
}
