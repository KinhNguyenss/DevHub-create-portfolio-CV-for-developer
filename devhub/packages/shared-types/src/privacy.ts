import { z } from 'zod';

// ── FR-PUB-05: view statistics ───────────────────────────────────────────────
export const VIEW_STATS_RANGES = [7, 30, 90] as const;
export type ViewStatsRange = (typeof VIEW_STATS_RANGES)[number];

/** Beacon body sent by the public page. Only the referrer's host is kept (NFR-05). */
export const recordViewSchema = z.object({
  referrer: z.string().max(2000).optional(),
});

export interface ViewStatsDay {
  /** YYYY-MM-DD in Asia/Ho_Chi_Minh. */
  date: string;
  count: number;
}

export interface ViewStatsDto {
  portfolioId: string;
  /** All-time views (portfolios.view_count). */
  total: number;
  /** Views inside the requested range. */
  rangeTotal: number;
  days: ViewStatsDay[];
  /** Top referrer hosts in the range; "direct" when the browser sent none. */
  sources: Array<{ source: string; count: number }>;
}

// ── NFR-05 / Nghị định 13/2023: export and delete personal data ─────────────
export const ACCOUNT_RETENTION_DAYS_DEFAULT = 30;

export const deleteAccountSchema = z.object({
  /** The account email typed again, as an explicit confirmation. */
  confirmEmail: z.string().trim().toLowerCase().max(150),
  /** Required for accounts that have a password (FR-AUTH-07). */
  password: z.string().max(200).optional(),
});
export type DeleteAccountRequest = z.infer<typeof deleteAccountSchema>;

export interface DeleteAccountResult {
  message: string;
  /** ISO time after which the data is erased for good. */
  purgeAfter: string;
}

// ── FR-AUTH-06: update profile ──────────────────────────────────────────────
export const updateProfileSchema = z.object({
  fullName: z.string().trim().min(1, 'Vui lòng nhập họ tên').max(100, 'Họ tên tối đa 100 ký tự'),
});
export type UpdateProfileRequest = z.infer<typeof updateProfileSchema>;
