import { describe, expect, it } from 'vitest';

import { GiB, formatBytes } from './bytes';

describe('formatBytes', () => {
  it('picks the largest whole unit', () => {
    expect(formatBytes(512)).toBe('512 B');
    expect(formatBytes(2 * GiB)).toBe('2 GiB');
    expect(formatBytes(1.5 * GiB)).toBe('1.5 GiB');
  });
});
