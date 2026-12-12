import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module.js';
import { TemplateModule } from '../template/template.module.js';
import { PortfolioController, PublicPortfolioController } from './portfolio.controller.js';
import { PortfolioService } from './portfolio.service.js';
import { RevalidateService } from './revalidate.service.js';

@Module({
  imports: [AuthModule, TemplateModule],
  controllers: [PortfolioController, PublicPortfolioController],
  providers: [PortfolioService, RevalidateService],
  exports: [PortfolioService, RevalidateService],
})
export class PortfolioModule {}
