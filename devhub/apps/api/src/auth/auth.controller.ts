import { Body, Controller, Get, HttpCode, Inject, Logger, Post, Query, Req, Res, UseGuards } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Throttle } from '@nestjs/throttler';
import type { CookieOptions, Request, Response } from 'express';
import {
  type AuthSession,
  type AuthProviders,
  type AuthUser,
  type GithubLinkTicket,
  emailOnlySchema,
  loginSchema,
  type MessageResponse,
  registerSchema,
  resetPasswordSchema,
  tokenOnlySchema,
} from '@devhub/shared-types';
import { readCookie } from '../common/cookies.js';
import { randomToken, safeEqual } from '../common/crypto.js';
import { frontendOrigin } from '../common/frontend.js';
import { parseBody } from '../common/validate.js';
import type { Env } from '../config/env.js';
import { AuthService, GithubSignInError, GoogleSignInError, type IssuedSession } from './auth.service.js';
import { GithubOAuthService } from './github-oauth.service.js';
import { GoogleOAuthService } from './google-oauth.service.js';
import { CurrentUser, JwtAuthGuard, type Principal } from './jwt-auth.guard.js';
import { REFRESH_TTL_MS, TokenService } from './token.service.js';

export const REFRESH_COOKIE = 'devhub_rt';
export const OAUTH_STATE_COOKIE = 'devhub_oauth_state';
export const OAUTH_LINK_COOKIE = 'devhub_oauth_link';
export const GOOGLE_STATE_COOKIE = 'devhub_google_state';
// Paths as the browser sees them: the web app proxies /api/* to this API.
export const REFRESH_COOKIE_PATH = '/api/auth';
const OAUTH_COOKIE_PATH = '/api/auth/github';
const GOOGLE_COOKIE_PATH = '/api/auth/google';
const OAUTH_COOKIE_TTL_MS = 10 * 60 * 1000;

// Brute-force-sensitive routes. Note: behind the Vercel proxy many users can
// share an IP, so this stays moderate; account lockout is the real defence.
const STRICT = { default: { limit: 20, ttl: 60_000 } };

@Controller('auth')
export class AuthController {
  private readonly logger = new Logger('Auth');
  private readonly secure: boolean;

  constructor(
    @Inject(AuthService) private readonly auth: AuthService,
    @Inject(GithubOAuthService) private readonly github: GithubOAuthService,
    @Inject(GoogleOAuthService) private readonly google: GoogleOAuthService,
    @Inject(TokenService) private readonly tokens: TokenService,
    @Inject(ConfigService) private readonly config: ConfigService<Env, true>,
  ) {
    this.secure = config.get('NODE_ENV', { infer: true }) === 'production';
  }

  private refreshCookie(): CookieOptions {
    return { httpOnly: true, secure: this.secure, sameSite: 'strict', path: REFRESH_COOKIE_PATH };
  }

  private startSession(res: Response, issued: IssuedSession): AuthSession {
    res.cookie(REFRESH_COOKIE, issued.refreshToken, { ...this.refreshCookie(), maxAge: REFRESH_TTL_MS });
    res.setHeader('Cache-Control', 'no-store');
    return issued.session;
  }

  @Throttle(STRICT)
  @Post('register')
  async register(@Body() body: unknown): Promise<MessageResponse> {
    return { message: await this.auth.register(parseBody(registerSchema, body)) };
  }

  @Throttle(STRICT)
  @Post('verify-email')
  @HttpCode(200)
  async verifyEmail(@Body() body: unknown): Promise<MessageResponse> {
    return { message: await this.auth.verifyEmail(parseBody(tokenOnlySchema, body).token) };
  }

  @Throttle(STRICT)
  @Post('resend-verification')
  @HttpCode(200)
  async resendVerification(@Body() body: unknown): Promise<MessageResponse> {
    return { message: await this.auth.resendVerification(parseBody(emailOnlySchema, body).email) };
  }

