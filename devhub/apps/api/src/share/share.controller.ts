import { Body, Controller, Delete, Get, HttpCode, Inject, Param, Post, Query, UseGuards } from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import { createShareLinkSchema, type ResolvedShareLink, type ShareLinkDto } from '@devhub/shared-types';
import { CurrentUser, JwtAuthGuard, type Principal } from '../auth/jwt-auth.guard.js';
import { parseBody } from '../common/validate.js';
import { ShareService } from './share.service.js';

@UseGuards(JwtAuthGuard)
@Controller('share-links')
export class ShareController {
  constructor(@Inject(ShareService) private readonly share: ShareService) {}

  /** The current link for ?portfolioId= or ?cvId=. Wrapped so "no link" is a real JSON value, not an empty body. */
  @Get()
  async get(@CurrentUser() user: Principal, @Query() query: unknown): Promise<{ link: ShareLinkDto | null }> {
    return { link: await this.share.get(user.id, parseBody(createShareLinkSchema, query)) };
  }

  @Throttle({ default: { limit: 20, ttl: 60_000 } })
  @Post()
  @HttpCode(200)
  create(@CurrentUser() user: Principal, @Body() body: unknown): Promise<ShareLinkDto> {
    return this.share.getOrCreate(user.id, parseBody(createShareLinkSchema, body));
  }

  @Delete(':code')
  @HttpCode(204)
  revoke(@CurrentUser() user: Principal, @Param('code') code: string): Promise<void> {
    return this.share.revoke(user.id, code.slice(0, 12));
  }
}

@Controller('public/s')
export class PublicShareController {
  constructor(@Inject(ShareService) private readonly share: ShareService) {}

  @Throttle({ default: { limit: 60, ttl: 60_000 } })
  @Get(':code')
  resolve(@Param('code') code: string): Promise<ResolvedShareLink> {
    return this.share.resolve(code.slice(0, 12));
  }
}
