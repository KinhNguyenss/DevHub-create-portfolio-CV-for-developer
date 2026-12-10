import { Body, Controller, Delete, Get, HttpCode, Inject, NotFoundException, Param, ParseUUIDPipe, Post, Put, UseGuards } from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import { createCvSchema, syncCvSchema, updateCvSchema, type CvDto, type CvSummaryDto } from '@devhub/shared-types';
import { CurrentUser, JwtAuthGuard, type Principal } from '../auth/jwt-auth.guard.js';
import { parseBody } from '../common/validate.js';
import { CvService, MSG } from './cv.service.js';

const cvId = new ParseUUIDPipe({ exceptionFactory: () => new NotFoundException(MSG.notFound) });

@UseGuards(JwtAuthGuard)
@Controller('cvs')
export class CvController {
  constructor(@Inject(CvService) private readonly cvs: CvService) {}

  @Get()
  list(@CurrentUser() user: Principal): Promise<CvSummaryDto[]> {
    return this.cvs.list(user.id);
  }

  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  @Post()
  create(@CurrentUser() user: Principal, @Body() body: unknown): Promise<CvDto> {
    return this.cvs.create(user.id, parseBody(createCvSchema, body));
  }

  @Get(':id')
  get(@CurrentUser() user: Principal, @Param('id', cvId) id: string): Promise<CvDto> {
    return this.cvs.get(user.id, id);
  }

  /** Auto-save target. */
  @Put(':id')
  update(@CurrentUser() user: Principal, @Param('id', cvId) id: string, @Body() body: unknown): Promise<CvDto> {
    return this.cvs.update(user.id, id, parseBody(updateCvSchema, body));
  }

  @Delete(':id')
  @HttpCode(204)
  remove(@CurrentUser() user: Principal, @Param('id', cvId) id: string): Promise<void> {
    return this.cvs.remove(user.id, id);
  }

  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  @Post(':id/duplicate')
  duplicate(@CurrentUser() user: Principal, @Param('id', cvId) id: string): Promise<CvDto> {
    return this.cvs.duplicate(user.id, id);
  }

  @Post(':id/sync')
  @HttpCode(200)
  sync(@CurrentUser() user: Principal, @Param('id', cvId) id: string, @Body() body: unknown): Promise<CvDto> {
    return this.cvs.sync(user.id, id, parseBody(syncCvSchema, body));
  }

  @Post(':id/exported')
  @HttpCode(200)
  exported(@CurrentUser() user: Principal, @Param('id', cvId) id: string): Promise<CvDto> {
    return this.cvs.markExported(user.id, id);
  }
}
