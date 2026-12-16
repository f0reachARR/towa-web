import type { ErrorBody, Schemas } from '@/shared/api/client';

// 運用者の画面を使えるか。主体が運用者でも、トークンに operator のスコープがなければ towa は断る。
export type OperatorState = 'operator' | 'not-operator' | 'no-scope';

export function operatorState(session: Schemas['WhoAmI']): OperatorState {
  if (!session.operator) return 'not-operator';
  return session.scopes.includes('operator') ? 'operator' : 'no-scope';
}

export function isNotFound(error: unknown): boolean {
  return (error as ErrorBody | undefined)?.error?.kind === 'NOT_FOUND';
}

// towa の主体の名前の規則 (`_` は ID と紛れるので使えない)。
const PRINCIPAL_NAME = /^[A-Za-z0-9.@-]{1,100}$/;

export function validPrincipalName(v: string): string | null {
  return PRINCIPAL_NAME.test(v) ? null : "1 to 100 of letters, digits, '-', '.' and '@'";
}

export const NAME = /^[a-z0-9][a-z0-9-]{0,62}$/;

export function validName(v: string): string | null {
  return NAME.test(v) ? null : '1 to 63 of a-z, 0-9 and -, not starting with -';
}

// operator: true は、Project に絞られず期限もないトークンからだけ作れる。
export function canMakeOperator(session: Schemas['WhoAmI']): boolean {
  return session.projects === null && session.expires_ms === null;
}

export interface OauthAppValues {
  name: string;
  client_id: string;
  device_authorization_url: string;
  token_url: string;
  slot: string;
  field: string;
}

// PUT は丸ごと書く。URL は空なら null (towa の既定、GitHub)。field は空なら書かない。
export function toPutOauthAppBody(v: OauthAppValues): Schemas['PutOauthAppRequest'] {
  const body: Schemas['PutOauthAppRequest'] = {
    client_id: v.client_id.trim(),
    device_authorization_url: v.device_authorization_url.trim() || null,
    token_url: v.token_url.trim() || null,
    slot: v.slot.trim(),
  };
  if (v.field.trim()) body.field = v.field.trim();
  return body;
}

export function oauthAppValues(app: Schemas['OauthApp']): OauthAppValues {
  return {
    name: app.name,
    client_id: app.client_id,
    device_authorization_url: app.device_authorization_url,
    token_url: app.token_url,
    slot: app.slot,
    field: app.field ?? '',
  };
}

// レジストリのホスト (ポートがあれば付ける)。towa は小文字にして扱う。
// 規則は towa の reference::is_host と同じ。
const LABEL = /^[A-Za-z0-9](?:[A-Za-z0-9-]{0,61}[A-Za-z0-9])?$/;

export function normalizeHost(v: string): string {
  return v.trim().toLowerCase();
}

export function isHost(s: string): boolean {
  const i = s.lastIndexOf(':');
  const host = i < 0 ? s : s.slice(0, i);
  const port = i < 0 ? undefined : s.slice(i + 1);
  return (
    host.length > 0 &&
    host.length <= 253 &&
    host.split('.').every((l) => LABEL.test(l)) &&
    (port === undefined || /^[0-9]{1,5}$/.test(port))
  );
}

export function validHost(v: string): string | null {
  return isHost(v.trim())
    ? null
    : 'A host name, with a port if any (ghcr.io, registry.example:5000)';
}

// `<ruleset>.<slot>`。towa は最初の `.` で分ける。
export function validSlot(v: string): string | null {
  const i = v.trim().indexOf('.');
  return i > 0 && i < v.trim().length - 1 ? null : '<ruleset>.<slot>';
}
