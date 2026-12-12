import { z } from 'zod';
import type { PortfolioStatus } from './portfolio.js';
import type { UserRole } from './auth.js';

// ── In-app notifications ────────────────────────────────────────────────────
export type NotificationKind = 'welcome' | 'portfolio_hidden' | 'portfolio_restored' | 'system';

export interface NotificationDto {
  id: string;
  kind: NotificationKind;
  title: string;
  body: string;
  /** Same-site path, e.g. /workspace/portfolio/{id}. */
  link: string | null;
  readAt: string | null;
  createdAt: string;
}

export interface NotificationList {
  items: NotificationDto[];
  unread: number;
}

export const markNotificationsSchema = z.object({
  /** Omit to mark everything as read. */
  ids: z.array(z.uuid()).max(100).optional(),
});

// ── Admin (moderation and overview) ─────────────────────────────────────────
export type UserStatus = 'unverified' | 'active' | 'locked' | 'deleted';

export const moderationReasonSchema = z.object({
  reason: z.string().trim().min(5, 'Vui lòng nhập lý do (ít nhất 5 ký tự)').max(500, 'Lý do tối đa 500 ký tự'),
});

export const lockUserSchema = z.object({
  locked: z.boolean(),
  reason: z.string().trim().max(500, 'Lý do tối đa 500 ký tự').optional(),
});

export const adminListQuerySchema = z.object({
  q: z.string().trim().max(100).optional(),
  page: z.coerce.number().int().min(1).max(1000).default(1),
});

export interface AdminStats {
  users: { total: number; active: number; unverified: number; locked: number; deleted: number; newLast7Days: number };
  portfolios: { total: number; published: number; public: number; hidden: number };
  cvs: number;
  views: { last7Days: number; last30Days: number };
  ai: { today: number; failedToday: number };
}

export interface AdminUserRow {
  id: string;
  fullName: string;
  email: string;
  role: UserRole;
  status: UserStatus;
  githubLogin: string | null;
  portfolios: number;
  createdAt: string;
}

export interface AdminPortfolioRow {
  id: string;
  slug: string;
  title: string;
  status: PortfolioStatus;
  isPublic: boolean;
  viewCount: number;
  hiddenReason: string | null;
  owner: { id: string; fullName: string; email: string };
  publishedAt: string | null;
  updatedAt: string;
}

export type ModerationAction = 'hide_portfolio' | 'restore_portfolio' | 'lock_user' | 'unlock_user' | 'update_template';

export interface ModerationLogRow {
  id: string;
  action: ModerationAction;
  admin: string | null;
  targetType: 'user' | 'portfolio' | 'template';
  targetId: string;
  targetLabel: string | null;
  reason: string | null;
  createdAt: string;
}

export interface Page<T> {
  items: T[];
  total: number;
  page: number;
  pageSize: number;
}
