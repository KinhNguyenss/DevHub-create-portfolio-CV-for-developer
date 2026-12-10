import { Inject, Injectable, Logger, NotFoundException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { ViewStatsDay, ViewStatsDto, ViewStatsRange } from '@devhub/shared-types';
import type { Env } from '../config/env.js';
import { PrismaService } from '../prisma/prisma.service.js';

const DAY_MS = 24 * 60 * 60 * 1000;
/** Vietnam has no DST, so a fixed +07:00 offset gives correct calendar days. */
const TZ_OFFSET_MS = 7 * 60 * 60 * 1000;
const PRUNE_EVERY_MS = 6 * 60 * 60 * 1000;
const BOT_UA = /bot|crawl|spider|slurp|preview|facebookexternalhit|headless|lighthouse/i;

/** "YYYY-MM-DD" of the Vietnam calendar day containing t. */
export function vnDate(t: number): string {
  return new Date(t + TZ_OFFSET_MS).toISOString().slice(0, 10);
}

/** Keeps only the referrer's host (no path or query, which may identify the viewer). */
export function referrerSource(referrer: string | undefined, ownHost: string | null): string {
  if (!referrer) return 'direct';
  try {
    const url = new URL(referrer);
    if (url.protocol !== 'http:' && url.protocol !== 'https:') return 'direct';
    const host = url.hostname.toLowerCase().replace(/^www\./, '').slice(0, 100);
    if (!host) return 'direct';
    return ownHost && host === ownHost ? 'devhub' : host;
  } catch {
    return 'direct';
  }
}

export function isBot(userAgent: string | undefined): boolean {
  return !userAgent || BOT_UA.test(userAgent);
}

/** Fills the days with no views so the chart has one bar per day, oldest first. */
export function fillDays(rows: Array<{ day: string; count: number }>, range: number, now: number): ViewStatsDay[] {
  const byDay = new Map(rows.map((r) => [r.day, r.count]));
  const out: ViewStatsDay[] = [];
  for (let i = range - 1; i >= 0; i--) {
    const date = vnDate(now - i * DAY_MS);
    out.push({ date, count: byDay.get(date) ?? 0 });
  }
  return out;
}

@Injectable()
export class AnalyticsService {
  private readonly logger = new Logger('Analytics');
  private readonly ownHost: string | null;
  private lastPrune = 0;

  constructor(
    @Inject(PrismaService) private readonly prisma: PrismaService,
    @Inject(ConfigService) private readonly config: ConfigService<Env, true>,
  ) {
    try {
      this.ownHost = new URL(config.get('FRONTEND_URL', { infer: true })).hostname.toLowerCase().replace(/^www\./, '');
    } catch {
      this.ownHost = null;
    }
  }

  /**
   * Counts one visit to a public portfolio. Silently ignores unknown or private
   * portfolios (no existence oracle), bots and the owner's own views.
   */
  async recordView(slug: string, opts: { viewerId?: string; referrer?: string; userAgent?: string }): Promise<void> {
    if (isBot(opts.userAgent)) return;
    const p = await this.prisma.portfolio.findUnique({
      where: { slug: slug.toLowerCase() },
      select: { id: true, userId: true, status: true, isPublic: true, user: { select: { status: true, deletedAt: true } } },
    });
    if (!p || p.status !== 'published' || !p.isPublic || p.user.status !== 'active' || p.user.deletedAt) return;
    if (opts.viewerId && opts.viewerId === p.userId) return;

    await this.prisma.$transaction([
      this.prisma.viewLog.create({ data: { portfolioId: p.id, source: referrerSource(opts.referrer, this.ownHost) } }),
      this.prisma.portfolio.update({ where: { id: p.id }, data: { viewCount: { increment: 1 } }, select: { id: true } }),
    ]);
    void this.pruneIfDue();
  }

  /** Deletes view rows past the retention window, at most every few hours. */
  async pruneIfDue(now = Date.now()): Promise<number> {
    if (now - this.lastPrune < PRUNE_EVERY_MS) return 0;
    this.lastPrune = now;
    const days = this.config.get('VIEW_LOG_RETENTION_DAYS', { infer: true });
    try {
      const { count } = await this.prisma.viewLog.deleteMany({ where: { viewedAt: { lt: new Date(now - days * DAY_MS) } } });
      if (count > 0) this.logger.log(`pruned ${count} old view rows`);
      return count;
    } catch (err) {
      this.logger.warn(`prune failed: ${err instanceof Error ? err.name : 'error'}`);
      return 0;
    }
  }

  async stats(userId: string, portfolioId: string, range: ViewStatsRange, now = Date.now()): Promise<ViewStatsDto> {
    const p = await this.prisma.portfolio.findFirst({ where: { id: portfolioId, userId }, select: { id: true, viewCount: true } });
    if (!p) throw new NotFoundException('Không tìm thấy portfolio');
    // Start of the oldest Vietnam day in the range, as a UTC instant.
    const since = new Date(Date.parse(`${vnDate(now - (range - 1) * DAY_MS)}T00:00:00+07:00`));

    // Grouped in JS rather than raw SQL: raw queries ignore the ?schema= of the connection URL.
    const [views, sources] = await Promise.all([
      this.prisma.viewLog.findMany({ where: { portfolioId: p.id, viewedAt: { gte: since } }, select: { viewedAt: true } }),
      this.prisma.viewLog.groupBy({
        by: ['source'],
        where: { portfolioId: p.id, viewedAt: { gte: since } },
        _count: { _all: true },
        orderBy: { _count: { source: 'desc' } },
        take: 5,
      }),
    ]);
    const perDay = new Map<string, number>();
    for (const v of views) {
      const day = vnDate(v.viewedAt.getTime());
      perDay.set(day, (perDay.get(day) ?? 0) + 1);
    }
    const rows = [...perDay].map(([day, count]) => ({ day, count }));
    const days = fillDays(rows, range, now);
    return {
      portfolioId: p.id,
      total: p.viewCount,
      rangeTotal: days.reduce((sum, d) => sum + d.count, 0),
      days,
      sources: sources.map((s) => ({ source: s.source, count: s._count._all })),
    };
  }
}
