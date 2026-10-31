import { Body, Controller, Get, HttpCode, Inject, NotFoundException, Param, ParseUUIDPipe, Patch, Post, UseGuards } from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import { updateRepoSchema, type GithubOverview, type GithubRepoDto } from '@devhub/shared-types';
import { CurrentUser, JwtAuthGuard, type Principal } from '../auth/jwt-auth.guard.js';
import { parseBody } from '../common/validate.js';
import { GithubService, MSG } from './github.service.js';

const repoId = new ParseUUIDPipe({ exceptionFactory: () => new NotFoundException(MSG.repoNotFound) });

@UseGuards(JwtAuthGuard)
@Controller('github')
export class GithubController {
  constructor(@Inject(GithubService) private readonly github: GithubService) {}

  @Get()
  overview(@CurrentUser() user: Principal): Promise<GithubOverview> {
    return this.github.overview(user.id);
  }

  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  @Post('sync')
  @HttpCode(200)
  sync(@CurrentUser() user: Principal): Promise<GithubOverview> {
    return this.github.sync(user.id);
  }

  @Patch('repos/:id')
  updateRepo(@CurrentUser() user: Principal, @Param('id', repoId) id: string, @Body() body: unknown): Promise<GithubRepoDto> {
    return this.github.updateRepo(user.id, id, parseBody(updateRepoSchema, body));
  }
}
