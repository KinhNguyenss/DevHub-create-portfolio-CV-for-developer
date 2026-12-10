import { z } from 'zod';
import type { CvContent } from './cv.js';

export const createShareLinkSchema = z
  .object({ portfolioId: z.uuid().optional(), cvId: z.uuid().optional() })
  .refine((v) => Boolean(v.portfolioId) !== Boolean(v.cvId), 'Chọn một portfolio hoặc một CV');
export type CreateShareLinkRequest = z.infer<typeof createShareLinkSchema>;

export interface ShareLinkDto {
  code: string;
  /** Path on the web app, e.g. "/s/aB3dE9x". */
  path: string;
  target: 'portfolio' | 'cv';
  clicks: number;
  createdAt: string;
}

/** What /s/{code} resolves to. A portfolio redirects to its public page; a CV is rendered read-only. */
export type ResolvedShareLink = { type: 'portfolio'; slug: string } | { type: 'cv'; title: string; content: CvContent };

export const UPLOAD_KINDS = ['avatar', 'project'] as const;
export type UploadKind = (typeof UPLOAD_KINDS)[number];
export const UPLOAD_MAX_BYTES = 5 * 1024 * 1024;
export const UPLOAD_TYPES = ['image/jpeg', 'image/png', 'image/webp'] as const;

export interface UploadResult {
  url: string;
  width: number;
  height: number;
  bytes: number;
}
