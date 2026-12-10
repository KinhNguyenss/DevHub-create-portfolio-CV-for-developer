import { Body, Controller, Get, HttpCode, Inject, Post, UseGuards } from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import { generateRequestSchema, type AiDraft, type AiQuota } from '@devhub/shared-types';
import { CurrentUser, JwtAuthGuard, type Principal } from '../auth/jwt-auth.guard.js';
import { parseBody } from '../common/validate.js';
import { AiQuotaService } from './ai-quota.service.js';
import { AiService } from './ai.service.js';

@UseGuards(JwtAuthGuard)
@Controller('ai')
export class AiController {
  constructor(
    @Inject(AiService) private readonly ai: AiService,
    @Inject(AiQuotaService) private readonly quota: AiQuotaService,
  ) {}

  /** Returns a draft for the user to review; nothing is written to the portfolio. */
  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  @Post('generate')
  @HttpCode(200)
  generate(@CurrentUser() user: Principal, @Body() body: unknown): Promise<AiDraft> {
    const { kind, language, fresh } = parseBody(generateRequestSchema, body);
    return this.ai.generate(user.id, kind, language, fresh);
  }

  @Get('quota')
  quotaFor(@CurrentUser() user: Principal): Promise<AiQuota> {
    return this.quota.quota(user.id);
  }
}
