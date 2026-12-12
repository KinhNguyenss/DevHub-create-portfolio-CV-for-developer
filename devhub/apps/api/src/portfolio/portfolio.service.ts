import { BadRequestException, ConflictException, Inject, Injectable, Logger, NotFoundException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Prisma, type Portfolio, type PortfolioSection } from '@prisma/client';
import {
  type createPortfolioSchema,
  emptySectionContent,
  mergeImported,
  normalizeSlug,
  parseResume,
  SECTION_SCHEMAS,
  SECTION_TYPES,
  slugSchema,
  themeConfigSchema,
  type ImportSection,
  type PortfolioDto,
  type PortfolioSectionDto,
  type PortfolioSummaryDto,
  type PublicPortfolio,
  type ResumeImportApplyRequest,
  type ResumeImportDraft,
  type SectionContent,
  type SectionType,
  type SlugCheck,
  type ThemeConfig,
  type updatePortfolioSchema,
} from '@devhub/shared-types';
import type { z } from 'zod';
import type { Env } from '../config/env.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { TemplateService } from '../template/template.service.js';
import { RevalidateService } from './revalidate.service.js';

export const MSG = {
  notFound: 'Không tìm thấy portfolio',
  stale: 'Nội dung đã được sửa ở nơi khác. Vui lòng tải lại để lấy bản mới nhất.',
  slugTaken: 'Slug này đã có người dùng',
  needAbout: 'Cần nhập họ tên trong mục Giới thiệu trước khi xuất bản',
  needProject: 'Cần ít nhất 1 dự án trước khi xuất bản',
  hidden: 'Portfolio đang bị ẩn bởi quản trị viên nên không thể công khai',
  notPublished: 'Hãy xuất bản portfolio trước khi bật công khai',
  limit: (n: number) => `Mỗi tài khoản tạo tối đa ${n} portfolio`,
} as const;

type WithSections = Portfolio & { sections: PortfolioSection[] };
type ParsedCreate = z.output<typeof createPortfolioSchema>;
type ParsedUpdate = z.output<typeof updatePortfolioSchema>;

const FALLBACK_SLUG = 'portfolio';

export function readTheme(raw: unknown): ThemeConfig {
  const parsed = themeConfigSchema.safeParse(raw ?? {});
  return parsed.success ? parsed.data : themeConfigSchema.parse({});
}

/** Stored content is re-parsed on read so old rows always match the current shape. */
export function readContent<T extends SectionType>(type: T, raw: unknown): SectionContent<T> {
  const parsed = SECTION_SCHEMAS[type].safeParse(raw ?? {});
  return (parsed.success ? parsed.data : emptySectionContent(type)) as SectionContent<T>;
}

function lastEdit(p: WithSections): Date {
  return new Date(Math.max(p.updatedAt.getTime(), ...p.sections.map((s) => s.updatedAt.getTime())));
}

function sortSections(sections: PortfolioSection[]): PortfolioSection[] {
  return [...sections].sort((a, b) => a.orderIndex - b.orderIndex);
}

export function toSummary(p: WithSections): PortfolioSummaryDto {
  return {
    id: p.id,
    slug: p.slug,
    title: p.title,
    status: p.status,
    isPublic: p.isPublic,
    theme: readTheme(p.themeConfig),
    publishedAt: p.publishedAt?.toISOString() ?? null,
    hasUnpublishedChanges: p.publishedAt !== null && lastEdit(p) > p.publishedAt,
    hiddenReason: p.status === 'hidden' ? p.hiddenReason : null,
    updatedAt: p.updatedAt.toISOString(),
  };
}

export function toDto(p: WithSections): PortfolioDto {
  return {
    ...toSummary(p),
    sections: sortSections(p.sections).map((s) => ({ type: s.type, content: readContent(s.type, s.contentJson), orderIndex: s.orderIndex, updatedAt: s.updatedAt.toISOString() }) as PortfolioSectionDto),
  };
}

