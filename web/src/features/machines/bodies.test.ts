import { describe, expect, it } from 'vitest';

import type { Machine } from './api';
import { canCommit, policyValues, toCommitBody, toPolicyChange, ttlSecs } from './bodies';

const machine = (over: Partial<Machine> = {}): Machine =>
  ({
    id: 'mch_1',
    generation: 3,
    desired_state: 'running',
    observed: { phase: 'running', generation: 3, error: null },
    restore_policy: 'require',
    idle_suspend_secs: null,
    ...over,
  }) as Machine;

describe('toPolicyChange', () => {
  it('sends nothing when nothing changed', () => {
    const m = machine({ idle_suspend_secs: 600 });
    expect(toPolicyChange(m, policyValues(m))).toEqual({});
  });

  it('keeps seconds that are not whole minutes', () => {
    const m = machine({ idle_suspend_secs: 90 });
    expect(toPolicyChange(m, policyValues(m))).toEqual({});
    expect(toPolicyChange(m, { ...policyValues(m), restore_policy: 'cold_boot' })).toEqual({
      restore_policy: 'cold_boot',
    });
  });

  it('turns idle suspend off with null and on with seconds', () => {
    const m = machine({ idle_suspend_secs: 600 });
    expect(toPolicyChange(m, { idle_suspend_mins: '', restore_policy: 'require' })).toEqual({
      idle_suspend_secs: null,
    });
    expect(toPolicyChange(machine(), { idle_suspend_mins: 15, restore_policy: 'require' })).toEqual(
      { idle_suspend_secs: 900 },
    );
  });

  it('sends restore_policy only when it changed', () => {
    expect(
      toPolicyChange(machine(), { idle_suspend_mins: '', restore_policy: 'cold_boot' }),
    ).toEqual({ restore_policy: 'cold_boot' });
  });
});

describe('toCommitBody', () => {
  it('leaves out empty fields', () => {
    expect(toCommitBody({ name: '', tag: '', user: ' ' })).toEqual({});
    expect(toCommitBody({ name: 'snap', tag: 'stable', user: 'dev' })).toEqual({
      name: 'snap',
      tag: 'stable',
      user: 'dev',
    });
  });
});

describe('canCommit', () => {
  it('needs stopped as observed at the same generation', () => {
    expect(canCommit(machine())).toBe(false);
    const stopped = { desired_state: 'stopped', generation: 4 } as const;
    expect(
      canCommit(
        machine({ ...stopped, observed: { phase: 'stopped', generation: 3, error: null } }),
      ),
    ).toBe(false);
    expect(
      canCommit(
        machine({ ...stopped, observed: { phase: 'stopped', generation: 4, error: null } }),
      ),
    ).toBe(true);
  });
});

describe('ttlSecs', () => {
  it('converts units', () => {
    expect(ttlSecs(90, 'minutes')).toBe(5400);
    expect(ttlSecs(2, 'hours')).toBe(7200);
    expect(ttlSecs(7, 'days')).toBe(604800);
  });
});
