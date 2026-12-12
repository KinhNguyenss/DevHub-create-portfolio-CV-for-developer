import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { APP_FILTER, APP_GUARD } from '@nestjs/core';
import { ThrottlerGuard, ThrottlerModule } from '@nestjs/throttler';
import { AiModule } from './ai/ai.module.js';
import { AuthModule } from './auth/auth.module.js';
import { AllExceptionsFilter } from './common/all-exceptions.filter.js';
import { validateEnv } from './config/env.js';
import { HealthController } from './health/health.controller.js';
import { GithubModule } from './github/github.module.js';
import { MailModule } from './mail/mail.module.js';
import { PrismaModule } from './prisma/prisma.module.js';
import { PortfolioModule } from './portfolio/portfolio.module.js';
import { CvModule } from './cv/cv.module.js';
import { ShareModule } from './share/share.module.js';
import { UploadModule } from './upload/upload.module.js';
import { AnalyticsModule } from './analytics/analytics.module.js';
import { AccountModule } from './account/account.module.js';
import { NotificationModule } from './notification/notification.module.js';
import { AdminModule } from './admin/admin.module.js';
import { TemplateModule } from './template/template.module.js';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      cache: true,
      envFilePath: ['.env', '../../.env'],
      ignoreEnvFile: process.env.NODE_ENV === 'test',
      validate: validateEnv,
    }),
    ThrottlerModule.forRoot([{ ttl: 60_000, limit: 120 }]),
    PrismaModule,
    MailModule,
    AuthModule,
    GithubModule,
    AiModule,
    PortfolioModule,
    TemplateModule,
    CvModule,
    ShareModule,
    UploadModule,
    AnalyticsModule,
    AccountModule,
    NotificationModule,
    AdminModule,
  ],
  controllers: [HealthController],
  providers: [
    { provide: APP_GUARD, useClass: ThrottlerGuard },
    { provide: APP_FILTER, useClass: AllExceptionsFilter },
  ],
})
export class AppModule {}
