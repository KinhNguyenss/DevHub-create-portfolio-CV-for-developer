import { BadRequestException, ConflictException, Inject, Injectable, NotFoundException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { Cv, Prisma } from '@prisma/client';
import {
  cvContentSchema,
  emptyCvContent,
  type CvContent,
  type CvDto,
  type CvSummaryDto,
  type CvSyncPart,
  type SectionContent,
  type SectionType,
} from '@devhub/shared-types';
import type { Env } from '../config/env.js';
import { readContent } from '../portfolio/portfolio.service.js';
import { PrismaService } from '../prisma/prisma.service.js';

export const MSG = {
  notFound: 'Không tìm thấy CV',
  portfolioNotFound: 'Không tìm thấy portfolio để đồng bộ',
  stale: 'CV đã được sửa ở nơi khác. Vui lòng tải lại để lấy bản mới nhất.',
  limit: (n: number) => `Mỗi tài khoản tạo tối đa ${n} CV`,
} as const;

export function readCv(raw: unknown): CvContent {
  const parsed = cvContentSchema.safeParse(raw ?? {});
  return parsed.success ? parsed.data : emptyCvContent();
}

export function toSummary(cv: Cv): CvSummaryDto {
  return {
    id: cv.id,
    title: cv.title,
    lastExportedAt: cv.lastExportedAt?.toISOString() ?? null,
    updatedAt: cv.updatedAt.toISOString(),
    createdAt: cv.createdAt.toISOString(),
  };
}

export function toDto(cv: Cv): CvDto {
  return { ...toSummary(cv), content: readCv(cv.contentJson) };
}

type PortfolioParts = { [K in SectionType]?: SectionContent<K> };

/**
 * FR-CV-03: copy portfolio data into a CV. The chosen parts are replaced; personal
 * info and objective are filled only where the CV is still empty, so a tailored CV
 * keeps its own wording.
 */
export function mergeFromPortfolio(cv: CvContent, p: PortfolioParts, parts: readonly CvSyncPart[]): CvContent {
  const next: CvContent = structuredClone(cv);
  const about = p.about;
  const contact = p.contact;
  const personal = next.personal;
  const fill = <K extends keyof typeof personal>(key: K, value: (typeof personal)[K] | undefined) => {
    if (!personal[key] && value) personal[key] = value;
  };
  fill('fullName', about?.fullName);
  fill('headline', about?.headline);
  fill('location', about?.location);
  fill('email', contact?.email);
  fill('phone', contact?.phone);
  fill('website', contact?.website);
  fill('github', contact?.github);
  fill('linkedin', contact?.linkedin);
  if (!next.objective && about?.bio) next.objective = about.bio.slice(0, 1200);

  for (const part of parts) {
    if (part === 'skills' && p.skills) next.skills = [...p.skills.items];
    if (part === 'experience' && p.experience) next.experience = structuredClone(p.experience.items);
    if (part === 'education' && p.education) next.education = structuredClone(p.education.items);
    if (part === 'projects' && p.projects) next.projects = structuredClone(p.projects.items);
    if (part === 'certificates' && p.certificates) next.certificates = structuredClone(p.certificates.items);
  }
  return cvContentSchema.parse(next);
}

@Injectable()
export class CvService {
  constructor(
    @Inject(PrismaService) private readonly prisma: PrismaService,
    @Inject(ConfigService) private readonly config: ConfigService<Env, true>,
  ) {}

  private async owned(userId: string, id: string): Promise<Cv> {
    const cv = await this.prisma.cv.findFirst({ where: { id, userId } });
    if (!cv) throw new NotFoundException(MSG.notFound);
    return cv;
  }

  private async portfolioParts(userId: string, portfolioId: string): Promise<PortfolioParts> {
    const p = await this.prisma.portfolio.findFirst({ where: { id: portfolioId, userId }, include: { sections: true } });
    if (!p) throw new NotFoundException(MSG.portfolioNotFound);
    return Object.fromEntries(p.sections.map((s) => [s.type, readContent(s.type, s.contentJson)])) as PortfolioParts;
  }

  private async assertUnderLimit(userId: string): Promise<void> {
    const max = this.config.get('MAX_CVS_PER_USER', { infer: true });
    if ((await this.prisma.cv.count({ where: { userId } })) >= max) throw new BadRequestException(MSG.limit(max));
  }

  async list(userId: string): Promise<CvSummaryDto[]> {
    return (await this.prisma.cv.findMany({ where: { userId }, orderBy: { createdAt: 'asc' } })).map(toSummary);
  }

  async get(userId: string, id: string): Promise<CvDto> {
    return toDto(await this.owned(userId, id));
  }

  async create(userId: string, req: { title: string; portfolioId?: string }): Promise<CvDto> {
    await this.assertUnderLimit(userId);
    let content = emptyCvContent();
    if (req.portfolioId) {
      content = mergeFromPortfolio(content, await this.portfolioParts(userId, req.portfolioId), ['skills', 'experience', 'education', 'projects', 'certificates']);
    } else {
      const user = await this.prisma.user.findUniqueOrThrow({ where: { id: userId }, select: { fullName: true } });
      content.personal.fullName = user.fullName.slice(0, 100);
    }
    const cv = await this.prisma.cv.create({ data: { userId, title: req.title, contentJson: content as Prisma.InputJsonValue } });
    return toDto(cv);
  }

  /** FR-CV-06: each version is its own record. */
  async duplicate(userId: string, id: string): Promise<CvDto> {
    const src = await this.owned(userId, id);
    await this.assertUnderLimit(userId);
    const cv = await this.prisma.cv.create({
      data: { userId, title: `${src.title} (bản sao)`.slice(0, 150), contentJson: readCv(src.contentJson) as Prisma.InputJsonValue },
    });
    return toDto(cv);
  }

  async update(userId: string, id: string, req: { updatedAt: string; title?: string; content?: unknown }): Promise<CvDto> {
    const cv = await this.owned(userId, id);
    const data: Prisma.CvUpdateManyMutationInput = {};
    if (req.title !== undefined) data.title = req.title;
    if (req.content !== undefined) {
      const parsed = cvContentSchema.safeParse(req.content);
      if (!parsed.success) {
        const msg = parsed.error.issues[0]?.message ?? '';
        throw new BadRequestException(/[^ -~]/.test(msg) ? msg : 'Dữ liệu không hợp lệ');
      }
      data.contentJson = parsed.data as Prisma.InputJsonValue;
    }
    return this.write(cv, req.updatedAt, data);
  }

  async sync(userId: string, id: string, req: { updatedAt: string; portfolioId: string; parts: CvSyncPart[] }): Promise<CvDto> {
    const cv = await this.owned(userId, id);
    const merged = mergeFromPortfolio(readCv(cv.contentJson), await this.portfolioParts(userId, req.portfolioId), req.parts);
    return this.write(cv, req.updatedAt, { contentJson: merged as Prisma.InputJsonValue });
  }

  /** Called when the user prints/saves the PDF (FR-CV-04). Not a content edit: updatedAt is kept. */
  async markExported(userId: string, id: string): Promise<CvDto> {
    const cv = await this.owned(userId, id);
    return toDto(await this.prisma.cv.update({ where: { id: cv.id }, data: { lastExportedAt: new Date(), updatedAt: cv.updatedAt } }));
  }

  async remove(userId: string, id: string): Promise<void> {
    const cv = await this.owned(userId, id);
    await this.prisma.cv.delete({ where: { id: cv.id } });
  }

  private async write(cv: Cv, expected: string, data: Prisma.CvUpdateManyMutationInput): Promise<CvDto> {
    const { count } = await this.prisma.cv.updateMany({ where: { id: cv.id, updatedAt: new Date(expected) }, data });
    if (count === 0) throw new ConflictException(MSG.stale);
    return toDto(await this.prisma.cv.findUniqueOrThrow({ where: { id: cv.id } }));
  }
}