/** UC-03 precondition: a name and at least one project. */
export function publishProblems(sections: PortfolioSectionDto[]): string[] {
  const about = sections.find((s) => s.type === 'about')?.content as SectionContent<'about'> | undefined;
  const projects = sections.find((s) => s.type === 'projects')?.content as SectionContent<'projects'> | undefined;
  const problems: string[] = [];
  if (!about?.fullName.trim()) problems.push(MSG.needAbout);
  if (!projects?.items.length) problems.push(MSG.needProject);
  return problems;
}

/** True when a section has something to show; empty sections are left out of the public page. */
export function hasContent(type: SectionType, content: SectionContent): boolean {
  if (type === 'contact') return Object.values(content as SectionContent<'contact'>).some((v) => v !== '');
  if (type === 'about') return Object.values(content as SectionContent<'about'>).some((v) => v !== '');
  return ((content as { items: unknown[] }).items ?? []).length > 0;
}

export function buildSnapshot(dto: PortfolioDto, publishedAt: Date): PublicPortfolio {
  return {
    slug: dto.slug,
    title: dto.title,
    theme: dto.theme,
    sections: dto.sections.filter((s) => hasContent(s.type, s.content)).map((s) => ({ type: s.type, content: s.content })),
    publishedAt: publishedAt.toISOString(),
  };
}

function isUniqueViolation(err: unknown): boolean {
  return err instanceof Prisma.PrismaClientKnownRequestError && err.code === 'P2002';
}

@Injectable()
export class PortfolioService {
  private readonly logger = new Logger('Portfolio');

  constructor(
    @Inject(PrismaService) private readonly prisma: PrismaService,
    @Inject(ConfigService) private readonly config: ConfigService<Env, true>,
    @Inject(RevalidateService) private readonly revalidator: RevalidateService,
    @Inject(TemplateService) private readonly templates: TemplateService,
  ) {}

  // ---------- slugs ----------

  /** First free slug among base, base-2, base-3 …; never a reserved or malformed one. */
  async suggestSlug(input: string, excludeId?: string): Promise<string> {
    let base = normalizeSlug(input).slice(0, 90).replace(/-+$/, '');
    if (!slugSchema.safeParse(base).success) base = slugSchema.safeParse(`${base}-dev`).success ? `${base}-dev` : FALLBACK_SLUG;
    const taken = new Set(
      (await this.prisma.portfolio.findMany({ where: { slug: { startsWith: base }, ...(excludeId ? { NOT: { id: excludeId } } : {}) }, select: { slug: true } })).map((p) => p.slug),
    );
    if (!taken.has(base)) return base;
    for (let i = 2; i < 100; i++) if (!taken.has(`${base}-${i}`)) return `${base}-${i}`;
    return `${base}-${Date.now().toString(36)}`;
  }

  async checkSlug(input: string, excludeId?: string): Promise<SlugCheck> {
    const slug = normalizeSlug(input);
    const valid = slugSchema.safeParse(slug);
    if (!valid.success) return { slug, available: false, reason: valid.error.issues[0]?.message, suggestion: await this.suggestSlug(input || FALLBACK_SLUG, excludeId) };
    const owner = await this.prisma.portfolio.findUnique({ where: { slug }, select: { id: true } });
    if (!owner || owner.id === excludeId) return { slug, available: true };
    return { slug, available: false, reason: MSG.slugTaken, suggestion: await this.suggestSlug(slug, excludeId) };
  }

  private async slugConflict(slug: string, excludeId?: string): Promise<ConflictException> {
    return new ConflictException(`${MSG.slugTaken}. Gợi ý: ${await this.suggestSlug(slug, excludeId)}`);
  }

  // ---------- reads ----------

  private async owned(userId: string, id: string): Promise<WithSections> {
    const p = await this.prisma.portfolio.findFirst({ where: { id, userId }, include: { sections: true } });
    if (!p) throw new NotFoundException(MSG.notFound);
    return p;
  }

  async list(userId: string): Promise<PortfolioSummaryDto[]> {
    const rows = await this.prisma.portfolio.findMany({ where: { userId }, include: { sections: true }, orderBy: { createdAt: 'asc' } });
    return rows.map(toSummary);
  }

  async get(userId: string, id: string): Promise<PortfolioDto> {
    return toDto(await this.owned(userId, id));
  }

