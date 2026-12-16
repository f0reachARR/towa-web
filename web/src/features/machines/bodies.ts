// 書式の値から towa への要求の本文を作る。
import type { Schemas } from '@/shared/api/client';

import type { Machine } from './api';

export const NAME = /^[a-z0-9][a-z0-9-]{0,62}$/;
export const NAME_ERROR = '1 to 63 of a-z, 0-9 and -, not starting with -';

export interface PolicyValues {
  // 空は「suspend しない」。
  idle_suspend_mins: number | '';
  restore_policy: Schemas['RestorePolicy'];
}

export const policyValues = (m: Machine): PolicyValues => ({
  idle_suspend_mins: m.idle_suspend_secs ? m.idle_suspend_secs / 60 : '',
  restore_policy: m.restore_policy,
});

// 変えた欄だけを送る。restore_policy を送ると generation が上がるので、同じなら省く。
// idle_suspend_secs は null で切れ、省けば変わらない。
export function toPolicyChange(m: Machine, v: PolicyValues): Schemas['MachineChange'] {
  const body: Schemas['MachineChange'] = {};
  const idle = v.idle_suspend_mins === '' ? null : Math.round(v.idle_suspend_mins * 60);
  if (idle !== (m.idle_suspend_secs ?? null)) body.idle_suspend_secs = idle;
  if (v.restore_policy !== m.restore_policy) body.restore_policy = v.restore_policy;
  return body;
}

export interface CommitValues {
  name: string;
  tag: string;
  user: string;
}

export function toCommitBody(v: CommitValues): Schemas['CommitRequest'] {
  const body: Schemas['CommitRequest'] = {};
  if (v.name) body.name = v.name;
  if (v.tag) body.tag = v.tag;
  if (v.user.trim()) body.user = v.user.trim();
  return body;
}

// commit できるのは、望む状態が stopped で、ノードがその世代で stopped と報告したマシンだけ。
export const canCommit = (m: Machine) =>
  m.desired_state === 'stopped' &&
  m.observed.phase === 'stopped' &&
  m.observed.generation === m.generation;

export type TtlUnit = 'minutes' | 'hours' | 'days';
const unitSecs: Record<TtlUnit, number> = { minutes: 60, hours: 3600, days: 86400 };

// towa の Lease は 1 秒から 7 日。
export const MAX_TTL_SECS = 7 * 86400;

export const ttlSecs = (n: number, unit: TtlUnit) => Math.round(n * unitSecs[unit]);
