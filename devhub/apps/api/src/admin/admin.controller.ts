import { Body, Controller, Get, HttpCode, Inject, NotFoundException, Param, ParseUUIDPipe, Patch, Post, Query, UseGuards } from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import {
  adminListQuerySchema,
  lockUserSchema,
  moderationReasonSchema,
  templateKeySchema,
  updateTemplateSchema,
  type AdminPortfolioRow,
  type AdminStats,
  type AdminUserRow,
  type ModerationLogRow,
  type Page,
  type TemplateDto,
} from '@devhub/shared-types';
import { CurrentUser, JwtAuthGuard, type Principal } from '../auth/jwt-auth.guard.js';
import { parseBody } from '../common/validate.js';
import { AdminGuard } from './admin.guard.js';
import { TemplateService, TEMPLATE_MSG } from '../template/template.service.js';
import { ADMIN_MSG, AdminService } from './admin.service.js';

const userId = new ParseUUIDPipe({ exceptionFactory: () => new NotFoundException(ADMIN_MSG.userNotFound) });
const portfolioId = new ParseUUIDPipe({ exceptionFactory: () => new NotFoundException(ADMIN_MSG.portfolioNotFound) });

@UseGuards(JwtAuthGuard, AdminGuard)
@Throttle({ default: { limit: 60, ttl: 60_000 } })
@Controller('admin')
export class AdminController {
  constructor(
    @Inject(AdminService) private readonly admin: AdminService,
    @Inject(TemplateService) private readonly templates: TemplateService,
  ) {}

  @Get('stats')
  stats(): Promise<AdminStats> {
    return this.admin.stats();
  }

  @Get('users')
  users(@Query() query: unknown): Promise<Page<AdminUserRow>> {
    const { q, page } = parseBody(adminListQuerySchema, query);
    return this.admin.users(q || undefined, page);
  }

  @Patch('users/:id/lock')
  lock(@CurrentUser() me: Principal, @Param('id', userId) id: string, @Body() body: unknown): Promise<AdminUserRow> {
    const { locked, reason } = parseBody(lockUserSchema, body);
    return this.admin.setLocked(me.id, id, locked, reason || undefined);
  }

  @Get('portfolios')
  portfolios(@Query() query: unknown, @Query('hidden') hidden?: string): Promise<Page<AdminPortfolioRow>> {
    const { q, page } = parseBody(adminListQuerySchema, { q: (query as Record<string, unknown>)?.q, page: (query as Record<string, unknown>)?.page });
    return this.admin.portfolios(q || undefined, page, hidden === '1');
  }

  @Post('portfolios/:id/hide')
  @HttpCode(200)
  hide(@CurrentUser() me: Principal, @Param('id', portfolioId) id: string, @Body() body: unknown): Promise<AdminPortfolioRow> {
    return this.admin.hidePortfolio(me.id, id, parseBody(moderationReasonSchema, body).reason);
  }

  @Post('portfolios/:id/restore')
  @HttpCode(200)
  restore(@CurrentUser() me: Principal, @Param('id', portfolioId) id: string): Promise<AdminPortfolioRow> {
    return this.admin.restorePortfolio(me.id, id);
  }

  /** FR-TPL-02: every template, hidden ones included. */
  @Get('templates')
  templateList(): Promise<TemplateDto[]> {
    return this.templates.listAll();
  }

  @Patch('templates/:key')
  updateTemplate(@CurrentUser() me: Principal, @Param('key') key: string, @Body() body: unknown): Promise<TemplateDto> {
    const parsed = templateKeySchema.safeParse(key);
    if (!parsed.success) throw new NotFoundException(TEMPLATE_MSG.notFound);
    return this.templates.update(me.id, parsed.data, parseBody(updateTemplateSchema, body));
  }

  @Get('log')
  log(@Query() query: unknown): Promise<Page<ModerationLogRow>> {
    return this.admin.log(parseBody(adminListQuerySchema, query).page);
  }
}
