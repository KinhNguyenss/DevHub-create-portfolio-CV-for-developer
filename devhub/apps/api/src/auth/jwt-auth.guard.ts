import { type CanActivate, createParamDecorator, type ExecutionContext, Inject, Injectable, UnauthorizedException } from '@nestjs/common';
import type { Request } from 'express';
import type { UserRole } from '@devhub/shared-types';
import { TokenService } from './token.service.js';

export interface Principal {
  id: string;
  role: UserRole;
}

type AuthedRequest = Request & { user?: Principal };

/** Requires "Authorization: Bearer <access token>"; puts { id, role } on req.user. */
@Injectable()
export class JwtAuthGuard implements CanActivate {
  constructor(@Inject(TokenService) private readonly tokens: TokenService) {}

  canActivate(ctx: ExecutionContext): boolean {
    const req = ctx.switchToHttp().getRequest<AuthedRequest>();
    const header = req.headers.authorization;
    if (!header?.startsWith('Bearer ')) throw new UnauthorizedException('Chưa đăng nhập');
    try {
      const payload = this.tokens.verifyAccess(header.slice(7).trim());
      req.user = { id: payload.sub, role: payload.role };
      return true;
    } catch {
      throw new UnauthorizedException('Phiên đăng nhập đã hết hạn');
    }
  }
}

export const CurrentUser = createParamDecorator((_: unknown, ctx: ExecutionContext): Principal => {
  const user = ctx.switchToHttp().getRequest<AuthedRequest>().user;
  if (!user) throw new UnauthorizedException('Chưa đăng nhập');
  return user;
});
