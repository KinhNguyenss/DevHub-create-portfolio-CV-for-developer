import { z } from 'zod';

export const AI_KINDS = ['summary', 'projects', 'skills'] as const;
export type AiKind = (typeof AI_KINDS)[number];
export const AI_LANGUAGES = ['vi', 'en'] as const;
export type AiLanguage = (typeof AI_LANGUAGES)[number];

export const AI_LIMITS = {
  summaryChars: 900,
  projectChars: 500,
  maxProjects: 6,
  maxSkills: 25,
  skillChars: 40,
  /** PRD: summary 3–5 sentences, project description 2–4 sentences. */
  summarySentences: [3, 5] as const,
  projectSentences: [2, 4] as const,
} as const;

// Output contracts. Every provider (Gemini, Groq, rules, mock) must satisfy these.
export const summaryOutputSchema = z.object({ summary: z.string().min(1).max(AI_LIMITS.summaryChars) });
export const projectsOutputSchema = z.object({
  projects: z
    .array(z.object({ repo: z.string().min(1).max(100), description: z.string().min(1).max(AI_LIMITS.projectChars) }))
    .max(AI_LIMITS.maxProjects),
});
export const skillsOutputSchema = z.object({ skills: z.array(z.string().min(1).max(AI_LIMITS.skillChars)).max(AI_LIMITS.maxSkills) });

export const AI_OUTPUT_SCHEMAS = { summary: summaryOutputSchema, projects: projectsOutputSchema, skills: skillsOutputSchema } as const;
export type AiOutput<K extends AiKind = AiKind> = z.infer<(typeof AI_OUTPUT_SCHEMAS)[K]>;

export const generateRequestSchema = z.object({
  kind: z.enum(AI_KINDS, 'Loại nội dung không hợp lệ'),
  language: z.enum(AI_LANGUAGES, 'Ngôn ngữ không hợp lệ').default('vi'),
  /** "Sinh lại": skip the cache and ask the model again (counts against the quota). */
  fresh: z.boolean().default(false),
});
export type GenerateRequest = z.infer<typeof generateRequestSchema>;

/** Where the draft came from. "rules" is the offline fallback; "cache" reuses an earlier result. */
export type AiSource = 'gemini' | 'groq' | 'rules' | 'mock' | 'cache';

/** AI output is always a draft: the user must accept it before it reaches the portfolio. */
export interface AiDraft<K extends AiKind = AiKind> {
  id: string;
  kind: K;
  language: AiLanguage;
  output: AiOutput<K>;
  source: AiSource;
  usedFallback: boolean;
  createdAt: string;
}

export interface AiQuota {
  used: number;
  limit: number;
}
