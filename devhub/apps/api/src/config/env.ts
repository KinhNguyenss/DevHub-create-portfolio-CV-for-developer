import { z } from 'zod';

const secret = z.string().min(32);
const optionalNonEmpty = z.string().trim().min(1).optional();

export const envSchema = z
  .object({
    NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
    PORT: z.coerce.number().int().positive().optional(),
    API_PORT: z.coerce.number().int().positive().default(4000),
    FRONTEND_URL: z.string().default('http://localhost:3000'),

    DATABASE_URL: z.string().regex(/^postgres(ql)?:\/\//),
    DIRECT_URL: z.string().regex(/^postgres(ql)?:\/\//).optional(),

    JWT_SECRET: secret,
    JWT_REFRESH_SECRET: secret,
    TOKEN_ENCRYPTION_KEY: z.string().refine((v) => Buffer.from(v, 'base64').length === 32),
    REVALIDATE_SECRET: secret,

    GITHUB_CLIENT_ID: z.string().min(1),
    GITHUB_CLIENT_SECRET: z.string().min(1),
    // FR-AUTH-04: Google sign-in is offered only when both are set.
    GOOGLE_CLIENT_ID: optionalNonEmpty,
    GOOGLE_CLIENT_SECRET: optionalNonEmpty,

    AI_PROVIDER: z.enum(['auto', 'mock', 'rules']).default('auto'),
    AI_DAILY_LIMIT_PER_USER: z.coerce.number().int().nonnegative().default(10),
    AI_GLOBAL_DAILY_BUDGET: z.coerce.number().int().nonnegative().default(200),
    MAX_PORTFOLIOS_PER_USER: z.coerce.number().int().positive().default(5),
    MAX_CVS_PER_USER: z.coerce.number().int().positive().default(10),
    ACCOUNT_RETENTION_DAYS: z.coerce.number().int().min(0).max(365).default(30),
    VIEW_LOG_RETENTION_DAYS: z.coerce.number().int().min(7).max(3650).default(365),
    GEMINI_API_KEY: optionalNonEmpty,
    GEMINI_MODEL: optionalNonEmpty,
    GROQ_API_KEY: optionalNonEmpty,
    GROQ_MODEL: optionalNonEmpty,

    RESEND_API_KEY: optionalNonEmpty,
    EMAIL_FROM: optionalNonEmpty,
    CLOUDINARY_URL: z.string().startsWith('cloudinary://').optional(),
  })
  .superRefine((env, ctx) => {
    for (const [key, model] of [
      ['GEMINI_API_KEY', 'GEMINI_MODEL'],
      ['GROQ_API_KEY', 'GROQ_MODEL'],
    ] as const) {
      if (env[key] && !env[model]) ctx.addIssue({ code: 'custom', path: [model], message: `required when ${key} is set` });
    }
    if (!env.GOOGLE_CLIENT_ID !== !env.GOOGLE_CLIENT_SECRET) {
      ctx.addIssue({ code: 'custom', path: [env.GOOGLE_CLIENT_ID ? 'GOOGLE_CLIENT_SECRET' : 'GOOGLE_CLIENT_ID'], message: 'set both or neither' });
    }
  });

export type Env = z.infer<typeof envSchema>;

// Error text lists variable names only: zod messages may echo parts of the rejected value.
export function validateEnv(raw: Record<string, unknown>): Env {
  const cleaned = Object.fromEntries(Object.entries(raw).map(([k, v]) => [k, v === '' ? undefined : v]));
  const result = envSchema.safeParse(cleaned);
  if (result.success) return result.data;
  const names = [...new Set(result.error.issues.map((i) => String(i.path[0])))].sort();
  throw new Error(`Invalid or missing environment variables: ${names.join(', ')}`);
}

export const SENSITIVE_ENV_KEYS = [
  'DATABASE_URL',
  'DIRECT_URL',
  'JWT_SECRET',
  'JWT_REFRESH_SECRET',
  'TOKEN_ENCRYPTION_KEY',
  'REVALIDATE_SECRET',
  'GITHUB_CLIENT_SECRET',
  'GOOGLE_CLIENT_SECRET',
  'GEMINI_API_KEY',
  'GROQ_API_KEY',
  'RESEND_API_KEY',
  'CLOUDINARY_URL',
] as const;
