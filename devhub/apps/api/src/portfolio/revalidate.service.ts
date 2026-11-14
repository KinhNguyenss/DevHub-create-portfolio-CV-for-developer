import { Inject, Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { frontendOrigin } from '../common/frontend.js';
import type { Env } from '../config/env.js';

const TIMEOUT_MS = 5_000;

/**
 * Asks the web app to rebuild /{slug} right away (FR-PUB-01: live within 30 s).
 * Failure is logged, never thrown: the page also revalidates on its own ISR timer.
 */
@Injectable()
export class RevalidateService {
  private readonly logger = new Logger('Revalidate');

  constructor(@Inject(ConfigService) private readonly config: ConfigService<Env, true>) {}

  async revalidate(slugs: string[]): Promise<boolean> {
    const unique = [...new Set(slugs)];
    if (unique.length === 0) return true;
    const url = `${frontendOrigin(this.config.get('FRONTEND_URL', { infer: true }))}/api/revalidate`;
    try {
      const res = await fetch(url, {
        method: 'POST',
        headers: { 'content-type': 'application/json', 'x-revalidate-secret': this.config.get('REVALIDATE_SECRET', { infer: true }) },
        body: JSON.stringify({ slugs: unique }),
        signal: AbortSignal.timeout(TIMEOUT_MS),
      });
      if (!res.ok) this.logger.warn(`revalidate failed: HTTP ${res.status}`);
      return res.ok;
    } catch (err) {
      this.logger.warn(`revalidate failed: ${err instanceof Error ? err.name : 'error'}`);
      return false;
    }
  }
}
