import { BadRequestException, ConflictException, Inject, Injectable, Logger, NotFoundException } from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import type { AdminPortfolioRow, AdminStats, AdminUserRow, ModerationLogRow, Page } from '@devhub/shared-types';
import { TokenService } from '../auth/token.service.js';
import { NotificationService } from '../notification/notification.service.js';
import { RevalidateService } from '../portfolio/revalidate.service.js';
import { PrismaService } from '../prisma/prisma.service.js';

const DAY_MS = 24 * 60 * 60 * 1000;
export const PAGE_SIZE = 20;

export const ADMIN_MSG = {
  userNotFound: 'Không tìm thấy người dùng',
  portfolioNotFound: 'Không tìm thấy portfolio',
  self: 'Không thể khóa chính tài khoản của bạn',
  otherAdmin: 'Không thể khóa tài khoản quản trị viên khác',
  deleted: 'Tài khoản này đã bị xóa',
  alreadyHidden: 'Portfolio đã bị ẩn',
  notHidden: 'Portfolio không bị ẩn',
} as const;

/** Start of today in Vietnam time (UTC+7, no DST) as a UTC instant. */
function vnTodayStart(now: number): Date {
  const day = new Date(now + 7 * 3600_000).toISOString().slice(0, 10);
  return new Date(`${day}T00:00:00+07:00`);
}

@Injectable()
export class AdminService {
  private readonly logger = new Logger('Admin');

  constructor(
    @Inject(PrismaService) private readonly prisma: PrismaService,
    @Inject(TokenService) private readonly tokens: TokenService,
    @Inject(RevalidateService) private readonly revalidator: RevalidateService,
    @Inject(NotificationService) private readonly notifications: NotificationService,
  ) {}

  async stats(now = Date.now()): Promise<AdminStats> {
    const since7 = new Date(now - 7 * DAY_MS);
    const since30 = new Date(now - 30 * DAY_MS);
    const today = vnTodayStart(now);
    const [byStatus, newUsers, byPortfolioStatus, publicCount, cvs, views7, views30, aiToday, aiFailed] = await Promise.all([
      this.prisma.user.groupBy({ by: ['status'], _count: { _all: true } }),
      this.prisma.user.count({ where: { createdAt: { gte: since7 }, deletedAt: null } }),
      this.prisma.portfolio.groupBy({ by: ['status'], _count: { _all: true } }),
      this.prisma.portfolio.count({ where: { isPublic: true, status: 'published' } }),
      this.prisma.cv.count(),
      this.prisma.viewLog.count({ where: { viewedAt: { gte: since7 } } }),
      this.prisma.viewLog.count({ where: { viewedAt: { gte: since30 } } }),
      this.prisma.aiGeneration.count({ where: { createdAt: { gte: today } } }),
      this.prisma.aiGeneration.count({ where: { createdAt: { gte: today }, status: 'failed' } }),
    ]);
    const u = Object.fromEntries(byStatus.map((r) => [r.status, r._count._all])) as Record<string, number>;
    const p = Object.fromEntries(byPortfolioStatus.map((r) => [r.status, r._count._all])) as Record<string, number>;
    return {
      users: {
        total: Object.values(u).reduce((a, b) => a + b, 0),
        active: u.active ?? 0,
        unverified: u.unverified ?? 0,
        locked: u.locked ?? 0,
        deleted: u.deleted ?? 0,
        newLast7Days: newUsers,
      },
      portfolios: { total: Object.values(p).reduce((a, b) => a + b, 0), published: p.published ?? 0, public: publicCount, hidden: p.hidden ?? 0 },
      cvs,
      views: { last7Days: views7, last30Days: views30 },
      ai: { today: aiToday, failedToday: aiFailed },
    };
  }

