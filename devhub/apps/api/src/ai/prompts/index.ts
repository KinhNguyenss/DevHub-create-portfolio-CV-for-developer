import type { AiKind } from '@devhub/shared-types';
import type { PromptSpec } from './common.js';
import { projectsV1 } from './projects.v1.js';
import { skillsV1 } from './skills.v1.js';
import { summaryV1 } from './summary.v1.js';

/** Current prompt per kind. Bump the version file to change a prompt. */
export const PROMPTS: Record<AiKind, PromptSpec> = { summary: summaryV1, projects: projectsV1, skills: skillsV1 };