  @Throttle(STRICT)
  @Post('login')
  @HttpCode(200)
  async login(@Body() body: unknown, @Res({ passthrough: true }) res: Response): Promise<AuthSession> {
    return this.startSession(res, await this.auth.login(parseBody(loginSchema, body)));
  }

  @Post('refresh')
  @HttpCode(200)
  async refresh(@Req() req: Request, @Res({ passthrough: true }) res: Response): Promise<AuthSession> {
    try {
      return this.startSession(res, await this.auth.refresh(readCookie(req.headers.cookie, REFRESH_COOKIE) ?? ''));
    } catch (err) {
      res.clearCookie(REFRESH_COOKIE, this.refreshCookie());
      throw err;
    }
  }

  @Post('logout')
  @HttpCode(204)
  async logout(@Req() req: Request, @Res({ passthrough: true }) res: Response): Promise<void> {
    await this.auth.logout(readCookie(req.headers.cookie, REFRESH_COOKIE));
    res.clearCookie(REFRESH_COOKIE, this.refreshCookie());
  }

  @Throttle(STRICT)
  @Post('forgot-password')
  @HttpCode(200)
  async forgotPassword(@Body() body: unknown): Promise<MessageResponse> {
    return { message: await this.auth.forgotPassword(parseBody(emailOnlySchema, body).email) };
  }

  @Throttle(STRICT)
  @Post('reset-password')
  @HttpCode(200)
  async resetPassword(@Body() body: unknown): Promise<MessageResponse> {
    const { token, password } = parseBody(resetPasswordSchema, body);
    return { message: await this.auth.resetPassword(token, password) };
  }

  @UseGuards(JwtAuthGuard)
  @Get('me')
  me(@CurrentUser() user: Principal): Promise<AuthUser> {
    return this.auth.me(user.id);
  }

  /**
   * Options for clearing the OAuth state / link-ticket cookies (must match how they were set).
   * They are set with literal options at each call site: HttpOnly, always Secure (browsers accept
   * Secure cookies on http://localhost, so dev still works), Lax not Strict because they must come
   * back on GitHub's top-level redirect, 10-minute lifetime.
   */
  private oauthClearCookie(): CookieOptions {
    return { httpOnly: true, secure: true, sameSite: 'lax', path: OAUTH_COOKIE_PATH };
  }

  /** For a signed-in user: a 5-minute ticket for /api/auth/github?link=… (connect GitHub). */
  @UseGuards(JwtAuthGuard)
  @Post('github/link-ticket')
  @HttpCode(200)
  linkTicket(@CurrentUser() user: Principal): GithubLinkTicket {
    return { ticket: this.tokens.signLinkTicket(user.id) };
  }

  @Throttle(STRICT)
  @Get('github')
  githubStart(@Query('link') link: unknown, @Res() res: Response): void {
    const web = frontendOrigin(this.config.get('FRONTEND_URL', { infer: true }));
    if (link !== undefined) {
      if (typeof link !== 'string' || !this.tokens.verifyLinkTicket(link)) return res.redirect(302, `${web}/workspace/projects?github=link_expired`);
      res.cookie(OAUTH_LINK_COOKIE, link, { httpOnly: true, secure: true, sameSite: 'lax', path: OAUTH_COOKIE_PATH, maxAge: OAUTH_COOKIE_TTL_MS });
    } else {
      res.clearCookie(OAUTH_LINK_COOKIE, this.oauthClearCookie());
    }
    const state = randomToken();
    res.cookie(OAUTH_STATE_COOKIE, state, { httpOnly: true, secure: true, sameSite: 'lax', path: OAUTH_COOKIE_PATH, maxAge: OAUTH_COOKIE_TTL_MS });
    res.redirect(302, this.github.authorizeUrl(state));
  }

