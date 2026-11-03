import { Inject, Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { AiQuota } from '@devhub/shared-types';
import type { Env } from '../config/env.js';
import { PrismaService } from '../prisma/prisma.service.js';

export function startOfUtcDay(now = new Date()): Date {
  return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
}

export type QuotaDecision = { allowed: true } | { allowed: false; reason: 'quota_user' | 'quota_global' };

/**
 * Counted from ai_generations (plan 11.3): every non-cached generation today
 * uses one unit. Cache hits are free. Over the limit the service switches to
 * the rules generator instead of failing.
 */
@Injectable()
export class AiQuotaService {
  constructor(
    @Inject(PrismaService) private readonly prisma: PrismaService,
    @Inject(ConfigService) private readonly config: ConfigService<Env, true>,
  ) {}

  private usedToday(userId?: string): Promise<number> {
    return this.prisma.aiGeneration.count({ where: { ...(userId ? { userId } : {}), createdAt: { gte: startOfUtcDay() }, status: { not: 'cached' } } });
  }

  async quota(userId: string): Promise<AiQuota> {
    return { used: await this.usedToday(userId), limit: this.config.get('AI_DAILY_LIMIT_PER_USER', { infer: true }) };
  }

  async check(userId: string): Promise<QuotaDecision> {
    if ((await this.usedToday(userId)) >= this.config.get('AI_DAILY_LIMIT_PER_USER', { infer: true })) return { allowed: false, reason: 'quota_user' };
    if ((await this.usedToday()) >= this.config.get('AI_GLOBAL_DAILY_BUDGET', { infer: true })) return { allowed: false, reason: 'quota_global' };
    return { allowed: true };
  }
}
