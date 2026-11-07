import type { PromptSpec } from './common.js';

export const skillsV1: PromptSpec = {
  kind: 'skills',
  version: 'skills.v1',
  task: () =>
    'List up to 25 technical skills (programming languages, frameworks, libraries, databases, tools) that DATA gives clear evidence of, most important first. Use canonical names such as "TypeScript", "Node.js", "PostgreSQL". Skill names stay in English.',
  shape: '{"skills": string[]}',
  jsonSchema: { type: 'object', properties: { skills: { type: 'array', items: { type: 'string' } } }, required: ['skills'] },
  maxOutputTokens: 1024,
};
