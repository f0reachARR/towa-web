import { describe, expect, it } from 'vitest';

import { relativeTime } from './time';

describe('relativeTime', () => {
  it('reads towa milliseconds', () => {
    const now = 1_000_000_000_000;
    expect(relativeTime(now - 3 * 60_000, now)).toMatch(/3/);
    expect(relativeTime(now - 5 * 86_400_000, now)).toMatch(/5/);
  });
});
