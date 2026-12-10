import { z } from 'zod';
import { slugSchema } from './slug.js';

export const SECTION_TYPES = ['about', 'skills', 'experience', 'education', 'projects', 'certificates', 'contact'] as const;
export type SectionType = (typeof SECTION_TYPES)[number];

export const PORTFOLIO_TEMPLATES = ['dev-dark', 'terminal', 'swiss', 'bento'] as const;
export type PortfolioTemplateKey = (typeof PORTFOLIO_TEMPLATES)[number];

export const PORTFOLIO_LIMITS = {
  title: 150,
  name: 100,
  headline: 150,
  bio: 2000,
  shortText: 150,
  description: 1000,
  url: 300,
  maxSkills: 40,
  maxItems: 20,
  maxTech: 15,
} as const;

const L = PORTFOLIO_LIMITS;
const text = (max: number) => z.string().trim().max(max, `Tối đa ${max} ký tự`);
const optText = (max: number) => text(max).optional().default('');
/** http(s) only: blocks javascript:, data: and other schemes that would run in the visitor's browser. */
const url = z
  .string()
  .trim()
  .max(L.url)
  .refine((v) => v === '' || /^https?:\/\/[^\s<>"']+$/i.test(v), 'Liên kết phải bắt đầu bằng http:// hoặc https://')
  .optional()
  .default('');
const monthOrYear = z
  .string()
  .trim()
  .refine((v) => v === '' || /^\d{4}(-(0[1-9]|1[0-2]))?$/.test(v), 'Thời gian dạng YYYY hoặc YYYY-MM')
  .optional()
  .default('');
const list = <T extends z.ZodType>(item: T, max: number = L.maxItems) => z.array(item).max(max, `Tối đa ${max} mục`).default([]);

export const aboutContentSchema = z.object({
  fullName: optText(L.name),
  headline: optText(L.headline),
  bio: optText(L.bio),
  location: optText(L.shortText),
  avatarUrl: url,
});
export const skillsContentSchema = z.object({ items: list(text(50).min(1), L.maxSkills) });
export const experienceContentSchema = z.object({
  items: list(z.object({ company: text(L.shortText).min(1, 'Nhập tên công ty'), role: optText(L.shortText), start: monthOrYear, end: monthOrYear, description: optText(L.description) })),
});
export const educationContentSchema = z.object({
  items: list(z.object({ school: text(L.shortText).min(1, 'Nhập tên trường'), degree: optText(L.shortText), start: monthOrYear, end: monthOrYear })),
});
export const projectsContentSchema = z.object({
  items: list(
    z.object({
      name: text(L.shortText).min(1, 'Nhập tên dự án'),
      description: optText(L.description),
      url,
      repoUrl: url,
      /** Screenshot or cover image (Cloudinary). */
      image: url,
      tech: list(text(50).min(1), L.maxTech),
      /** Set when the description came from an AI draft the user accepted (US-007). */
      aiAssisted: z.boolean().optional().default(false),
    }),
  ),
});
export const certificatesContentSchema = z.object({
  items: list(z.object({ name: text(L.shortText).min(1, 'Nhập tên chứng chỉ'), issuer: optText(L.shortText), year: monthOrYear, url })),
});
export const contactContentSchema = z.object({
  email: z.union([z.literal(''), z.email('Email không hợp lệ').max(150)]).optional().default(''),
  phone: optText(30),
  website: url,
  github: url,
  linkedin: url,
});

export const SECTION_SCHEMAS = {
  about: aboutContentSchema,
  skills: skillsContentSchema,
  experience: experienceContentSchema,
  education: educationContentSchema,
  projects: projectsContentSchema,
  certificates: certificatesContentSchema,
  contact: contactContentSchema,
} as const;
export type SectionContent<T extends SectionType = SectionType> = z.infer<(typeof SECTION_SCHEMAS)[T]>;

export function emptySectionContent<T extends SectionType>(type: T): SectionContent<T> {
  return SECTION_SCHEMAS[type].parse({}) as SectionContent<T>;
}

const themeFields = {
  template: z.enum(PORTFOLIO_TEMPLATES, 'Mẫu không hợp lệ'),
  mode: z.enum(['dark', 'light']),
  accent: z.string().regex(/^#[0-9a-f]{6}$/i, 'Màu dạng #RRGGBB'),
};
export const themeConfigSchema = z.object({
  template: themeFields.template.default('dev-dark'),
  mode: themeFields.mode.default('dark'),
  accent: themeFields.accent.default('#22c55e'),
});
export type ThemeConfig = z.infer<typeof themeConfigSchema>;
/** For updates: only the keys sent are changed (no defaults filled in). */
export const themePatchSchema = z.object(themeFields).partial();

const isoDate = z.iso.datetime({ offset: true, message: 'Thiếu phiên bản dữ liệu' });

export const createPortfolioSchema = z.object({
  title: text(L.title).min(1, 'Nhập tên portfolio').default('Portfolio của tôi'),
  template: z.enum(PORTFOLIO_TEMPLATES, 'Mẫu không hợp lệ').default('dev-dark'),
  slug: slugSchema.optional(),
});
export type CreatePortfolioRequest = z.input<typeof createPortfolioSchema>;

export const updatePortfolioSchema = z.object({
  /** Optimistic lock (FR-PF-06): the updatedAt the client last saw. */
  updatedAt: isoDate,
  title: text(L.title).min(1, 'Nhập tên portfolio').optional(),
  slug: slugSchema.optional(),
  theme: themePatchSchema.optional(),
});
export type UpdatePortfolioRequest = z.input<typeof updatePortfolioSchema>;

export const updateSectionSchema = z.object({ updatedAt: isoDate, content: z.unknown() });
export type UpdateSectionRequest = z.infer<typeof updateSectionSchema>;

export const reorderSectionsSchema = z.object({
  order: z
    .array(z.enum(SECTION_TYPES))
    .length(SECTION_TYPES.length, 'Thiếu mục')
    .refine((a) => new Set(a).size === a.length, 'Mục bị trùng'),
});

export const publicVisibilitySchema = z.object({ isPublic: z.boolean() });

export type PortfolioStatus = 'draft' | 'published' | 'hidden';

export interface PortfolioSectionDto<T extends SectionType = SectionType> {
  type: T;
  content: SectionContent<T>;
  orderIndex: number;
  updatedAt: string;
}

export interface PortfolioSummaryDto {
  id: string;
  slug: string;
  title: string;
  status: PortfolioStatus;
  isPublic: boolean;
  theme: ThemeConfig;
  publishedAt: string | null;
  /** True when the draft changed after the last publish. */
  hasUnpublishedChanges: boolean;
  /** Set when an admin hid the portfolio (FR-ADM). */
  hiddenReason: string | null;
  updatedAt: string;
}

export interface PortfolioDto extends PortfolioSummaryDto {
  sections: PortfolioSectionDto[];
}

/** What the public page renders. Built at publish time and never changed afterwards. */
export interface PublicPortfolio {
  slug: string;
  title: string;
  theme: ThemeConfig;
  sections: Array<{ type: SectionType; content: SectionContent }>;
  publishedAt: string;
}

export interface SlugCheck {
  slug: string;
  available: boolean;
  reason?: string;
  suggestion?: string;
}
