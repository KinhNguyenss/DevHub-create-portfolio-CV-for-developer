import { Body, Controller, Delete, Get, HttpCode, Inject, NotFoundException, Param, ParseUUIDPipe, Patch, Post, Put, Query, UseGuards } from '@nestjs/common';
import { SkipThrottle, Throttle } from '@nestjs/throttler';
import {
  createPortfolioSchema,
  publicVisibilitySchema,
  reorderSectionsSchema,
  SECTION_TYPES,
  updatePortfolioSchema,
  updateSectionSchema,
  type PortfolioDto,
  type PortfolioSectionDto,
  type PortfolioSummaryDto,
  type PublicPortfolio,
  type SectionType,
  type SlugCheck,
} from '@devhub/shared-types';
import { CurrentUser, JwtAuthGuard, type Principal } from '../auth/jwt-auth.guard.js';
import { parseBody } from '../common/validate.js';
import { MSG, PortfolioService } from './portfolio.service.js';

const portfolioId = new ParseUUIDPipe({ exceptionFactory: () => new NotFoundException(MSG.notFound) });

function sectionType(raw: string): SectionType {
  if (!(SECTION_TYPES as readonly string[]).includes(raw)) throw new NotFoundException(MSG.notFound);
  return raw as SectionType;
}

@UseGuards(JwtAuthGuard)
@Controller('portfolios')
export class PortfolioController {
  constructor(@Inject(PortfolioService) private readonly portfolios: PortfolioService) {}

  @Get()
  list(@CurrentUser() user: Principal): Promise<PortfolioSummaryDto[]> {
    return this.portfolios.list(user.id);
  }

  @Get('slug-check')
  slugCheck(@Query('slug') slug = '', @Query('exclude') exclude?: string): Promise<SlugCheck> {
    return this.portfolios.checkSlug(String(slug).slice(0, 200), exclude && /^[0-9a-f-]{36}$/i.test(exclude) ? exclude : undefined);
  }

  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  @Post()
  create(@CurrentUser() user: Principal, @Body() body: unknown): Promise<PortfolioDto> {
    return this.portfolios.create(user.id, parseBody(createPortfolioSchema, body));
  }

  @Get(':id')
  get(@CurrentUser() user: Principal, @Param('id', portfolioId) id: string): Promise<PortfolioDto> {
    return this.portfolios.get(user.id, id);
  }

  @Patch(':id')
  update(@CurrentUser() user: Principal, @Param('id', portfolioId) id: string, @Body() body: unknown): Promise<PortfolioDto> {
    return this.portfolios.update(user.id, id, parseBody(updatePortfolioSchema, body));
  }

  @Delete(':id')
  @HttpCode(204)
  remove(@CurrentUser() user: Principal, @Param('id', portfolioId) id: string): Promise<void> {
    return this.portfolios.remove(user.id, id);
  }

  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  @Post(':id/duplicate')
  duplicate(@CurrentUser() user: Principal, @Param('id', portfolioId) id: string): Promise<PortfolioDto> {
    return this.portfolios.duplicate(user.id, id);
  }

  /** Auto-save target: one section at a time. */
  @Put(':id/sections/:type')
  updateSection(@CurrentUser() user: Principal, @Param('id', portfolioId) id: string, @Param('type') type: string, @Body() body: unknown): Promise<PortfolioSectionDto> {
    return this.portfolios.updateSection(user.id, id, sectionType(type), parseBody(updateSectionSchema, body));
  }

  @Put(':id/order')
  reorder(@CurrentUser() user: Principal, @Param('id', portfolioId) id: string, @Body() body: unknown): Promise<PortfolioDto> {
    return this.portfolios.reorder(user.id, id, parseBody(reorderSectionsSchema, body).order);
  }

  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  @Post(':id/publish')
  @HttpCode(200)
  publish(@CurrentUser() user: Principal, @Param('id', portfolioId) id: string): Promise<PortfolioDto> {
    return this.portfolios.publish(user.id, id);
  }

  @Patch(':id/visibility')
  visibility(@CurrentUser() user: Principal, @Param('id', portfolioId) id: string, @Body() body: unknown): Promise<PortfolioDto> {
    return this.portfolios.setPublic(user.id, id, parseBody(publicVisibilitySchema, body).isPublic);
  }
}

/** Read by the web app's /[slug] page (ISR). No auth, snapshot only. */
@Controller('public/portfolios')
export class PublicPortfolioController {
  constructor(@Inject(PortfolioService) private readonly portfolios: PortfolioService) {}

  @SkipThrottle()
  @Get(':slug')
  bySlug(@Param('slug') slug: string): Promise<PublicPortfolio> {
    return this.portfolios.publicBySlug(slug.slice(0, 200));
  }
}
