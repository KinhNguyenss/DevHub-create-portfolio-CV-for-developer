import { Inject, Injectable, NotFoundException } from '@nestjs/common';
import { Prisma, type ShortLink } from '@prisma/client';
import type { CreateShareLinkRequest, ResolvedShareLink, ShareLinkDto } from '@devhub/shared-types';
import { readCv } from '../cv/cv.service.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { randomBytes } from 'node:crypto';

export const MSG = {
  notFound: 'Không tìm thấy liên kết',
  targetNotFound: 'Không tìm thấy portfolio hoặc CV',
} as const;

const ALPHABET = 'abcdefghijkmnopqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789'; // no 0/O/1/l/I: easy to read off a QR caption
export const CODE_LENGTH = 7;
export const CODE_PATTERN = new RegExp(`^[${ALPHABET}]{${CODE_LENGTH}}$`);

/** Unbiased random code (rejection sampling over random bytes). */
export function newCode(length = CODE_LENGTH): string {
  const limit = 256 - (256 % ALPHABET.length);
  let out = '';
  while (out.length < length) {
    for (const b of randomBytes(length * 2)) {
      if (b < limit && out.length < length) out += ALPHABET[b % ALPHABET.length];
    }
  }
  return out;
}

export function toDto(link: ShortLink): ShareLinkDto {
  return { code: link.code, path: `/s/${link.code}`, target: link.portfolioId ? 'portfolio' : 'cv', clicks: link.clicks, createdAt: link.createdAt.toISOString() };
}

@Injectable()
export class ShareService {
  constructor(@Inject(PrismaService) private readonly prisma: PrismaService) {}

  private async assertOwnsTarget(userId: string, req: CreateShareLinkRequest): Promise<void> {
    const owns = req.portfolioId
      ? await this.prisma.portfolio.count({ where: { id: req.portfolioId, userId } })
      : await this.prisma.cv.count({ where: { id: req.cvId!, userId } });
    if (!owns) throw new NotFoundException(MSG.targetNotFound);
  }

  private where(req: CreateShareLinkRequest): Prisma.ShortLinkWhereUniqueInput {
    return req.portfolioId ? { portfolioId: req.portfolioId } : { cvId: req.cvId! };
  }

  async get(userId: string, req: CreateShareLinkRequest): Promise<ShareLinkDto | null> {
    await this.assertOwnsTarget(userId, req);
    const link = await this.prisma.shortLink.findUnique({ where: this.where(req) });
    return link ? toDto(link) : null;
  }

  /** Idempotent: one link per portfolio or CV. */
  async getOrCreate(userId: string, req: CreateShareLinkRequest): Promise<ShareLinkDto> {
    await this.assertOwnsTarget(userId, req);
    for (let attempt = 0; attempt < 5; attempt++) {
      const existing = await this.prisma.shortLink.findUnique({ where: this.where(req) });
      if (existing) return toDto(existing);
      try {
        return toDto(await this.prisma.shortLink.create({ data: { code: newCode(), userId, portfolioId: req.portfolioId ?? null, cvId: req.cvId ?? null } }));
      } catch (err) {
        // P2002: code collision (retry with a new code) or a concurrent create for the same target (loop returns it).
        if (!(err instanceof Prisma.PrismaClientKnownRequestError && err.code === 'P2002')) throw err;
      }
    }
    throw new Error('could not allocate a short link code');
  }

  async revoke(userId: string, code: string): Promise<void> {
    const { count } = await this.prisma.shortLink.deleteMany({ where: { code, userId } });
    if (count === 0) throw new NotFoundException(MSG.notFound);
  }

  /**
   * Public resolve for /s/{code}. A portfolio link only works while the portfolio
   * itself is public (same rules as /{slug}); a CV link is the owner's explicit share.
   */
  async resolve(code: string): Promise<ResolvedShareLink> {
    if (!CODE_PATTERN.test(code)) throw new NotFoundException(MSG.notFound);
    const link = await this.prisma.shortLink.findUnique({
      where: { code },
      include: {
        user: { select: { status: true, deletedAt: true } },
        portfolio: { select: { slug: true, status: true, isPublic: true } },
        cv: { select: { title: true, contentJson: true } },
      },
    });
    if (!link || link.user.status !== 'active' || link.user.deletedAt) throw new NotFoundException(MSG.notFound);
    let resolved: ResolvedShareLink;
    if (link.portfolio) {
      if (link.portfolio.status !== 'published' || !link.portfolio.isPublic) throw new NotFoundException(MSG.notFound);
      resolved = { type: 'portfolio', slug: link.portfolio.slug };
    } else if (link.cv) {
      resolved = { type: 'cv', title: link.cv.title, content: readCv(link.cv.contentJson) };
    } else throw new NotFoundException(MSG.notFound);
    await this.prisma.shortLink.update({ where: { id: link.id }, data: { clicks: { increment: 1 } } });
    return resolved;
  }
}
