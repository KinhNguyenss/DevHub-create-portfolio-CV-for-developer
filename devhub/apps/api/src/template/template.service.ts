import { BadRequestException, Inject, Injectable, Logger, NotFoundException, type OnApplicationBootstrap } from '@nestjs/common';
import type { Template } from '@prisma/client';
import {
  DEFAULT_TEMPLATE_KEY,
  DEFAULT_TEMPLATES,
  PORTFOLIO_TEMPLATES,
  TEMPLATE_CATEGORIES,
  type PortfolioTemplateKey,
  type TemplateCategory,
  type TemplateDto,
  type UpdateTemplateRequest,
} from '@devhub/shared-types';
import { PrismaService } from '../prisma/prisma.service.js';

export const TEMPLATE_MSG = {
  notFound: 'Không tìm thấy mẫu',
  keepDefault: 'Không thể ẩn mẫu mặc định (Developer Dark)',
  inactive: 'Mẫu này đang tạm ngừng, vui lòng chọn mẫu khác',
} as const;

const KNOWN = new Set<string>(PORTFOLIO_TEMPLATES);
const CATEGORIES = new Set<string>(TEMPLATE_CATEGORIES);

export function toTemplateDto(t: Template): TemplateDto {
  return {
    key: t.key as PortfolioTemplateKey,
    name: t.name,
    tagline: t.tagline,
    categories: t.categories.filter((c): c is TemplateCategory => CATEGORIES.has(c)),
    isActive: t.isActive,
    sortOrder: t.sortOrder,
    updatedAt: t.updatedAt.toISOString(),
  };
}

/**
 * FR-TPL-02: the template catalogue. Layouts are code; the rows hold what
 * admins can change. Rows for keys the code no longer renders are ignored.
 */
@Injectable()
export class TemplateService implements OnApplicationBootstrap {
  private readonly logger = new Logger('Templates');

  constructor(@Inject(PrismaService) private readonly prisma: PrismaService) {}

  /** Inserts a row for every template the code renders. Existing rows (admin edits) are left alone. */
  async onApplicationBootstrap(): Promise<void> {
    try {
      const { count } = await this.prisma.template.createMany({
        data: DEFAULT_TEMPLATES.map((t) => ({ key: t.key, name: t.name, tagline: t.tagline, categories: [...t.categories], type: 'portfolio' as const, style: t.key, sortOrder: t.sortOrder })),
        skipDuplicates: true,
      });
      if (count) this.logger.log(`seeded ${count} template(s)`);
    } catch (err) {
      // Never block start-up: the web app falls back to the built-in catalogue.
      this.logger.warn(`template seed skipped: ${(err as Error).message}`);
    }
  }

  private async rows(where: { isActive?: boolean } = {}): Promise<Template[]> {
    const rows = await this.prisma.template.findMany({ where: { type: 'portfolio', ...where }, orderBy: [{ sortOrder: 'asc' }, { name: 'asc' }] });
    return rows.filter((r) => KNOWN.has(r.key));
  }

  /** Public catalogue: what the gallery offers for new portfolios. */
  async listActive(): Promise<TemplateDto[]> {
    return (await this.rows({ isActive: true })).map(toTemplateDto);
  }

  async listAll(): Promise<TemplateDto[]> {
    return (await this.rows()).map(toTemplateDto);
  }

  async update(adminId: string, key: PortfolioTemplateKey, req: UpdateTemplateRequest): Promise<TemplateDto> {
    const current = await this.prisma.template.findUnique({ where: { key } });
    if (!current) throw new NotFoundException(TEMPLATE_MSG.notFound);
    if (req.isActive === false && key === DEFAULT_TEMPLATE_KEY) throw new BadRequestException(TEMPLATE_MSG.keepDefault);

    const changed = Object.entries(req)
      .filter(([, v]) => v !== undefined)
      .map(([k]) => k)
      .join(', ');
    const [row] = await this.prisma.$transaction([
      this.prisma.template.update({ where: { key }, data: req }),
      this.prisma.moderationLog.create({ data: { adminId, action: 'update_template', targetType: 'template', targetId: current.id, targetLabel: key, reason: `Cập nhật: ${changed}` } }),
    ]);
    this.logger.log(`template ${key} updated (${changed})`);
    return toTemplateDto(row);
  }

  /** Throws when a new portfolio asks for a template an admin has hidden. Unknown rows (not seeded yet) are allowed. */
  async assertSelectable(key: PortfolioTemplateKey): Promise<void> {
    const row = await this.prisma.template.findUnique({ where: { key }, select: { isActive: true } });
    if (row && !row.isActive) throw new BadRequestException(TEMPLATE_MSG.inactive);
  }
}