  @Throttle(STRICT)
  @Get('github/callback')
  async githubCallback(
    @Query('code') code: unknown,
    @Query('state') state: unknown,
    @Query('error') error: unknown,
    @Req() req: Request,
    @Res() res: Response,
  ): Promise<void> {
    const web = frontendOrigin(this.config.get('FRONTEND_URL', { infer: true }));
    const expected = readCookie(req.headers.cookie, OAUTH_STATE_COOKIE);
    const linkTicket = readCookie(req.headers.cookie, OAUTH_LINK_COOKIE);
    res.clearCookie(OAUTH_STATE_COOKIE, this.oauthClearCookie());
    res.clearCookie(OAUTH_LINK_COOKIE, this.oauthClearCookie());
    // Connecting from the workspace returns there; signing in returns to /login.
    const fail = (reason: string) => res.redirect(302, linkTicket ? `${web}/workspace/projects?github=${reason}` : `${web}/login?error=${reason}`);

    if (error) return fail('github_denied');
    if (typeof code !== 'string' || typeof state !== 'string' || !expected || !safeEqual(state, expected)) return fail('github_state');
    try {
      const linkUserId = linkTicket ? this.tokens.verifyLinkTicket(linkTicket) : undefined;
      if (linkUserId === null) return fail('link_expired');
      const identity = await this.github.exchangeCode(code);
      this.startSession(res, await this.auth.loginWithGithub(identity, linkUserId));
      res.redirect(302, linkUserId ? `${web}/auth/callback?next=%2Fworkspace%2Fprojects%3Fgithub%3Dconnected` : `${web}/auth/callback`);
    } catch (err) {
      if (err instanceof GithubSignInError) return fail(err.code);
      this.logger.error(`GitHub sign-in failed: ${err instanceof Error ? err.message : 'unknown'}`);
      fail('github_failed');
    }
  }

  /** Which sign-in methods the login page should offer. */
  @Get('providers')
  providers(): AuthProviders {
    return { github: true, google: this.google.enabled };
  }

  // ---------- Google (FR-AUTH-04) ----------

  @Throttle(STRICT)
  @Get('google')
  googleStart(@Res() res: Response): void {
    const web = frontendOrigin(this.config.get('FRONTEND_URL', { infer: true }));
    if (!this.google.enabled) return res.redirect(302, `${web}/login?error=google_disabled`);
    const state = randomToken();
    // Same cookie rules as GitHub: HttpOnly, Secure, Lax (must survive Google's top-level redirect), 10 minutes.
    res.cookie(GOOGLE_STATE_COOKIE, state, { httpOnly: true, secure: true, sameSite: 'lax', path: GOOGLE_COOKIE_PATH, maxAge: OAUTH_COOKIE_TTL_MS });
    res.redirect(302, this.google.authorizeUrl(state));
  }

  @Throttle(STRICT)
  @Get('google/callback')
  async googleCallback(
    @Query('code') code: unknown,
    @Query('state') state: unknown,
    @Query('error') error: unknown,
    @Req() req: Request,
    @Res() res: Response,
  ): Promise<void> {
    const web = frontendOrigin(this.config.get('FRONTEND_URL', { infer: true }));
    const expected = readCookie(req.headers.cookie, GOOGLE_STATE_COOKIE);
    res.clearCookie(GOOGLE_STATE_COOKIE, { httpOnly: true, secure: true, sameSite: 'lax', path: GOOGLE_COOKIE_PATH });
    const fail = (reason: string) => res.redirect(302, `${web}/login?error=${reason}`);

    if (!this.google.enabled) return fail('google_disabled');
    if (error) return fail('google_denied');
    if (typeof code !== 'string' || typeof state !== 'string' || !expected || !safeEqual(state, expected)) return fail('google_state');
    try {
      const identity = await this.google.exchangeCode(code);
      this.startSession(res, await this.auth.loginWithGoogle(identity));
      res.redirect(302, `${web}/auth/callback`);
    } catch (err) {
      if (err instanceof GoogleSignInError) return fail(err.code);
      this.logger.error(`Google sign-in failed: ${err instanceof Error ? err.message : 'unknown'}`);
      fail('google_failed');
    }
  }
}
