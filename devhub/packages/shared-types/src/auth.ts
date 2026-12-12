import { z } from 'zod';

// Request/response shapes for /auth/*, shared by the API (validation) and the
// web app (forms and typed responses).

export const PASSWORD_MIN_LENGTH = 8;
export const PASSWORD_MAX_LENGTH = 72; // bcrypt ignores bytes after 72

const email = z.string().trim().toLowerCase().pipe(z.email('Email không hợp lệ').max(150));
const password = z
  .string()
  .min(PASSWORD_MIN_LENGTH, `Mật khẩu cần tối thiểu ${PASSWORD_MIN_LENGTH} ký tự`)
  .max(PASSWORD_MAX_LENGTH, `Mật khẩu tối đa ${PASSWORD_MAX_LENGTH} ký tự`);
const token = z.string().regex(/^[A-Za-z0-9_-]{32,128}$/, 'Liên kết không hợp lệ');

export const registerSchema = z.object({
  name: z.string().trim().min(1, 'Vui lòng nhập họ tên').max(100),
  email,
  password,
});
export type RegisterRequest = z.infer<typeof registerSchema>;

export const loginSchema = z.object({
  email,
  password: z.string().min(1, 'Vui lòng nhập mật khẩu').max(PASSWORD_MAX_LENGTH),
});
export type LoginRequest = z.infer<typeof loginSchema>;

export const emailOnlySchema = z.object({ email });
export type EmailOnlyRequest = z.infer<typeof emailOnlySchema>;

export const tokenOnlySchema = z.object({ token });
export type TokenOnlyRequest = z.infer<typeof tokenOnlySchema>;

export const resetPasswordSchema = z.object({ token, password });
export type ResetPasswordRequest = z.infer<typeof resetPasswordSchema>;

export type UserRole = 'developer' | 'admin';

/** Public view of a user. Never contains password hashes or tokens. */
export interface AuthUser {
  id: string;
  fullName: string;
  email: string;
  avatarUrl: string | null;
  role: UserRole;
  githubLogin: string | null;
}

export interface AuthSession {
  accessToken: string;
  /** Seconds until the access token expires. */
  expiresIn: number;
  user: AuthUser;
}

export interface MessageResponse {
  message: string;
}

/** GET /auth/providers: sign-in methods enabled on this deployment (FR-AUTH-04). */
export interface AuthProviders {
  github: boolean;
  google: boolean;
}