  // ---------- create / duplicate / delete ----------

  /** Starting content (FR-PF-01): name and avatar from the account, projects and skills from GitHub. */
  private async defaultContent(userId: string): Promise<{ [K in SectionType]: SectionContent<K> }> {
    const user = await this.prisma.user.findUniqueOrThrow({
      where: { id: userId },
      select: { fullName: true, avatarUrl: true, githubProfile: { select: { htmlUrl: true, bio: true, repos: { where: { isFeatured: true }, orderBy: { stars: 'desc' } } } } },
    });
    const gh = user.githubProfile;
    const repos = gh?.repos ?? [];
    const content = Object.fromEntries(SECTION_TYPES.map((t) => [t, emptySectionContent(t)])) as { [K in SectionType]: SectionContent<K> };
    content.about = SECTION_SCHEMAS.about.parse({
      fullName: user.fullName.slice(0, 100),
      bio: gh?.bio?.slice(0, 2000) ?? '',
      avatarUrl: (user.avatarUrl ?? '').startsWith('https://') ? user.avatarUrl : '',
    });
    content.projects = SECTION_SCHEMAS.projects.parse({
      items: repos.slice(0, 20).map((r) => ({
        name: r.name.slice(0, 150),
        description: r.description?.slice(0, 1000) ?? '',
        url: /^https?:\/\//.test(r.homepage ?? '') ? r.homepage!.slice(0, 300) : '',
        repoUrl: r.htmlUrl.slice(0, 300),
        tech: [...new Set([r.language, ...r.topics].filter((t): t is string => !!t).map((t) => t.slice(0, 50)))].slice(0, 15),
      })),
    });
    content.skills = SECTION_SCHEMAS.skills.parse({ items: [...new Set(repos.map((r) => r.language).filter((l): l is string => !!l))].slice(0, 40) });
    content.contact = SECTION_SCHEMAS.contact.parse({ github: gh?.htmlUrl ?? '' });
    return content;
  }

  private async assertUnderLimit(userId: string): Promise<void> {
    const max = this.config.get('MAX_PORTFOLIOS_PER_USER', { infer: true });
    if ((await this.prisma.portfolio.count({ where: { userId } })) >= max) throw new BadRequestException(MSG.limit(max));
  }

  async create(userId: string, req: ParsedCreate): Promise<PortfolioDto> {
    await this.assertUnderLimit(userId);
    await this.templates.assertSelectable(req.template);
    const user = await this.prisma.user.findUniqueOrThrow({ where: { id: userId }, select: { fullName: true } });
    let slug: string;
    if (req.slug) {
      const check = await this.checkSlug(req.slug);
      if (!check.available) throw await this.slugConflict(req.slug);
      slug = check.slug;
    } else slug = await this.suggestSlug(user.fullName);

    const content = await this.defaultContent(userId);
    try {
      const p = await this.prisma.portfolio.create({
        data: {
          userId,
          slug,
          title: req.title,
          themeConfig: themeConfigSchema.parse({ template: req.template }),
          sections: { create: SECTION_TYPES.map((type, orderIndex) => ({ type, orderIndex, contentJson: content[type] as Prisma.InputJsonValue })) },
        },
        include: { sections: true },
      });
      return toDto(p);
    } catch (err) {
      if (isUniqueViolation(err)) throw await this.slugConflict(slug);
      throw err;
    }
  }

  /** FR-PF-08: an independent draft copy with a new slug. */
  async duplicate(userId: string, id: string): Promise<PortfolioDto> {
    const src = await this.owned(userId, id);
    await this.assertUnderLimit(userId);
    const slug = await this.suggestSlug(src.slug);
    try {
      const p = await this.prisma.portfolio.create({
        data: {
          userId,
          slug,
          title: `${src.title} (bản sao)`.slice(0, 150),
          themeConfig: src.themeConfig as Prisma.InputJsonValue,
          sections: { create: src.sections.map((s) => ({ type: s.type, orderIndex: s.orderIndex, contentJson: s.contentJson as Prisma.InputJsonValue })) },
        },
        include: { sections: true },
      });
      return toDto(p);
    } catch (err) {
      if (isUniqueViolation(err)) throw await this.slugConflict(slug);
      throw err;
    }
  }