  async users(q: string | undefined, page: number): Promise<Page<AdminUserRow>> {
    const where: Prisma.UserWhereInput = q
      ? { OR: [{ email: { contains: q, mode: 'insensitive' } }, { fullName: { contains: q, mode: 'insensitive' } }, { githubProfile: { login: { contains: q, mode: 'insensitive' } } }] }
      : {};
    const [rows, total] = await Promise.all([
      this.prisma.user.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        skip: (page - 1) * PAGE_SIZE,
        take: PAGE_SIZE,
        select: { id: true, fullName: true, email: true, role: true, status: true, createdAt: true, githubProfile: { select: { login: true } }, _count: { select: { portfolios: true } } },
      }),
      this.prisma.user.count({ where }),
    ]);
    return {
      items: rows.map((r) => ({
        id: r.id,
        fullName: r.fullName,
        email: r.email,
        role: r.role,
        status: r.status,
        githubLogin: r.githubProfile?.login ?? null,
        portfolios: r._count.portfolios,
        createdAt: r.createdAt.toISOString(),
      })),
      total,
      page,
      pageSize: PAGE_SIZE,
    };
  }

  async portfolios(q: string | undefined, page: number, onlyHidden: boolean): Promise<Page<AdminPortfolioRow>> {
    const where: Prisma.PortfolioWhereInput = {
      ...(onlyHidden ? { status: 'hidden' } : { OR: [{ status: 'hidden' }, { publishedAt: { not: null } }] }),
      ...(q ? { AND: [{ OR: [{ slug: { contains: q, mode: 'insensitive' } }, { title: { contains: q, mode: 'insensitive' } }, { user: { email: { contains: q, mode: 'insensitive' } } }] }] } : {}),
    };
    const [rows, total] = await Promise.all([
      this.prisma.portfolio.findMany({
        where,
        orderBy: { updatedAt: 'desc' },
        skip: (page - 1) * PAGE_SIZE,
        take: PAGE_SIZE,
        include: { user: { select: { id: true, fullName: true, email: true } } },
      }),
      this.prisma.portfolio.count({ where }),
    ]);
    return {
      items: rows.map((r) => ({
        id: r.id,
        slug: r.slug,
        title: r.title,
        status: r.status,
        isPublic: r.isPublic,
        viewCount: r.viewCount,
        hiddenReason: r.hiddenReason,
        owner: r.user,
        publishedAt: r.publishedAt?.toISOString() ?? null,
        updatedAt: r.updatedAt.toISOString(),
      })),
      total,
      page,
      pageSize: PAGE_SIZE,
    };
  }

  async log(page: number): Promise<Page<ModerationLogRow>> {
    const [rows, total] = await Promise.all([
      this.prisma.moderationLog.findMany({ orderBy: { createdAt: 'desc' }, skip: (page - 1) * PAGE_SIZE, take: PAGE_SIZE, include: { admin: { select: { fullName: true } } } }),
      this.prisma.moderationLog.count(),
    ]);
    return {
      items: rows.map((r) => ({
        id: r.id,
        action: r.action,
        admin: r.admin?.fullName ?? null,
        targetType: r.targetType === 'user' || r.targetType === 'template' ? r.targetType : 'portfolio',
        targetId: r.targetId,
        targetLabel: r.targetLabel,
        reason: r.reason,
        createdAt: r.createdAt.toISOString(),
      })),
      total,
      page,
      pageSize: PAGE_SIZE,
    };
  }

  /** FR-ADM: hide a violating portfolio with a reason; the owner is told why. */
  async hidePortfolio(adminId: string, id: string, reason: string): Promise<AdminPortfolioRow> {
    const p = await this.prisma.portfolio.findUnique({ where: { id }, select: { id: true, slug: true, title: true, status: true, isPublic: true, userId: true, updatedAt: true } });
    if (!p) throw new NotFoundException(ADMIN_MSG.portfolioNotFound);
    if (p.status === 'hidden') throw new ConflictException(ADMIN_MSG.alreadyHidden);
    // updatedAt is kept so the owner's open editor does not see a false 409 conflict.
    await this.prisma.$transaction([
      this.prisma.portfolio.update({ where: { id }, data: { status: 'hidden', isPublic: false, hiddenReason: reason, updatedAt: p.updatedAt } }),
      this.prisma.moderationLog.create({ data: { adminId, action: 'hide_portfolio', targetType: 'portfolio', targetId: id, targetLabel: p.slug, reason } }),
    ]);
    if (p.isPublic) void this.revalidator.revalidate([p.slug]);
    await this.notifications.notify(p.userId, {
      kind: 'portfolio_hidden',
      title: `Portfolio "${p.title}" đã bị ẩn`,
      body: `Quản trị viên đã ẩn portfolio của bạn. Lý do: ${reason}`,
      link: `/workspace/portfolio/${id}`,
    });
    this.logger.log(`portfolio ${id} hidden by ${adminId}`);
    return this.portfolioRow(id);
  }

  /** Lifts the hide. The portfolio stays private until the owner publishes it again. */
  async restorePortfolio(adminId: string, id: string): Promise<AdminPortfolioRow> {
    const p = await this.prisma.portfolio.findUnique({ where: { id }, select: { id: true, slug: true, title: true, status: true, publishedAt: true, userId: true, updatedAt: true } });
    if (!p) throw new NotFoundException(ADMIN_MSG.portfolioNotFound);
    if (p.status !== 'hidden') throw new ConflictException(ADMIN_MSG.notHidden);
    await this.prisma.$transaction([
      this.prisma.portfolio.update({ where: { id }, data: { status: p.publishedAt ? 'published' : 'draft', hiddenReason: null, updatedAt: p.updatedAt } }),
      this.prisma.moderationLog.create({ data: { adminId, action: 'restore_portfolio', targetType: 'portfolio', targetId: id, targetLabel: p.slug } }),
    ]);
    await this.notifications.notify(p.userId, {
      kind: 'portfolio_restored',
      title: `Portfolio "${p.title}" đã được bỏ ẩn`,
      body: 'Bạn có thể bật công khai hoặc xuất bản lại portfolio.',
      link: `/workspace/portfolio/${id}`,
    });
    return this.portfolioRow(id);
  }

  /** Locks (or unlocks) a user: no sign-in, sessions revoked, public pages go 404. */
  async setLocked(adminId: string, id: string, locked: boolean, reason?: string): Promise<AdminUserRow> {
    if (id === adminId) throw new BadRequestException(ADMIN_MSG.self);
    const user = await this.prisma.user.findUnique({ where: { id }, select: { id: true, email: true, role: true, status: true, deletedAt: true } });
    if (!user) throw new NotFoundException(ADMIN_MSG.userNotFound);
    if (user.deletedAt || user.status === 'deleted') throw new BadRequestException(ADMIN_MSG.deleted);
    if (user.role === 'admin') throw new BadRequestException(ADMIN_MSG.otherAdmin);
    if (locked && !reason) throw new BadRequestException('Vui lòng nhập lý do khóa tài khoản');
    const isLocked = user.status === 'locked';
    if (locked !== isLocked) {
      await this.prisma.$transaction([
        this.prisma.user.update({ where: { id }, data: { status: locked ? 'locked' : 'active' } }),
        this.prisma.moderationLog.create({ data: { adminId, action: locked ? 'lock_user' : 'unlock_user', targetType: 'user', targetId: id, targetLabel: user.email, reason: reason ?? null } }),
      ]);
      if (locked) await this.tokens.revokeAllForUser(id);
      const slugs = await this.prisma.portfolio.findMany({ where: { userId: id, isPublic: true, status: 'published' }, select: { slug: true } });
      if (slugs.length > 0) void this.revalidator.revalidate(slugs.map((s) => s.slug));
      this.logger.log(`user ${id} ${locked ? 'locked' : 'unlocked'} by ${adminId}`);
    }
    return this.userRow(id);
  }

  private async userRow(id: string): Promise<AdminUserRow> {
    const r = await this.prisma.user.findUniqueOrThrow({
      where: { id },
      select: { id: true, fullName: true, email: true, role: true, status: true, createdAt: true, githubProfile: { select: { login: true } }, _count: { select: { portfolios: true } } },
    });
    return {
      id: r.id,
      fullName: r.fullName,
      email: r.email,
      role: r.role,
      status: r.status,
      githubLogin: r.githubProfile?.login ?? null,
      portfolios: r._count.portfolios,
      createdAt: r.createdAt.toISOString(),
    };
  }

  private async portfolioRow(id: string): Promise<AdminPortfolioRow> {
    const r = await this.prisma.portfolio.findUniqueOrThrow({ where: { id }, include: { user: { select: { id: true, fullName: true, email: true } } } });
    return {
      id: r.id,
      slug: r.slug,
      title: r.title,
      status: r.status,
      isPublic: r.isPublic,
      viewCount: r.viewCount,
      hiddenReason: r.hiddenReason,
      owner: r.user,
      publishedAt: r.publishedAt?.toISOString() ?? null,
      updatedAt: r.updatedAt.toISOString(),
    };
  }
}
