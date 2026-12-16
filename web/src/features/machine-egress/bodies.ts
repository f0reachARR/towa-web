// 画面の入力から、マシンの egress 欄と grant の本文を作る。
import { type Schemas, errorMessage } from '@/shared/api/client';

export interface SlotCredential {
  slot: string;
  credential: string;
}

export interface FieldsValues {
  // 空なら project の既定の profile。
  profile: string;
  rulesets: string[];
  credentials: SlotCredential[];
}

export function fromFields(f: Schemas['MachineEgressFields'] | null): FieldsValues {
  return {
    profile: f?.profile ?? '',
    rulesets: f?.rulesets ?? [],
    credentials: Object.entries(f?.credentials ?? {}).map(([slot, credential]) => ({
      slot,
      credential,
    })),
  };
}

// PUT は欄を丸ごと置き換えるので、フォームの全体から作る。空の欄は送らない (towa は知らない欄を断る)。
// 何もなければ null (project の既定の profile だけの欄)。
export function toFieldsBody(v: FieldsValues): Schemas['MachineEgressFieldsInput'] | null {
  const body: Schemas['MachineEgressFieldsInput'] = {};
  if (v.profile.trim()) body.profile = v.profile.trim();
  if (v.rulesets.length > 0) body.rulesets = v.rulesets;
  const credentials: Record<string, string> = {};
  for (const c of v.credentials) {
    if (c.slot.trim() && c.credential) credentials[c.slot.trim()] = c.credential;
  }
  if (Object.keys(credentials).length > 0) body.credentials = credentials;
  return Object.keys(body).length > 0 ? body : null;
}

export interface GrantRule {
  hosts: string[];
  // カンマか空白で区切った番号。空なら kanata の既定 (80 と 443)。
  ports: string;
}

export interface GrantValues {
  rules: GrantRule[];
  // 空なら machine が消えるまで。
  expiresIn: number | '';
  unit: 'minutes' | 'hours' | 'days';
}

const unitMs = { minutes: 60_000, hours: 3_600_000, days: 86_400_000 };

// ポートの欄を番号の並びにする。誤りなら文字列を返す。
export function parsePorts(text: string): number[] | string {
  const parts = text.split(/[\s,]+/).filter(Boolean);
  const ports: number[] = [];
  for (const p of parts) {
    const n = Number(p);
    if (!/^\d+$/.test(p) || n < 1 || n > 65535) return `Not a port: ${p}`;
    ports.push(n);
  }
  return ports;
}

export function toGrantBody(v: GrantValues, now = Date.now()): Schemas['EgressGrantCreate'] {
  const allow = v.rules.map((r) => {
    const ports = parsePorts(r.ports);
    const rule: Schemas['EgressGrantAllowRule'] = { hosts: r.hosts };
    if (Array.isArray(ports) && ports.length > 0) rule.ports = ports;
    return rule;
  });
  const body: Schemas['EgressGrantCreate'] = { allow };
  if (v.expiresIn !== '') body.expires_ms = now + Math.round(v.expiresIn * unitMs[v.unit]);
  return body;
}

// towa の誤りと、kanata が断ったときの問題 (`issues`) を行にする。
export function errorLines(error: unknown): {
  message: string;
  field?: string;
  issues: string[];
} {
  const e =
    typeof error === 'object' && error !== null && 'error' in error
      ? (error as { error: unknown }).error
      : undefined;
  const raw =
    typeof e === 'object' && e !== null && 'issues' in e && Array.isArray(e.issues) ? e.issues : [];
  const issues = raw.map((i: unknown) => {
    if (typeof i !== 'object' || i === null) return String(i);
    const { code, message, resource } = i as {
      code?: unknown;
      message?: unknown;
      resource?: unknown;
    };
    return [code, message, resource ? `(${String(resource)})` : '']
      .filter((x) => typeof x === 'string' && x !== '')
      .join(' ');
  });
  const field =
    typeof e === 'object' && e !== null && 'field' in e && typeof e.field === 'string'
      ? e.field
      : undefined;
  return { message: errorMessage(error), ...(field ? { field } : {}), issues };
}
