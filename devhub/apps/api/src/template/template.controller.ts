import { Controller, Get, Inject } from '@nestjs/common';
import type { TemplateDto } from '@devhub/shared-types';
import { TemplateService } from './template.service.js';

/** FR-TPL-01: the public template catalogue (landing page, onboarding, workspace gallery). */
@Controller('templates')
export class TemplateController {
  constructor(@Inject(TemplateService) private readonly templates: TemplateService) {}

  @Get()
  list(): Promise<TemplateDto[]> {
    return this.templates.listActive();
  }
}
