import { BadRequestException, ConflictException, HttpException, HttpStatus, Inject, Injectable, Logger, NotFoundException, ServiceUnavailableException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { GithubProfile, GithubRepo } from '@prisma/client';
import { GITHUB_SYNC_COOLDOWN_MS, MAX_FEATURED_REPOS, type GithubOverview, type GithubRepoDto, type UpdateRepoRequest } from '@devhub/shared-types';
import { decryptSecret } from '../common/crypto.js';
import type { Env } from '../config/env.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { GithubApi, GithubApiError, type GhRepo } from './github-api.js';
import { sanitizeReadme } from './readme.js';

export const MSG = {
  notConnected: 'Bạn chưa kết nối GitHub',
  reconnect: 'GitHub đã thu hồi quyền truy cập. Vui lòng kết nối lại GitHub.',
  rateLimited: 'GitHub đang giới hạn số lần gọi. Vui lòng thử lại sau ít phút.',
  unavailable: 'Không kết nối được GitHub. Vui lòng thử lại sau.',
  tooManyFeatured: `Chỉ chọn tối đa ${MAX_FEATURED_REPOS} dự án nổi bật`,
  repoNotFound: 'Không tìm thấy dự án',
} as const;

export function cooldownMessage(nextAt: Date): string {
  const minutes = Math.max(1, Math.ceil((nextAt.getTime() - Date.now()) / 60_000));
  return `Bạn vừa đồng bộ. Vui lòng thử lại sau ${minutes} phút.`;
}

/** Initial featured set: own (non-fork) repos with the most stars, then most recent. */
export function pickFeatured(repos: Pick<GithubRepo, 'id' | 'isFork' | 'stars' | 'pushedAt'>[], max = MAX_FEATURED_REPOS): string[] {
  return repos
    .filter((r) => !r.isFork)
    .sort((a, b) => b.stars - a.stars || (b.pushedAt?.getTime() ?? 0) - (a.pushedAt?.getTime() ?? 0))
    .slice(0, max)
    .map((r) => r.id);
}

function repoFields(r: GhRepo) {
  return {
    name: r.name.slice(0, 100),
    fullName: r.full_name.slice(0, 200),
    description: r.description?.slice(0, 1000) ?? null,
    htmlUrl: r.html_url,
    homepage: r.homepage?.trim() || null,
    language: r.language?.slice(0, 50) ?? null,
    topics: (r.topics ?? []).slice(0, 20),
    stars: r.stargazers_count,
    forks: r.forks_count,
    isFork: r.fork,
    pushedAt: r.pushed_at ? new Date(r.pushed_at) : null,
  };
}

function toRepoDto(r: GithubRepo): GithubRepoDto {
  return {
    id: r.id,
    name: r.name,
    fullName: r.fullName,
    description: r.description,
    htmlUrl: r.htmlUrl,
    homepage: r.homepage,
    language: r.language,
    topics: r.topics,
    stars: r.stars,
    forks: r.forks,
    isFork: r.isFork,
    pushedAt: r.pushedAt?.toISOString() ?? null,
    hasReadme: Boolean(r.readmeExcerpt),
    isFeatured: r.isFeatured,
    isVisible: r.isVisible,
  };
}

@Injectable()
export class GithubService {
  private readonly logger = new Logger('GithubSync');

  constructor(
    @Inject(PrismaService) private readonly prisma: PrismaService,
    @Inject(ConfigService) private readonly config: ConfigService<Env, true>,
  ) {}

  async overview(userId: string): Promise<GithubOverview> {
    const profile = await this.prisma.githubProfile.findUnique({ where: { userId }, include: { repos: { orderBy: [{ pushedAt: 'desc' }, { name: 'asc' }] } } });
    if (!profile) return { connected: false };
    const nextSyncAt = profile.lastSyncedAt ? new Date(profile.lastSyncedAt.getTime() + GITHUB_SYNC_COOLDOWN_MS) : null;
    return {
      connected: true,
      profile: {
        login: profile.login,
        name: profile.name,
        bio: profile.bio,
        avatarUrl: profile.avatarUrl,
        htmlUrl: profile.htmlUrl,
        publicRepos: profile.publicRepos,
        followers: profile.followers,
        lastSyncedAt: profile.lastSyncedAt?.toISOString() ?? null,
        nextSyncAt: nextSyncAt && nextSyncAt.getTime() > Date.now() ? nextSyncAt.toISOString() : null,
        tokenValid: Boolean(profile.accessTokenEnc),
      },
      repos: profile.repos.map(toRepoDto),
    };
  }

  /** Pulls profile, public repos and featured READMEs. Limited to once per 10 minutes. */
  async sync(userId: string): Promise<GithubOverview> {
    const profile = await this.prisma.githubProfile.findUnique({ where: { userId } });
    if (!profile) throw new NotFoundException(MSG.notConnected);
    if (!profile.accessTokenEnc) throw new ConflictException(MSG.reconnect);

    // Claim the sync slot atomically so two clicks cannot run two syncs.
    const now = new Date();
    const cutoff = new Date(now.getTime() - GITHUB_SYNC_COOLDOWN_MS);
    const claimed = await this.prisma.githubProfile.updateMany({
      where: { id: profile.id, OR: [{ lastSyncedAt: null }, { lastSyncedAt: { lte: cutoff } }] },
      data: { lastSyncedAt: now },
    });
    if (claimed.count === 0) {
      throw new HttpException(cooldownMessage(new Date((profile.lastSyncedAt ?? now).getTime() + GITHUB_SYNC_COOLDOWN_MS)), HttpStatus.TOO_MANY_REQUESTS);
    }

    try {
      await this.pull(profile);
    } catch (err) {
      // A failed sync must not block retrying for 10 minutes.
      await this.prisma.githubProfile.update({ where: { id: profile.id }, data: { lastSyncedAt: profile.lastSyncedAt } });
      if (!(err instanceof GithubApiError)) throw err;
      this.logger.warn(`Sync failed for profile ${profile.id}: ${err.kind}`);
      if (err.kind === 'unauthorized') {
        await this.prisma.githubProfile.update({ where: { id: profile.id }, data: { accessTokenEnc: null } });
        throw new ConflictException(MSG.reconnect);
      }
      if (err.kind === 'rate_limited') throw new HttpException(MSG.rateLimited, HttpStatus.TOO_MANY_REQUESTS);
      throw new ServiceUnavailableException(MSG.unavailable);
    }
    return this.overview(userId);
  }

  private async pull(profile: GithubProfile): Promise<void> {
    const api = new GithubApi(decryptSecret(profile.accessTokenEnc!, this.config.get('TOKEN_ENCRYPTION_KEY', { infer: true })));
    const gh = await api.user();
    const repos = await api.publicRepos(gh.login);

    await this.prisma.githubProfile.update({
      where: { id: profile.id },
      data: {
        login: gh.login,
        name: gh.name,
        bio: gh.bio,
        avatarUrl: gh.avatar_url,
        htmlUrl: gh.html_url,
        publicRepos: gh.public_repos,
        followers: gh.followers,
        user: gh.avatar_url ? { update: { avatarUrl: gh.avatar_url } } : undefined,
      },
    });

    const ids = repos.map((r) => String(r.id));
    // Upsert keeps the user's own choices (isFeatured/isVisible) untouched.
    await this.prisma.$transaction([
      this.prisma.githubRepo.deleteMany({ where: { profileId: profile.id, githubRepoId: { notIn: ids } } }),
      ...repos.map((r) =>
        this.prisma.githubRepo.upsert({
          where: { profileId_githubRepoId: { profileId: profile.id, githubRepoId: String(r.id) } },
          create: { profileId: profile.id, githubRepoId: String(r.id), ...repoFields(r) },
          update: repoFields(r),
        }),
      ),
    ]);

    let featured = await this.prisma.githubRepo.findMany({ where: { profileId: profile.id, isFeatured: true } });
    if (featured.length === 0) {
      const all = await this.prisma.githubRepo.findMany({ where: { profileId: profile.id }, select: { id: true, isFork: true, stars: true, pushedAt: true } });
      const pick = pickFeatured(all);
      if (pick.length) {
        await this.prisma.githubRepo.updateMany({ where: { id: { in: pick } }, data: { isFeatured: true } });
        featured = await this.prisma.githubRepo.findMany({ where: { id: { in: pick } } });
      }
    }

    for (const repo of featured.slice(0, MAX_FEATURED_REPOS)) {
      const raw = await api.readme(repo.fullName);
      await this.prisma.githubRepo.update({ where: { id: repo.id }, data: { readmeExcerpt: raw ? sanitizeReadme(raw) || null : null } });
    }
  }

  async updateRepo(userId: string, repoId: string, change: UpdateRepoRequest): Promise<GithubRepoDto> {
    const repo = await this.prisma.githubRepo.findFirst({ where: { id: repoId, profile: { userId } } });
    if (!repo) throw new NotFoundException(MSG.repoNotFound);
    if (change.isFeatured && !repo.isFeatured) {
      const count = await this.prisma.githubRepo.count({ where: { profileId: repo.profileId, isFeatured: true } });
      if (count >= MAX_FEATURED_REPOS) throw new BadRequestException(MSG.tooManyFeatured);
    }
    const updated = await this.prisma.githubRepo.update({ where: { id: repo.id }, data: change });
    return toRepoDto(updated);
  }
}
