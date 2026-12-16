// 画面の入力から towa への本文を作る。テストしやすいように描画から分ける。
import type { Schemas } from '@/shared/api/client';

import type { Kind } from './api';

// towa の名前の規則 (egress の資源の PUT はこれでなければ断る)。
export const NAME = /^[a-z0-9][a-z0-9-]{0,62}$/;
export const NAME_ERROR = '1 to 63 of a-z, 0-9 and -, not starting with -';

export type ResourceBody =
  | Schemas['EgressSecretSourceBody']
  | Schemas['EgressRulesetBody']
  | Schemas['EgressProfileBody'];

// 書き始めの雛形。kanata の設定のその資源の JSON (docs/design/egress-config.md)。
const templates: Record<Kind, unknown> = {
  'secret-sources': { type: 'env' },
  rulesets: {
    description: 'Example API with a token',
    slots: { token: { placeholder: 'tok_{id}' } },
    allow: [{ hosts: ['example.com'] }],
    inject: [{ slot: 'token', hosts: ['api.example.com'], header: 'authorization' }],
  },
  profiles: { rulesets: [], mode: 'enforce', hint: 'ask an operator for access to {host}' },
};

export const templateText = (kind: Kind) => JSON.stringify(templates[kind], null, 2);

// 欄の文字列を資源の本文にする。towa は JSON のオブジェクトしか受けない。
export function parseResourceBody(
  text: string,
): { body: ResourceBody; error?: undefined } | { body?: undefined; error: string } {
  let value: unknown;
  try {
    value = JSON.parse(text);
  } catch {
    return { error: 'Not valid JSON' };
  }
  if (typeof value !== 'object' || value === null || Array.isArray(value)) {
    return { error: 'The body must be a JSON object' };
  }
  return { body: value as ResourceBody };
}

export interface FieldValue {
  name: string;
  value: string;
}

export interface CredentialValues {
  // held: towa-broker が値を持つ。ref: kanata が読める値を source と ref で指す (運用者だけ)。
  mode: 'held' | 'ref';
  slot: string;
  description: string;
  owner: string;
  project: string;
  source: string;
  ref: string;
  // slot に fields があれば fields、なければ value 一つ。
  shape: 'value' | 'fields';
  value: string;
  fields: FieldValue[];
}

export function toCredentialBody(
  v: CredentialValues,
): Schemas['CredentialCreateRef'] | Schemas['CredentialCreateHeld'] {
  const common = {
    slot: v.slot.trim(),
    ...(v.description.trim() ? { description: v.description.trim() } : {}),
    ...(v.project ? { project: v.project } : {}),
  };
  if (v.mode === 'ref') {
    return { ...common, owner: v.owner.trim(), source: v.source, ref: v.ref };
  }
  const owner = v.owner.trim() ? { owner: v.owner.trim() } : {};
  if (v.shape === 'fields') {
    const fields: Record<string, string> = {};
    for (const f of v.fields) {
      if (f.name.trim()) fields[f.name.trim()] = f.value;
    }
    return { ...common, ...owner, fields };
  }
  return { ...common, ...owner, value: v.value };
}

// ruleset の本文から slot の fields の名前を読む。fields のない slot、知らない slot は undefined。
export function slotFields(
  rulesets: { name: string; body: Record<string, unknown> | null }[],
  slot: string,
): string[] | undefined {
  const dot = slot.indexOf('.');
  if (dot < 0) return undefined;
  const ruleset = rulesets.find((r) => r.name === slot.slice(0, dot));
  const slots = ruleset?.body?.slots;
  if (typeof slots !== 'object' || slots === null) return undefined;
  const def = (slots as Record<string, unknown>)[slot.slice(dot + 1)];
  if (typeof def !== 'object' || def === null) return undefined;
  const fields = (def as Record<string, unknown>).fields;
  if (typeof fields !== 'object' || fields === null) return undefined;
  return Object.keys(fields);
}

// ruleset の本文から、Credential に使える slot (`<ruleset>.<slot>`) をすべて挙げる。
export function allSlots(rulesets: { name: string; body: Record<string, unknown> | null }[]) {
  return rulesets.flatMap((r) => {
    const slots = r.body?.slots;
    return typeof slots === 'object' && slots !== null
      ? Object.keys(slots).map((s) => `${r.name}.${s}`)
      : [];
  });
}

export interface LoginValues {
  app: string;
  // new: 新しい Credential を作る。redo: 既にある Credential のログインをやり直す。
  mode: 'new' | 'redo';
  project: string;
  credential: string;
  description: string;
}

export function toLoginBody(v: LoginValues): Schemas['StartLoginRequest'] {
  const body: Schemas['StartLoginRequest'] = { app: v.app };
  if (v.mode === 'redo') body.credential = v.credential;
  else if (v.project) body.project = v.project;
  if (v.description.trim()) body.description = v.description.trim();
  return body;
}

// OAuth の入力先は外から来る値なので、http(s) のときだけリンクにする (javascript: などを踏ませない)。
export function safeHttpUrl(uri: string | null | undefined): string | undefined {
  if (!uri) return undefined;
  try {
    const url = new URL(uri);
    return url.protocol === 'https:' || url.protocol === 'http:' ? url.href : undefined;
  } catch {
    return undefined;
  }
}
