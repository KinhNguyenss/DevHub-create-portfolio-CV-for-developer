import type { PromptSpec } from './common.js';

export const projectsV1: PromptSpec = {
  kind: 'projects',
  version: 'projects.v1',
  task: () =>
    'For each repository in DATA.repos, write a portfolio description of 2 to 4 sentences (at most 500 characters): what it does and which technologies it uses, based only on its name, description, topics, language and README. Put the exact repository name in "repo". Do not describe repositories that are not in DATA.repos.',
  shape: '{"projects": [{"repo": string, "description": string}]}',
  jsonSchema: {
    type: 'object',
    properties: {
      projects: {
        type: 'array',
        items: { type: 'object', properties: { repo: { type: 'string' }, description: { type: 'string' } }, required: ['repo', 'description'] },
      },
    },
    required: ['projects'],
  },
  maxOutputTokens: 4096,
};
