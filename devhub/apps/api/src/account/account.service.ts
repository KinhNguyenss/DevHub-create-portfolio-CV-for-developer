import { BadRequestException, Inject, Injectable, Logger, type OnModuleDestroy, type OnModuleInit, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import bcrypt from 'bcryptjs';
import type { AuthUser, DeleteAccountRequest, DeleteAccountResult } from '@devhub/shared-types';
import { toAuthUser } from '../auth/auth.service.js';
import type { Env } from '../config/env.js';
import { RevalidateService } from '../portfolio/revalidate.service.js';
import { PrismaService } from '../prisma/prisma.service.js';

const DAY_MS = 24 * 60 * 60 * 1000;
const PURGE_EVERY_MS = 6 * 60 * 60 * 1000;
export const EXPORT_FORMAT = 'devhub-export/1';

export const ACCOUNT_MSG = {
  gone: 'Phiên đăng nhập đã hết hạn',
  wrongEmail: 'Email xác nhận không khớp với tài khoản',
  passwordRequired: 'Vui lòng nhập mật khẩu để xác nhận',
  wrongPassword: 'Mật khẩu không đúng',
  deleted: 'Tài khoản đã được xóa. Dữ liệu sẽ bị xóa vĩnh viễn sau thời gian lưu giữ.',
} as const;

/**
 * NFR-05 (Nghị định 13/2023): a user can download all personal data we hold and
 * delete the account. Deletion is a soft delete (FR-AUTH-07): every portfolio is
 * unpublished and every session revoked at once; the rows are erased for good
 * after ACCOUNT_RETENTION_DAYS by purgeExpired().
 */
@Injectable()
export class AccountService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger('Account');
  private timer: NodeJS.Timeout | undefined;

  constructor(
    @Inject(PrismaService) private readonly prisma: PrismaService,
    @Inject(RevalidateService) private readonly revalidator: RevalidateService,
    @Inject(ConfigService) private readonly config: ConfigService<Env, true>,
  ) {}

  onModuleInit(): void {
    if (this.config.get('NODE_ENV', { infer: true }) === 'test') return;
    const run = () => void this.purgeExpired().catch((err: unknown) => this.logger.warn(`purge failed: ${err instanceof Error ? err.name : 'error'}`));
    this.timer = setInterval(run, PURGE_EVERY_MS);
    this.timer.unref();
    setTimeout(run, 60_000).unref();
  }

  onModuleDestroy(): void {
    clearInterval(this.timer);
  }

  /** Everything stored about the user, as one JSON document. Secrets and hashes are left out. */
  async exportData(userId: string): Promise<Record<string, unknown>> {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: {
        id: true,
        fullName: true,
        email: true,
        authProvider: true,
        status: true,
        role: true,
        avatarUrl: true,
        deletedAt: true,
        createdAt: true,
        updatedAt: true,
        githubProfile: {
          select: {
            githubId: true,
            login: true,
            name: true,
            bio: true,
            avatarUrl: true,
            htmlUrl: true,
            publicRepos: true,
            followers: true,
            tokenScope: true,
            lastSyncedAt: true,
            createdAt: true,
            repos: {
              select: {
                name: true,
                fullName: true,
                description: true,
                htmlUrl: true,
                homepage: true,
                language: true,
                topics: true,
                stars: true,
                forks: true,
                isFork: true,
                pushedAt: true,
                readmeExcerpt: true,
                isFeatured: true,
                isVisible: true,
              },
              orderBy: { name: 'asc' },
            },
          },
        },
        portfolios: {
          select: {
            id: true,
            slug: true,
            title: true,
            themeConfig: true,
            status: true,
            isPublic: true,
            viewCount: true,
            publishedAt: true,
            createdAt: true,
            updatedAt: true,
            sections: { select: { type: true, orderIndex: true, contentJson: true, updatedAt: true }, orderBy: { orderIndex: 'asc' } },
            snapshots: { select: { contentJson: true, createdAt: true }, orderBy: { createdAt: 'desc' }, take: 1 },
            shortLink: { select: { code: true, clicks: true, createdAt: true } },
          },
          orderBy: { createdAt: 'asc' },
        },
        cvs: {
          select: {
            id: true,
            title: true,
            contentJson: true,
            lastExportedAt: true,
            createdAt: true,
            updatedAt: true,
            shortLink: { select: { code: true, clicks: true, createdAt: true } },
          },
          orderBy: { createdAt: 'asc' },
        },
        aiGenerations: {
          select: { kind: true, provider: true, model: true, language: true, status: true, outputJson: true, createdAt: true },
          orderBy: { createdAt: 'asc' },
        },
      },
    });
    if (!user || user.deletedAt) throw new UnauthorizedException(ACCOUNT_MSG.gone);
    const { githubProfile, portfolios, cvs, aiGenerations, ...account } = user;
    return {
      format: EXPORT_FORMAT,
      exportedAt: new Date().toISOString(),
      account,
      github: githubProfile ? { ...githubProfile, connected: true } : null,
      portfolios: portfolios.map(({ snapshots, ...p }) => ({ ...p, publishedSnapshot: snapshots[0] ?? null })),
      cvs,
      aiGenerations,
      note: 'Lượt xem chỉ lưu dưới dạng số đếm và tên miền nguồn truy cập, không lưu thông tin người xem.',
    };
  }

  /** FR-AUTH-06: the account name (also the default name on new portfolios and CVs). */
  async updateProfile(userId: string, fullName: string): Promise<AuthUser> {
    const user = await this.prisma.user.findUnique({ where: { id: userId }, select: { deletedAt: true } });
    if (!user || user.deletedAt) throw new UnauthorizedException(ACCOUNT_MSG.gone);
    const updated = await this.prisma.user.update({ where: { id: userId }, data: { fullName }, include: { githubProfile: { select: { login: true } } } });
    return toAuthUser(updated);
  }

  async deleteAccount(userId: string, req: DeleteAccountRequest, now = new Date()): Promise<DeleteAccountResult> {
    const user = await this.prisma.user.findUnique({ where: { id: userId }, select: { id: true, email: true, passwordHash: true, deletedAt: true } });
    if (!user || user.deletedAt) throw new UnauthorizedException(ACCOUNT_MSG.gone);
    if (req.confirmEmail !== user.email) throw new BadRequestException(ACCOUNT_MSG.wrongEmail);
    if (user.passwordHash) {
      if (!req.password) throw new BadRequestException(ACCOUNT_MSG.passwordRequired);
      if (!(await bcrypt.compare(req.password, user.passwordHash))) throw new BadRequestException(ACCOUNT_MSG.wrongPassword);
    }

    const publicSlugs = (await this.prisma.portfolio.findMany({ where: { userId, isPublic: true }, select: { slug: true } })).map((p) => p.slug);
    await this.prisma.$transaction([
      this.prisma.portfolio.updateMany({ where: { userId }, data: { isPublic: false } }),
      this.prisma.shortLink.deleteMany({ where: { userId } }),
      this.prisma.refreshToken.deleteMany({ where: { userId } }),
      this.prisma.authToken.deleteMany({ where: { userId } }),
      this.prisma.githubProfile.updateMany({ where: { userId }, data: { accessTokenEnc: null, tokenScope: null } }),
      this.prisma.user.update({ where: { id: userId }, data: { status: 'deleted', deletedAt: now } }),
    ]);
    if (publicSlugs.length > 0) void this.revalidator.revalidate(publicSlugs);
    this.logger.log(`account ${userId} deleted (soft)`);
    return { message: ACCOUNT_MSG.deleted, purgeAfter: new Date(now.getTime() + this.retentionMs()).toISOString() };
  }

  /** Hard-deletes accounts whose retention period is over; related rows go by cascade. */
  async purgeExpired(now = Date.now()): Promise<number> {
    const { count } = await this.prisma.user.deleteMany({ where: { status: 'deleted', deletedAt: { lt: new Date(now - this.retentionMs()) } } });
    if (count > 0) this.logger.log(`purged ${count} deleted account(s)`);
    return count;
  }

  private retentionMs(): number {
    return this.config.get('ACCOUNT_RETENTION_DAYS', { infer: true }) * DAY_MS;
  }
}
