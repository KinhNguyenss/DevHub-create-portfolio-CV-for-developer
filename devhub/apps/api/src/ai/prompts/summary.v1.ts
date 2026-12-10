import type { PromptSpec } from './common.js';

export const summaryV1: PromptSpec = {
  kind: 'summary',
  version: 'summary.v1',
  task: () =>
    'Write the "About me" summary of the portfolio in the first person, 3 to 5 sentences, at most 900 characters, based on the profile and repositories in DATA (main languages, what the projects do, notable projects by name).',
  shape: '{"summary": string}',
  jsonSchema: { type: 'object', properties: { summary: { type: 'string' } }, required: ['summary'] },
  maxOutputTokens: 2048,
};
