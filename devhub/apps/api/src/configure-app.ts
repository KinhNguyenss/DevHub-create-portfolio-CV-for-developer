import type { NestExpressApplication } from '@nestjs/platform-express';
import { ConfigService } from '@nestjs/config';
import helmet from 'helmet';
import type { Env } from './config/env.js';

export function configureApp(app: NestExpressApplication) {
  const config = app.get(ConfigService<Env, true>);
  const origins = config
    .get('FRONTEND_URL', { infer: true })
    .split(',')
    .map((o) => o.trim())
    .filter(Boolean);
  app.use(helmet());
  app.enableCors({ origin: origins, credentials: true });
  // Behind Render's proxy: needed so rate limiting sees the real client IP.
  app.set('trust proxy', 1);
  app.disable('x-powered-by');
}
