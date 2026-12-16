import { describe, expect, it } from 'vitest';

import { MiB } from '@/shared/lib/bytes';

import { toCreateBody } from './CreateMachine';

const base = {
  template: 'gv',
  name: '',
  desired_state: 'running' as const,
  shared_with: [],
  override: false,
  vcpus: 2,
  memory_gib: 2,
  disk_gib: 10,
  idle_suspend_mins: '' as const,
};

describe('toCreateBody', () => {
  it('sends only what was set', () => {
    expect(toCreateBody(base)).toEqual({ template: 'gv', desired_state: 'running' });
  });

  it('rounds sizes to whole MiB, as towa requires', () => {
    const body = toCreateBody({ ...base, override: true, memory_gib: 0.33, disk_gib: 1.1 });
    expect(body.resources!.memory_bytes % MiB).toBe(0);
    expect(body.resources!.disk_bytes % MiB).toBe(0);
  });
});
