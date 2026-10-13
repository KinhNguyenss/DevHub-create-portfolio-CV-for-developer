import { BadRequestException } from '@nestjs/common';
import type { z } from 'zod';

/** Parses a request body with a shared zod schema; the first issue becomes the 400 message. */
export function parseBody<T extends z.ZodType>(schema: T, input: unknown): z.infer<T> {
  const result = schema.safeParse(input ?? {});
  if (result.success) return result.data;
  const message = result.error.issues[0]?.message ?? '';
  // Our schema messages are Vietnamese; zod's built-in ones are plain-ASCII English
  // (e.g. "Invalid input: expected string") and are replaced with a generic text.
  throw new BadRequestException(/[^ -~]/.test(message) ? message : 'Dữ liệu không hợp lệ');
}
