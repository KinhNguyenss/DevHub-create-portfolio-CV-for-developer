import { Body, Controller, Delete, Get, HttpCode, Inject, Patch, Res, UseGuards } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Throttle } from '@nestjs/throttler';
import type { Response } from 'express';
import { type AuthUser, deleteAccountSchema, type DeleteAccountResult, updateProfileSchema } from '@devhub/shared-types';
import { REFRESH_COOKIE, REFRESH_COOKIE_PATH } from '../auth/auth.controller.js';
import { CurrentUser, JwtAuthGuard, type Principal } from '../auth/jwt-auth.guard.js';
import { parseBody } from '../common/validate.js';
import type { Env } from '../config/env.js';
import { AccountService } from './account.service.js';

@UseGuards(JwtAuthGuard)
@Controller('account')
export class AccountController {
  constructor(
    @Inject(AccountService) private readonly account: AccountService,
    @Inject(ConfigService) private readonly config: ConfigService<Env, true>,
  ) {}

  /** Download of all personal data (NFR-05). */
  @Throttle({ default: { limit: 5, ttl: 60_000 } })
  @Get('export')
  async export(@CurrentUser() user: Principal, @Res({ passthrough: true }) res: Response): Promise<Record<string, unknown>> {
    const data = await this.account.exportData(user.id);
    res.setHeader('Cache-Control', 'no-store');
    res.setHeader('Content-Disposition', `attachment; filename="devhub-data-${new Date().toISOString().slice(0, 10)}.json"`);
    return data;
  }

  @Patch('profile')
  updateProfile(@CurrentUser() user: Principal, @Body() body: unknown): Promise<AuthUser> {
    return this.account.updateProfile(user.id, parseBody(updateProfileSchema, body).fullName);
  }

  @Throttle({ default: { limit: 5, ttl: 60_000 } })
  @Delete()
  @HttpCode(200)
  async remove(@CurrentUser() user: Principal, @Body() body: unknown, @Res({ passthrough: true }) res: Response): Promise<DeleteAccountResult> {
    const result = await this.account.deleteAccount(user.id, parseBody(deleteAccountSchema, body));
    res.clearCookie(REFRESH_COOKIE, {
      httpOnly: true,
      secure: this.config.get('NODE_ENV', { infer: true }) === 'production',
      sameSite: 'strict',
      path: REFRESH_COOKIE_PATH,
    });
    return result;
  }
}
