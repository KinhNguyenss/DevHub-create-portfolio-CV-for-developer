import { z } from 'zod';
import { PORTFOLIO_TEMPLATES, type PortfolioTemplateKey } from './portfolio.js';

/**
 * FR-TPL-01 / FR-TPL-02: template catalogue.
 *
 * A template's layout is code (one renderer per key in PORTFOLIO_TEMPLATES).
 * Its catalogue entry (name, tagline, categories, order, shown or hidden)
 * lives in the `templates` table and is managed by admins. The defaults below
 * seed that table and are the fallback when the API cannot be reached.
 */

export const TEMPLATE_CATEGORIES = ['Tối giản', 'Chuyên nghiệp', 'Hiện đại', 'Sáng tạo', 'Developer'] as const;
export type TemplateCategory = (typeof TEMPLATE_CATEGORIES)[number];

export const DEFAULT_TEMPLATE_KEY: PortfolioTemplateKey = 'dev-dark';

export interface TemplateDto {
  key: PortfolioTemplateKey;
  name: string;
  tagline: string;
  categories: TemplateCategory[];
  /** Hidden templates are not offered for new portfolios; existing ones keep rendering. */
  isActive: boolean;
  sortOrder: number;
  updatedAt: string;
}

export const DEFAULT_TEMPLATES: ReadonlyArray<Omit<TemplateDto, 'updatedAt'>> = [
  { key: 'dev-dark', name: 'Developer Dark', tagline: 'Bố cục rõ ràng, tối ưu cho cả Portfolio và CV.', categories: ['Chuyên nghiệp', 'Hiện đại', 'Developer'], isActive: true, sortOrder: 0 },
  { key: 'terminal', name: 'Classic Terminal', tagline: 'Dành cho người yêu dòng lệnh.', categories: ['Developer', 'Sáng tạo'], isActive: true, sortOrder: 1 },
  { key: 'swiss', name: 'Swiss Clean', tagline: 'Tối giản, chữ đen trên nền trắng, dễ đọc khi in.', categories: ['Tối giản', 'Chuyên nghiệp'], isActive: true, sortOrder: 2 },
  { key: 'bento', name: 'Bento Grid', tagline: 'Các khối thông tin dạng lưới, nổi bật dự án.', categories: ['Hiện đại', 'Sáng tạo'], isActive: true, sortOrder: 3 },
];

export const templateKeySchema = z.enum(PORTFOLIO_TEMPLATES, 'Mẫu không tồn tại');

export const updateTemplateSchema = z
  .object({
    name: z.string().trim().min(2, 'Tên mẫu tối thiểu 2 ký tự').max(100, 'Tên mẫu tối đa 100 ký tự').optional(),
    tagline: z.string().trim().max(200, 'Mô tả tối đa 200 ký tự').optional(),
    categories: z
      .array(z.enum(TEMPLATE_CATEGORIES, 'Nhóm không hợp lệ'))
      .min(1, 'Chọn ít nhất một nhóm')
      .max(TEMPLATE_CATEGORIES.length)
      .refine((a) => new Set(a).size === a.length, 'Nhóm bị trùng')
      .optional(),
    isActive: z.boolean().optional(),
    sortOrder: z.number().int().min(0).max(999).optional(),
  })
  .refine((v) => Object.values(v).some((x) => x !== undefined), 'Không có thay đổi');
export type UpdateTemplateRequest = z.infer<typeof updateTemplateSchema>;
