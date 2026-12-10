import { fillDays, isBot, referrerSource, vnDate } from './analytics.service.js';

describe('view analytics helpers', () => {
  it('uses Vietnam calendar days (UTC+7)', () => {
    expect(vnDate(Date.parse('2026-12-09T16:59:59Z'))).toBe('2026-12-09');
    expect(vnDate(Date.parse('2026-12-09T17:00:00Z'))).toBe('2026-12-10');
  });

  it('keeps only the referrer host', () => {
    expect(referrerSource(undefined, 'devhub.app')).toBe('direct');
    expect(referrerSource('', 'devhub.app')).toBe('direct');
    expect(referrerSource('not a url', 'devhub.app')).toBe('direct');
    expect(referrerSource('javascript:alert(1)', 'devhub.app')).toBe('direct');
    expect(referrerSource('https://www.LinkedIn.com/feed/?trk=secret', 'devhub.app')).toBe('linkedin.com');
    expect(referrerSource('https://devhub.app/workspace', 'devhub.app')).toBe('devhub');
  });

  it('treats crawlers and missing user agents as bots', () => {
    expect(isBot(undefined)).toBe(true);
    expect(isBot('Googlebot/2.1')).toBe(true);
    expect(isBot('facebookexternalhit/1.1')).toBe(true);
    expect(isBot('Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/140.0')).toBe(false);
  });

  it('fills empty days, oldest first', () => {
    const now = Date.parse('2026-12-10T05:00:00Z');
    expect(fillDays([{ day: '2026-12-09', count: 3 }], 3, now)).toEqual([
      { date: '2026-12-08', count: 0 },
      { date: '2026-12-09', count: 3 },
      { date: '2026-12-10', count: 0 },
    ]);
  });
});