  async remove(userId: string, id: string): Promise<void> {
    const p = await this.owned(userId, id);
    await this.prisma.portfolio.delete({ where: { id: p.id } });
    if (p.isPublic) void this.revalidator.revalidate([p.slug]);
  }

  // ---------- edits (optimistic lock on updatedAt, FR-PF-06) ----------

  async update(userId: string, id: string, req: ParsedUpdate): Promise<PortfolioDto> {
    const p = await this.owned(userId, id);
    if (p.updatedAt.toISOString() !== new Date(req.updatedAt).toISOString()) throw new ConflictException(MSG.stale);

    const data: Prisma.PortfolioUpdateManyMutationInput = {};
    if (req.title !== undefined) data.title = req.title;
    if (req.theme) {
      const current = readTheme(p.themeConfig);
      // A template hidden by an admin stays usable by portfolios that already have it.
      if (req.theme.template && req.theme.template !== current.template) await this.templates.assertSelectable(req.theme.template);
      data.themeConfig = themeConfigSchema.parse({ ...current, ...req.theme });
    }
    let oldSlug: string | null = null;
    if (req.slug !== undefined && req.slug !== p.slug) {
      const check = await this.checkSlug(req.slug, p.id);
      if (!check.available) throw await this.slugConflict(req.slug, p.id);
      data.slug = check.slug;
      oldSlug = p.slug;
    }
    try {
      const { count } = await this.prisma.portfolio.updateMany({ where: { id: p.id, updatedAt: p.updatedAt }, data });
      if (count === 0) throw new ConflictException(MSG.stale);
    } catch (err) {
      if (isUniqueViolation(err)) throw await this.slugConflict(req.slug ?? p.slug, p.id);
      throw err;
    }
    // A renamed public portfolio must stop answering on its old URL and serve the new one.
    if (oldSlug && p.isPublic && p.status === 'published') {
      await this.republishSnapshotSlug(p.id, data.slug as string);
      void this.revalidator.revalidate([oldSlug, data.slug as string]);
    }
    return this.get(userId, id);
  }

  async updateSection(userId: string, id: string, type: SectionType, req: { updatedAt: string; content: unknown }): Promise<PortfolioSectionDto> {
    const p = await this.owned(userId, id);
    const section = p.sections.find((s) => s.type === type);
    if (!section) throw new NotFoundException(MSG.notFound);
    const parsed = SECTION_SCHEMAS[type].safeParse(req.content);
    if (!parsed.success) {
      const msg = parsed.error.issues[0]?.message ?? '';
      throw new BadRequestException(/[^ -~]/.test(msg) ? msg : 'Dữ liệu không hợp lệ');
    }
    const { count } = await this.prisma.portfolioSection.updateMany({
      where: { id: section.id, updatedAt: new Date(req.updatedAt) },
      data: { contentJson: parsed.data as Prisma.InputJsonValue },
    });
    if (count === 0) throw new ConflictException(MSG.stale);
    const fresh = await this.prisma.portfolioSection.findUniqueOrThrow({ where: { id: section.id } });
    return { type, content: readContent(type, fresh.contentJson), orderIndex: fresh.orderIndex, updatedAt: fresh.updatedAt.toISOString() } as PortfolioSectionDto;
  }

  // ---------- import from an old CV / LinkedIn (FR-INT-02) ----------

  /** Parses pasted text into a draft. Nothing is stored. */
  previewImport(text: string): ResumeImportDraft {
    return parseResume(text);
  }

  /** Applies the chosen sections of the draft without overwriting what the user already typed. */
  async importResume(userId: string, id: string, req: ResumeImportApplyRequest): Promise<PortfolioDto> {
    const p = await this.owned(userId, id);
    const draft = parseResume(req.text);
    const updates = req.sections.flatMap((type: ImportSection) => {
      const section = p.sections.find((s) => s.type === type);
      if (!section) return [];
      const merged = mergeImported(type, readContent(type, section.contentJson), draft[type]);
      return [this.prisma.portfolioSection.update({ where: { id: section.id }, data: { contentJson: merged as Prisma.InputJsonValue } })];
    });
    await this.prisma.$transaction(updates);
    this.logger.log(`imported ${req.sections.join(',')} into portfolio ${p.id}`);
    return this.get(userId, id);
  }

