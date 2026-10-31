import { randomUUID } from 'node:crypto';
import { Inject, Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import type { UserRole } from '@devhub/shared-types';
import { hmacSha256, randomToken } from '../common/crypto.js';
import type { Env } from '../config/env.js';
import { PrismaService } from '../prisma/prisma.service.js';

export const ACCESS_TTL_SECONDS = 15 * 60;
export const REFRESH_TTL_MS = 30 * 24 * 60 * 60 * 1000;
/** Two tabs refreshing at once: the loser gets a 401 but the family is not revoked. */
export const REUSE_GRACE_MS = 10_000;

export const LINK_TICKET_AUDIENCE = 'github-link';
export const LINK_TICKET_TTL_SECONDS = 5 * 60;

export interface AccessPayload {
  sub: string;
  role: UserRole;
}

@Injectable()
export class TokenService {
  constructor(
    @Inject(PrismaService) private readonly prisma: PrismaService,
    @Inject(JwtService) private readonly jwt: JwtService,
    @Inject(ConfigService) private readonly config: ConfigService<Env, true>,
  ) {}

  signAccess(user: { id: string; role: UserRole }): string {
    return this.jwt.sign({ sub: user.id, role: user.role } satisfies AccessPayload, { expiresIn: ACCESS_TTL_SECONDS });
  }

  /** Throws if the token is invalid or expired. */
  verifyAccess(token: string): AccessPayload {
    const payload = this.jwt.verify<AccessPayload & { exp: number; aud?: unknown }>(token, { algorithms: ['HS256'] });
    // Tickets share the signing key; their audience keeps them from working as access tokens.
    if (typeof payload.sub !== 'string' || payload.aud !== undefined) throw new Error('Invalid access token');
    return { sub: payload.sub, role: payload.role };
  }

  /** Short-lived ticket that lets a signed-in user attach GitHub to their account. */
  signLinkTicket(userId: string): string {
    return this.jwt.sign({ sub: userId }, { expiresIn: LINK_TICKET_TTL_SECONDS, audience: LINK_TICKET_AUDIENCE });
  }

  /** Returns the user id, or null if the ticket is invalid or expired. */
  verifyLinkTicket(ticket: string): string | null {
    try {
      const p = this.jwt.verify<{ sub?: unknown }>(ticket, { algorithms: ['HS256'], audience: LINK_TICKET_AUDIENCE });
      return typeof p.sub === 'string' ? p.sub : null;
    } catch {
      return null;
    }
  }

  /** Refresh tokens are opaque; only an HMAC (keyed by JWT_REFRESH_SECRET) is stored. */
  hashRefresh(token: string): string {
    return hmacSha256(this.config.get('JWT_REFRESH_SECRET', { infer: true }), token);
  }

  async issueRefresh(userId: string, familyId: string = randomUUID()): Promise<string> {
    const token = randomToken();
    await this.prisma.refreshToken.create({
      data: { userId, familyId, tokenHash: this.hashRefresh(token), expiresAt: new Date(Date.now() + REFRESH_TTL_MS) },
    });
    return token;
  }

  /**
   * Single-use rotation. Presenting a token that was already rotated (outside the
   * grace window) means it was copied: the whole family is revoked.
   */
  async rotateRefresh(token: string): Promise<{ userId: string; token: string } | null> {
    const row = await this.prisma.refreshToken.findUnique({ where: { tokenHash: this.hashRefresh(token) } });
    const now = Date.now();
    if (!row || row.revokedAt || row.expiresAt.getTime() <= now) return null;
    if (row.rotatedAt) {
      if (now - row.rotatedAt.getTime() > REUSE_GRACE_MS) await this.revokeFamily(row.familyId);
      return null;
    }
    const claimed = await this.prisma.refreshToken.updateMany({ where: { id: row.id, rotatedAt: null }, data: { rotatedAt: new Date(now) } });
    if (claimed.count === 0) return null;
    return { userId: row.userId, token: await this.issueRefresh(row.userId, row.familyId) };
  }

  async revokeByToken(token: string): Promise<void> {
    const row = await this.prisma.refreshToken.findUnique({ where: { tokenHash: this.hashRefresh(token) }, select: { familyId: true } });
    if (row) await this.revokeFamily(row.familyId);
  }

  async revokeFamily(familyId: string): Promise<void> {
    await this.prisma.refreshToken.updateMany({ where: { familyId, revokedAt: null }, data: { revokedAt: new Date() } });
  }

  async revokeAllForUser(userId: string): Promise<void> {
    await this.prisma.refreshToken.updateMany({ where: { userId, revokedAt: null }, data: { revokedAt: new Date() } });
  }
}
