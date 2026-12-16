import type { Schemas } from '@/shared/api/client';

export type Webhook = Schemas['Webhook'];

export interface WebhookValues {
  url: string;
  kinds: string[];
  description: string;
  enabled: boolean;
}

// kinds の候補。EventKind の値と、その前置き (`machine.*`、`machine.egress_*` など)。
export function kindSuggestions(kinds: readonly string[]): string[] {
  const prefixes = new Set<string>();
  for (const k of kinds) {
    const [head, rest] = k.split('.', 2);
    prefixes.add(`${head}.*`);
    const sub = rest?.indexOf('_') ?? -1;
    if (rest && sub > 0) prefixes.add(`${head}.${rest.slice(0, sub)}_*`);
  }
  // 前置きが一つの kind にしか当たらないものは、kind そのものと変わらないので出さない。
  const useful = [...prefixes].filter(
    (p) => kinds.filter((k) => k.startsWith(p.slice(0, -1))).length > 1,
  );
  return [...useful.toSorted(), ...kinds];
}

export function toCreateWebhookBody(v: WebhookValues): Schemas['CreateWebhookRequest'] {
  const body: Schemas['CreateWebhookRequest'] = { url: v.url.trim() };
  if (v.kinds.length > 0) body.kinds = v.kinds;
  if (v.description.trim()) body.description = v.description.trim();
  return body;
}

const sameList = (a: string[], b: string[]) => a.join('\n') === b.join('\n');

// 変えたものだけを送る。URL か enabled を書くと towa は失敗の記録を消してすぐに試し直すので、
// 変えていないものは送らない。kinds の [] は「すべて」で、省くのとは違う。
export function toUpdateWebhookBody(
  current: Webhook,
  v: WebhookValues,
): Schemas['UpdateWebhookRequest'] {
  const body: Schemas['UpdateWebhookRequest'] = {};
  const url = v.url.trim();
  if (url !== current.url) body.url = url;
  if (!sameList(v.kinds, current.kinds)) body.kinds = v.kinds;
  const description = v.description.trim();
  if (description !== current.description) body.description = description;
  if (v.enabled !== current.enabled) body.enabled = v.enabled;
  return body;
}

export function validUrl(v: string): string | null {
  try {
    const u = new URL(v.trim());
    return u.protocol === 'http:' || u.protocol === 'https:' ? null : 'An http or https URL';
  } catch {
    return 'An http or https URL';
  }
}
