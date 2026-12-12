import { ForbiddenException, Inject, Injectable, Logger, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { AuthTokenPurpose, GithubProfile, User } from '@prisma/client';
import bcrypt from 'bcryptjs';
import type { AuthSession, AuthUser, LoginRequest, RegisterRequest } from '@devhub/shared-types';
import { encryptSecret, randomToken, sha256 } from '../common/crypto.js';
import { frontendOrigin } from '../common/frontend.js';
import type { Env } from '../config/env.js';
import { MailService } from '../mail/mail.service.js';
import { resetPasswordMail, verifyEmailMail, welcomeMail } from '../mail/templates.js';
import { NotificationService } from '../notification/notification.service.js';
import { PrismaService } from '../prisma/prisma.service.js';
import type { GithubIdentity } from './github-oauth.service.js';
import type { GoogleIdentity } from './google-oauth.service.js';
import { ACCESS_TTL_SECONDS, TokenService } from './token.service.js';

export const MAX_FAILED_LOGINS = 5;
export const LOCK_MS = 15 * 60 * 1000;
export const VERIFY_TTL_MS = 24 * 60 * 60 * 1000;
export const RESET_TTL_MS = 60 * 60 * 1000;

export const MSG = {
  registered: 'Đăng ký thành công. Vui lòng kiểm tra email để xác thực tài khoản.',
  verificationSent: 'Nếu email tồn tại và chưa xác thực, chúng tôi đã gửi lại liên kết xác thực.',
  verified: 'Email đã được xác thực. Bạn có thể đăng nhập.',
  resetSent: 'Nếu email tồn tại, chúng tôi đã gửi liên kết đặt lại mật khẩu.',
  resetDone: 'Mật khẩu đã được đặt lại. Vui lòng đăng nhập.',
  badCredentials: 'Email hoặc mật khẩu không đúng',
  locked: 'Tài khoản tạm khóa 15 phút do đăng nhập sai nhiều lần',
  unverified: 'Vui lòng xác thực email trước khi đăng nhập',
  badLink: 'Liên kết không hợp lệ hoặc đã hết hạn',
  sessionExpired: 'Phiên đăng nhập đã hết hạn',
  lockedByAdmin: 'Tài khoản đã bị quản trị viên khóa. Vui lòng liên hệ hỗ trợ.',
} as const;

/** Google sign-in refused for a reason the user can act on; code goes in the redirect URL. */
export class GoogleSignInError extends ForbiddenException {
  constructor(
    readonly code: 'google_email' | 'google_taken' | 'google_deleted' | 'google_locked',
    message: string,
  ) {
    super(message);
  }
}

/** GitHub sign-in refused for a reason the user can act on; code goes in the redirect URL. */
export class GithubSignInError extends ForbiddenException {
  constructor(
    readonly code: 'github_email' | 'github_taken' | 'github_deleted' | 'github_locked',
    message: string,
  ) {
    super(message);
  }
}

export interface IssuedSession {
  session: AuthSession;
  refreshToken: string;
}

type UserWithGithub = User & { githubProfile: Pick<GithubProfile, 'login'> | null };

export function toAuthUser(user: UserWithGithub): AuthUser {
  return {
    id: user.id,
    fullName: user.fullName,
    email: user.email,
    avatarUrl: user.avatarUrl,
    role: user.role,
    githubLogin: user.githubProfile?.login ?? null,
  };
}

@Injectable()
export class AuthService {
  private readonly logger = new Logger('Auth');
  private readonly bcryptCost: number;
  /** Compared against when the email is unknown so response time does not reveal it. */
  private readonly dummyHash: string;

  constructor(
    @Inject(PrismaService) private readonly prisma: PrismaService,
    @Inject(TokenService) private readonly tokens: TokenService,
    @Inject(MailService) private readonly mail: MailService,
    @Inject(NotificationService) private readonly notifications: NotificationService,
    @Inject(ConfigService) private readonly config: ConfigService<Env, true>,
  ) {
    this.bcryptCost = config.get('NODE_ENV', { infer: true }) === 'test' ? 4 : 12;
    this.dummyHash = bcrypt.hashSync(randomToken(), this.bcryptCost);
  }

  private link(path: string, token: string): string {
    return `${frontendOrigin(this.config.get('FRONTEND_URL', { infer: true }))}${path}?token=${token}`;
  }

  private async createOneTimeToken(userId: string, purpose: AuthTokenPurpose, ttlMs: number): Promise<string> {
    const token = randomToken();
    await this.prisma.$transaction([
      // Only the newest link of each kind works.
      this.prisma.authToken.updateMany({ where: { userId, purpose, usedAt: null }, data: { usedAt: new Date() } }),
      this.prisma.authToken.create({ data: { userId, purpose, tokenHash: sha256(token), expiresAt: new Date(Date.now() + ttlMs) } }),
    ]);
    return token;
  }

  /** Marks the token used and returns its user id, or throws if invalid/expired/used. */
  private async consumeOneTimeToken(token: string, purpose: AuthTokenPurpose): Promise<string> {
    const row = await this.prisma.authToken.findUnique({ where: { tokenHash: sha256(token) } });
    if (!row || row.purpose !== purpose || row.usedAt || row.expiresAt.getTime() <= Date.now()) throw new ForbiddenException(MSG.badLink);
    const claimed = await this.prisma.authToken.updateMany({ where: { id: row.id, usedAt: null }, data: { usedAt: new Date() } });
    if (claimed.count === 0) throw new ForbiddenException(MSG.badLink);
    return row.userId;
  }

  private async sendVerification(user: Pick<User, 'id' | 'email' | 'fullName'>): Promise<void> {
    const token = await this.createOneTimeToken(user.id, 'verify_email', VERIFY_TTL_MS);
    await this.mail.send(verifyEmailMail(user.email, user.fullName, this.link('/verify-email', token)));
  }

  // The response is identical whether or not the email is taken (no account enumeration).
  async register(input: RegisterRequest): Promise<string> {
    const existing = await this.prisma.user.findUnique({ where: { email: input.email } });
    if (existing) {
      if (existing.status === 'unverified' && !existing.deletedAt) await this.sendVerification(existing);
      return MSG.registered;
    }
    const passwordHash = await bcrypt.hash(input.password, this.bcryptCost);
    const user = await this.prisma.user
      .create({ data: { fullName: input.name, email: input.email, passwordHash, authProvider: 'local' } })
      .catch((err: { code?: string }) => {
        if (err.code === 'P2002') return null; // registered concurrently
        throw err;
      });
    if (user) await this.sendVerification(user);
    return MSG.registered;
  }

  async resendVerification(email: string): Promise<string> {
    const user = await this.prisma.user.findUnique({ where: { email } });
    if (user && user.status === 'unverified' && !user.deletedAt) await this.sendVerification(user);
    return MSG.verificationSent;
  }

  async verifyEmail(token: string): Promise<string> {
    const userId = await this.consumeOneTimeToken(token, 'verify_email');
    const { count } = await this.prisma.user.updateMany({ where: { id: userId, status: 'unverified' }, data: { status: 'active' } });
    if (count === 1) void this.welcome(userId);
    return MSG.verified;
  }

  async login(input: LoginRequest): Promise<IssuedSession> {
    const user = await this.prisma.user.findUnique({ where: { email: input.email }, include: { githubProfile: { select: { login: true } } } });
    if (!user || !user.passwordHash || user.deletedAt) {
      await bcrypt.compare(input.password, this.dummyHash);
      throw new UnauthorizedException(MSG.badCredentials);
    }
    if (user.lockedUntil && user.lockedUntil.getTime() > Date.now()) throw new ForbiddenException(MSG.locked);

    if (!(await bcrypt.compare(input.password, user.passwordHash))) {
      const failed = user.failedLoginCount + 1;
      const lock = failed >= MAX_FAILED_LOGINS;
      await this.prisma.user.update({
        where: { id: user.id },
        data: lock ? { failedLoginCount: 0, lockedUntil: new Date(Date.now() + LOCK_MS) } : { failedLoginCount: failed },
      });
      if (lock) this.logger.warn(`Account locked after ${MAX_FAILED_LOGINS} failed logins: ${user.id}`);
      throw lock ? new ForbiddenException(MSG.locked) : new UnauthorizedException(MSG.badCredentials);
    }
    // Checked only after the password matched, so it reveals nothing to a guesser.
    if (user.status === 'unverified') throw new ForbiddenException(MSG.unverified);
    if (user.status === 'locked') throw new ForbiddenException(MSG.lockedByAdmin);

    if (user.failedLoginCount > 0 || user.lockedUntil) {
      await this.prisma.user.update({ where: { id: user.id }, data: { failedLoginCount: 0, lockedUntil: null } });
    }
    return this.issueSession(user);
  }

  async refresh(refreshToken: string): Promise<IssuedSession> {
    const rotated = await this.tokens.rotateRefresh(refreshToken);
    if (!rotated) throw new UnauthorizedException(MSG.sessionExpired);
    const user = await this.prisma.user.findUnique({ where: { id: rotated.userId }, include: { githubProfile: { select: { login: true } } } });
    if (!user || user.deletedAt || user.status === 'locked') {
      await this.tokens.revokeAllForUser(rotated.userId);
      throw new UnauthorizedException(MSG.sessionExpired);
    }
    return { session: this.sessionFor(user), refreshToken: rotated.token };
  }

  async logout(refreshToken: string | undefined): Promise<void> {
    if (refreshToken) await this.tokens.revokeByToken(refreshToken);
  }

  async forgotPassword(email: string): Promise<string> {
    const user = await this.prisma.user.findUnique({ where: { email } });
    if (user && !user.deletedAt) {
      const token = await this.createOneTimeToken(user.id, 'reset_password', RESET_TTL_MS);
      await this.mail.send(resetPasswordMail(user.email, user.fullName, this.link('/reset-password', token)));
    }
    return MSG.resetSent;
  }

  async resetPassword(token: string, password: string): Promise<string> {
    const userId = await this.consumeOneTimeToken(token, 'reset_password');
    const passwordHash = await bcrypt.hash(password, this.bcryptCost);
    await this.prisma.user.update({ where: { id: userId }, data: { passwordHash, failedLoginCount: 0, lockedUntil: null } });
    // Following the emailed link also proves the address, so verify it too (an admin lock stays).
    const { count } = await this.prisma.user.updateMany({ where: { id: userId, status: 'unverified' }, data: { status: 'active' } });
    if (count === 1) void this.welcome(userId);
    await this.tokens.revokeAllForUser(userId);
    return MSG.resetDone;
  }

  async me(userId: string): Promise<AuthUser> {
    const user = await this.prisma.user.findUnique({ where: { id: userId }, include: { githubProfile: { select: { login: true } } } });
    if (!user || user.deletedAt) throw new UnauthorizedException(MSG.sessionExpired);
    return toAuthUser(user);
  }

  /**
   * Signs in with GitHub. With linkUserId (a signed-in user connecting GitHub),
   * attaches the profile to that account. Otherwise links by GitHub id, then by
   * GitHub's verified primary email (an existing local account gets linked and
   * verified), else creates a new account.
   */
  async loginWithGithub(identity: GithubIdentity, linkUserId?: string): Promise<IssuedSession> {
    const key = this.config.get('TOKEN_ENCRYPTION_KEY', { infer: true });
    const profileData = {
      githubId: identity.githubId,
      login: identity.login,
      name: identity.name,
      bio: identity.bio,
      avatarUrl: identity.avatarUrl,
      htmlUrl: identity.htmlUrl,
      publicRepos: identity.publicRepos,
      followers: identity.followers,
      accessTokenEnc: encryptSecret(identity.accessToken, key),
      tokenScope: identity.scope,
    };

    const linked = await this.prisma.githubProfile.findUnique({ where: { githubId: identity.githubId }, select: { userId: true } });
    let userId = linked?.userId;
    if (linkUserId) {
      if (linked && linked.userId !== linkUserId) throw new GithubSignInError('github_taken', 'Tài khoản GitHub này đã liên kết với một tài khoản DevHub khác');
      const target = await this.prisma.user.findUnique({ where: { id: linkUserId }, include: { githubProfile: { select: { githubId: true } } } });
      if (!target || target.deletedAt) throw new GithubSignInError('github_deleted', 'Tài khoản đã bị xóa');
      if (target.githubProfile && target.githubProfile.githubId !== identity.githubId) {
        throw new GithubSignInError('github_taken', 'Tài khoản DevHub này đã liên kết với một tài khoản GitHub khác');
      }
      userId = linkUserId;
      await this.prisma.githubProfile.upsert({ where: { userId }, create: { ...profileData, userId }, update: profileData });
      if (!target.avatarUrl && identity.avatarUrl) await this.prisma.user.update({ where: { id: userId }, data: { avatarUrl: identity.avatarUrl } });
    } else if (userId) {
      await this.prisma.githubProfile.update({ where: { githubId: identity.githubId }, data: profileData });
    } else {
      if (!identity.verifiedEmail) throw new GithubSignInError('github_email', 'Tài khoản GitHub cần có email chính đã xác thực');
      const byEmail = await this.prisma.user.findUnique({ where: { email: identity.verifiedEmail }, include: { githubProfile: true } });
      if (byEmail?.githubProfile) throw new GithubSignInError('github_taken', 'Email này đã liên kết với một tài khoản GitHub khác');
      if (byEmail) {
        userId = byEmail.id;
        await this.prisma.$transaction([
          this.prisma.githubProfile.create({ data: { ...profileData, userId } }),
          this.prisma.user.update({
            where: { id: userId },
            data: { status: byEmail.status === 'unverified' ? 'active' : undefined, avatarUrl: byEmail.avatarUrl ?? identity.avatarUrl },
          }),
        ]);
      } else {
        const created = await this.prisma.user.create({
          data: {
            fullName: (identity.name ?? identity.login).slice(0, 100),
            email: identity.verifiedEmail,
            authProvider: 'github',
            status: 'active',
            avatarUrl: identity.avatarUrl,
            githubProfile: { create: profileData },
          },
        });
        userId = created.id;
        void this.welcome(userId);
      }
    }

    const user = await this.prisma.user.findUniqueOrThrow({ where: { id: userId }, include: { githubProfile: { select: { login: true } } } });
    if (user.deletedAt) throw new GithubSignInError('github_deleted', 'Tài khoản đã bị xóa');
    if (user.status === 'locked') throw new GithubSignInError('github_locked', MSG.lockedByAdmin);
    return this.issueSession(user);
  }

  /**
   * FR-AUTH-04: sign in with Google. Matches on the Google id first, then on
   * the verified email (linking that account), else creates a new account.
   */
  async loginWithGoogle(identity: GoogleIdentity): Promise<IssuedSession> {
    let user = await this.prisma.user.findUnique({ where: { googleId: identity.googleId } });
    if (!user) {
      if (!identity.verifiedEmail) throw new GoogleSignInError('google_email', 'Tài khoản Google cần có email đã xác thực');
      const byEmail = await this.prisma.user.findUnique({ where: { email: identity.verifiedEmail } });
      if (byEmail?.googleId) throw new GoogleSignInError('google_taken', 'Email này đã liên kết với một tài khoản Google khác');
      if (byEmail) {
        user = await this.prisma.user.update({
          where: { id: byEmail.id },
          data: {
            googleId: identity.googleId,
            avatarUrl: byEmail.avatarUrl ?? identity.avatarUrl,
            // Google proved who owns this email. A password set on a never-verified
            // account was not proven by that owner, so it must not keep working.
            ...(byEmail.status === 'unverified' ? { status: 'active' as const, passwordHash: null } : {}),
          },
        });
        if (byEmail.status === 'unverified') void this.welcome(user.id);
      } else {
        user = await this.prisma.user.create({
          data: {
            fullName: (identity.name ?? identity.verifiedEmail.split('@')[0]!).slice(0, 100),
            email: identity.verifiedEmail,
            authProvider: 'google',
            googleId: identity.googleId,
            status: 'active',
            avatarUrl: identity.avatarUrl,
          },
        });
        void this.welcome(user.id);
      }
    }

    const full = await this.prisma.user.findUniqueOrThrow({ where: { id: user.id }, include: { githubProfile: { select: { login: true } } } });
    if (full.deletedAt) throw new GoogleSignInError('google_deleted', 'Tài khoản đã bị xóa');
    if (full.status === 'locked') throw new GoogleSignInError('google_locked', MSG.lockedByAdmin);
    return this.issueSession(full);
  }

  /** Welcome email (Resend) + in-app notification for a newly activated account. Never throws. */
  private async welcome(userId: string): Promise<void> {
    try {
      const user = await this.prisma.user.findUnique({ where: { id: userId }, select: { email: true, fullName: true } });
      if (!user) return;
      const origin = frontendOrigin(this.config.get('FRONTEND_URL', { infer: true }));
      await Promise.all([
        this.mail.send(welcomeMail(user.email, user.fullName, `${origin}/workspace/overview`)),
        this.notifications.notify(userId, {
          kind: 'welcome',
          title: 'Chào mừng bạn đến với DevHub 👋',
          body: 'Bắt đầu bằng cách kết nối GitHub, sau đó tạo portfolio đầu tiên và xuất bản nó.',
          link: '/workspace/portfolio',
        }),
      ]);
    } catch (err) {
      this.logger.warn(`welcome failed: ${err instanceof Error ? err.name : 'error'}`);
    }
  }

  private async issueSession(user: UserWithGithub): Promise<IssuedSession> {
    return { session: this.sessionFor(user), refreshToken: await this.tokens.issueRefresh(user.id) };
  }

  private sessionFor(user: UserWithGithub): AuthSession {
    return { accessToken: this.tokens.signAccess(user), expiresIn: ACCESS_TTL_SECONDS, user: toAuthUser(user) };
  }
}