  /** FR-PF-04: drag-and-drop order. */
  async reorder(userId: string, id: string, order: SectionType[]): Promise<PortfolioDto> {
    const p = await this.owned(userId, id);
    const now = new Date();
    await this.prisma.$transaction([
      ...p.sections.map((s) => this.prisma.portfolioSection.update({ where: { id: s.id }, data: { orderIndex: order.indexOf(s.type) } })),
      this.prisma.portfolio.update({ where: { id: p.id }, data: { updatedAt: now } }),
    ]);
    return this.get(userId, id);
  }

  // ---------- publish (FR-PUB-01, FR-PUB-03) ----------

  async publish(userId: string, id: string): Promise<PortfolioDto> {
    const p = await this.owned(userId, id);
    if (p.status === 'hidden') throw new ConflictException(MSG.hidden);
    const dto = toDto(p);
    const problems = publishProblems(dto.sections);
    if (problems.length) throw new BadRequestException(problems.join('. '));

    const now = new Date();
    await this.prisma.$transaction([
      this.prisma.portfolioSnapshot.create({ data: { portfolioId: p.id, contentJson: buildSnapshot(dto, now) as unknown as Prisma.InputJsonValue } }),
      this.prisma.portfolio.update({ where: { id: p.id }, data: { status: 'published', isPublic: true, publishedAt: now, updatedAt: now } }),
    ]);
    this.logger.log(`published portfolio ${p.id} as /${p.slug}`);
    await this.revalidator.revalidate([p.slug]);
    return this.get(userId, id);
  }

  async setPublic(userId: string, id: string, isPublic: boolean): Promise<PortfolioDto> {
    const p = await this.owned(userId, id);
    if (isPublic && p.status === 'hidden') throw new ConflictException(MSG.hidden);
    if (isPublic && !p.publishedAt) throw new BadRequestException(MSG.notPublished);
    if (p.isPublic !== isPublic) {
      // Keep updatedAt unchanged: visibility is not a content edit.
      await this.prisma.portfolio.update({ where: { id: p.id }, data: { isPublic, updatedAt: p.updatedAt } });
      this.logger.log(`portfolio ${p.id} is now ${isPublic ? 'public' : 'private'}`);
      await this.revalidator.revalidate([p.slug]);
    }
    return this.get(userId, id);
  }

  /** The latest snapshot keeps its content but answers on the new slug. */
  private async republishSnapshotSlug(portfolioId: string, slug: string): Promise<void> {
    const snap = await this.prisma.portfolioSnapshot.findFirst({ where: { portfolioId }, orderBy: { createdAt: 'desc' } });
    if (!snap) return;
    const content = { ...(snap.contentJson as unknown as PublicPortfolio), slug };
    await this.prisma.portfolioSnapshot.create({ data: { portfolioId, contentJson: content as unknown as Prisma.InputJsonValue } });
  }

  // ---------- public read ----------

  /** 404 unless published, public, not hidden, and the owner is active (I-03, FR-PUB-03). */
  async publicBySlug(input: string): Promise<PublicPortfolio> {
    const slug = normalizeSlug(input);
    const p = await this.prisma.portfolio.findUnique({
      where: { slug },
      select: { id: true, status: true, isPublic: true, user: { select: { status: true, deletedAt: true } } },
    });
    if (!p || p.status !== 'published' || !p.isPublic || p.user.status !== 'active' || p.user.deletedAt) throw new NotFoundException(MSG.notFound);
    const snap = await this.prisma.portfolioSnapshot.findFirst({ where: { portfolioId: p.id }, orderBy: { createdAt: 'desc' } });
    if (!snap) throw new NotFoundException(MSG.notFound);
    return snap.contentJson as unknown as PublicPortfolio;
  }
}

