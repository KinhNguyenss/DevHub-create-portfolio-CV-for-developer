import { Body, Controller, Get, Headers, HttpCode, Inject, NotFoundException, Param, ParseUUIDPipe, Post, Query, UseGuards } from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import { recordViewSchema, VIEW_STATS_RANGES, type ViewStatsDto, type ViewStatsRange } from '@devhub/shared-types';
import { CurrentUser, JwtAuthGuard, type Principal } from '../auth/jwt-auth.guard.js';
import { TokenService } from '../auth/token.service.js';
import { parseBody } from '../common/validate.js';
import { AnalyticsService } from './analytics.service.js';

const portfolioId = new ParseUUIDPipe({ exceptionFactory: () => new NotFoundException('Không tìm thấy portfolio') });

@UseGuards(JwtAuthGuard)
@Controller('portfolios')
export class AnalyticsController {
  constructor(@Inject(AnalyticsService) private readonly analytics: AnalyticsService) {}

  @Get(':id/views')
  views(@CurrentUser() user: Principal, @Param('id', portfolioId) id: string, @Query('days') days?: string): Promise<ViewStatsDto> {
    const n = Number(days ?? 30);
    const range = ((VIEW_STATS_RANGES as readonly number[]).includes(n) ? n : 30) as ViewStatsRange;
    return this.analytics.stats(user.id, id, range);
  }
}

@Controller('public/portfolios')
export class PublicViewController {
  constructor(
    @Inject(AnalyticsService) private readonly analytics: AnalyticsService,
    @Inject(TokenService) private readonly tokens: TokenService,
  ) {}

  /** View beacon from the public page. Always 204, so it reveals nothing about the slug. */
  @Throttle({ default: { limit: 30, ttl: 60_000 } })
  @Post(':slug/views')
  @HttpCode(204)
  async record(
    @Param('slug') slug: string,
    @Body() body: unknown,
    @Headers('authorization') authorization?: string,
    @Headers('user-agent') userAgent?: string,
  ): Promise<void> {
    const { referrer } = parseBody(recordViewSchema, body ?? {});
    await this.analytics.recordView(slug.slice(0, 100), { viewerId: this.viewerId(authorization), referrer, userAgent });
  }

  /** Optional auth: the signed-in owner is recognised so their own views are not counted. */
  private viewerId(header: string | undefined): string | undefined {
    if (!header?.startsWith('Bearer ')) return undefined;
    try {
      return this.tokens.verifyAccess(header.slice(7).trim()).sub;
    } catch {
      return undefined;
    }
  }
}
