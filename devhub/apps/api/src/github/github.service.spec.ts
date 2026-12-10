import { cooldownMessage, pickFeatured } from './github.service.js';

describe('pickFeatured', () => {
  const repo = (id: string, stars: number, pushed: string, isFork = false) => ({ id, stars, isFork, pushedAt: new Date(pushed) });

  it('takes up to 6 non-fork repos by stars, then recency', () => {
    const repos = [
      repo('fork', 999, '2026-01-01', true),
      repo('a', 10, '2026-01-01'),
      repo('b', 10, '2026-06-01'),
      repo('c', 50, '2025-01-01'),
      repo('d', 0, '2026-01-01'),
      repo('e', 1, '2026-01-01'),
      repo('f', 2, '2026-01-01'),
      repo('g', 3, '2026-01-01'),
    ];
    expect(pickFeatured(repos)).toEqual(['c', 'b', 'a', 'g', 'f', 'e']);
  });

  it('handles empty input', () => {
    expect(pickFeatured([])).toEqual([]);
  });
});

describe('cooldownMessage', () => {
  it('rounds up to whole minutes', () => {
    expect(cooldownMessage(new Date(Date.now() + 61_000))).toContain('2 phút');
    expect(cooldownMessage(new Date(Date.now() - 1000))).toContain('1 phút');
  });
});
