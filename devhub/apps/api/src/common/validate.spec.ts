import { BadRequestException } from '@nestjs/common';
import { loginSchema, registerSchema } from '@devhub/shared-types';
import { parseBody } from './validate.js';

function messageOf(fn: () => unknown): string {
  try {
    fn();
  } catch (err) {
    expect(err).toBeInstanceOf(BadRequestException);
    return (err as BadRequestException).message;
  }
  throw new Error('expected to throw');
}

describe('parseBody', () => {
  it('returns normalized data', () => {
    expect(parseBody(loginSchema, { email: ' Dev@Example.COM ', password: 'x' })).toEqual({ email: 'dev@example.com', password: 'x' });
  });

  it('uses our Vietnamese message', () => {
    expect(messageOf(() => parseBody(registerSchema, { name: 'A', email: 'a@b.co', password: 'short' }))).toContain('tối thiểu 8');
  });

  it('hides zod English defaults', () => {
    expect(messageOf(() => parseBody(loginSchema, undefined))).toBe('Dữ liệu không hợp lệ');
    expect(messageOf(() => parseBody(loginSchema, { email: 5, password: 'x' }))).toBe('Dữ liệu không hợp lệ');
  });
});
