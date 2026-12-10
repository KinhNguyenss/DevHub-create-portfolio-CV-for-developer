import { Inject, Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { Env } from '../config/env.js';

export interface MailMessage {
  to: string;
  subject: string;
  text: string;
  html: string;
}

const DEFAULT_FROM = 'DevHub <onboarding@resend.dev>';

@Injectable()
export class MailService {
  private readonly logger = new Logger('Mail');

  constructor(@Inject(ConfigService) private readonly config: ConfigService<Env, true>) {}

  /** Never throws: a mail outage must not break register/forgot-password responses. */
  async send(message: MailMessage): Promise<boolean> {
    const apiKey = this.config.get('RESEND_API_KEY', { infer: true });
    if (!apiKey) {
      if (this.config.get('NODE_ENV', { infer: true }) === 'production') {
        this.logger.error('RESEND_API_KEY is not set; email not sent');
      } else {
        // Local development without Resend: print the email so links can be clicked.
        this.logger.log(`[dev mail] to=${message.to} subject="${message.subject}"\n${message.text}`);
      }
      return false;
    }
    try {
      const res = await fetch('https://api.resend.com/emails', {
        method: 'POST',
        headers: { Authorization: `Bearer ${apiKey}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ from: this.config.get('EMAIL_FROM', { infer: true }) ?? DEFAULT_FROM, ...message }),
        signal: AbortSignal.timeout(10_000),
      });
      if (!res.ok) this.logger.error(`Resend responded ${res.status}`);
      return res.ok;
    } catch (err) {
      this.logger.error(`Resend request failed: ${err instanceof Error ? err.name : 'unknown'}`);
      return false;
    }
  }
}
