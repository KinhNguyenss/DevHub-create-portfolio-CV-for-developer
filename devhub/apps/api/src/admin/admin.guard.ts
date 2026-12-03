import { type CanActivate, type ExecutionContext, ForbiddenException, Inject, Injectable } from '@nestjs/common';
import type { Request } from 'express';
import type { Principal } from '../auth/jwt-auth.guard.js';
import { PrismaService } from '../prisma/prisma.service.js';

/**
 * Runs after JwtAuthGuard. The role in the token is only a hint: the database is
 * checked on every request so a demoted, locked or deleted admin loses access at once.
 */
@Injectable()
export class AdminGuard implements CanActivate {
  constructor(@Inject(PrismaService) private readonly prisma: PrismaService) {}

  async canActivate(ctx: ExecutionContext): Promise<boolean> {
    const user = ctx.switchToHttp().getRequest<Request & { user?: Principal }>().user;
    if (user?.role !== 'admin') throw new ForbiddenException('Bạn không có quyền quản trị');
    const row = await this.prisma.user.findUnique({ where: { id: user.id }, select: { role: true, status: true, deletedAt: true } });
    if (!row || row.role !== 'admin' || row.status !== 'active' || row.deletedAt) throw new ForbiddenException('Bạn không có quyền quản trị');
    return true;
  }
}
