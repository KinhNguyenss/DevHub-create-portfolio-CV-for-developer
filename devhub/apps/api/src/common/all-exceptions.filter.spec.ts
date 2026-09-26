import { BadRequestException, HttpException, NotFoundException } from '@nestjs/common';
import { toErrorBody } from './all-exceptions.filter.js';

describe('toErrorBody', () => {
  it('keeps our own 4xx messages', () => {
    expect(toErrorBody(new BadRequestException('Slug đã tồn tại'))).toEqual({ statusCode: 400, error: 'BAD_REQUEST', message: 'Slug đã tồn tại' });
  });

  it('joins validation message arrays', () => {
    expect(toErrorBody(new BadRequestException(['a', 'b'])).message).toBe('a; b');
  });

  it('uses a generic message for default exceptions', () => {
    expect(toErrorBody(new NotFoundException()).message).toBe('Not Found');
  });

  it('never exposes details of unknown errors', () => {
    const body = toErrorBody(new Error('connect ECONNREFUSED 10.0.0.1:5432 password=xyz'));
    expect(body.statusCode).toBe(500);
    expect(JSON.stringify(body)).not.toMatch(/ECONNREFUSED|password/);
  });

  it('hides the message of 5xx HttpExceptions', () => {
    expect(toErrorBody(new HttpException('Gemini said: quota for key AIza...', 502)).message).not.toMatch(/Gemini|AIza/);
  });
});
