import type { Schemas } from '@/shared/api/client';

export interface Status {
  label: string;
  color: string;
  detail?: string;
}

// egress の設定がノードの kanata まで届いたか。データベースの版 (latest)、ノードが受け取った版、
// kanata に適用できた版を比べる。
export function egressStatus(egress: Schemas['NodeEgressStatus'] | null): Status {
  if (!egress) return { label: 'no report', color: 'gray' };
  if (egress.error) return { label: 'failed', color: 'red', detail: egress.error };
  if (egress.applied_version < egress.version) {
    return { label: 'applying', color: 'yellow' };
  }
  if (egress.version < egress.latest_version) {
    return { label: 'behind', color: 'yellow' };
  }
  return { label: 'in sync', color: 'teal' };
}

// towa-node の宛先は http:// か https:// の URL。
export function validEndpoint(v: string): string | null {
  try {
    const u = new URL(v.trim());
    return u.protocol === 'http:' || u.protocol === 'https:' ? null : 'An http:// or https:// URL';
  } catch {
    return 'An http:// or https:// URL';
  }
}

export const NAME = /^[a-z0-9][a-z0-9-]{0,62}$/;

// 運用者の画面を使えるか。主体が運用者でも、トークンに operator のスコープがなければ towa は断る。
export function canOperate(session: Schemas['WhoAmI']): boolean {
  return session.operator && session.scopes.includes('operator');
}
