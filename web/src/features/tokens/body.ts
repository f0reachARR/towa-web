import type { Schemas } from '@/shared/api/client';

export type ExpiryUnit = 'hours' | 'days';

export interface TokenValues {
  scopes: Schemas['Scope'][];
  projects: string[];
  expires: number | '';
  unit: ExpiryUnit;
  holder: string;
  description: string;
}

const unitSecs: Record<ExpiryUnit, number> = { hours: 3600, days: 86400 };

// towa が受ける期限の上限 (10 年)。
export const MAX_EXPIRES_SECS = 10 * 365 * 86400;

export function expiresSecs(v: Pick<TokenValues, 'expires' | 'unit'>): number | undefined {
  return v.expires === '' ? undefined : Math.round(v.expires * unitSecs[v.unit]);
}

// 入れたものだけを送る。projects が空なら送らない (呼び出し元と同じ範囲になる)。
export function toCreateTokenBody(v: TokenValues): Schemas['CreateTokenRequest'] {
  const body: Schemas['CreateTokenRequest'] = { scopes: v.scopes };
  if (v.projects.length > 0) body.projects = v.projects;
  const secs = expiresSecs(v);
  if (secs !== undefined) body.expires_in_secs = secs;
  if (v.holder.trim()) body.holder = v.holder.trim();
  if (v.description.trim()) body.description = v.description.trim();
  return body;
}
