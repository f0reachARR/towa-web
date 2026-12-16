// egress の変更を towa が断ったときの誤りの中身。towa は kanata の問題 (`issues`) やシークレットの
// 届く宛先の増加 (`reach_growth`) を error の欄にそのまま置く。形は kanata が決めるので、知らない
// 欄があっても壊れないように読む。
import { errorMessage } from '@/shared/api/client';

export interface Issue {
  code: string;
  message: string;
  resource?: string;
  rule?: string;
  related_rule?: string;
  clients?: string[];
}

export interface ReachDestination {
  via?: string;
  rule?: string;
  slot?: string;
  hosts?: string[];
  ports?: number[];
  methods?: string[];
  paths?: string[];
  plaintext?: boolean;
}

export interface ReachGrowth {
  client: string;
  secret: string;
  added: ReachDestination[];
}

export interface ErrorInfo {
  kind?: string;
  message: string;
  field?: string;
  node?: string;
  issues: Issue[];
  reachGrowth: ReachGrowth[];
}

const isObject = (v: unknown): v is Record<string, unknown> =>
  typeof v === 'object' && v !== null && !Array.isArray(v);

const str = (v: unknown): string | undefined => (typeof v === 'string' ? v : undefined);

const strings = (v: unknown): string[] | undefined =>
  Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string') : undefined;

function toIssue(v: unknown): Issue | undefined {
  if (!isObject(v)) return undefined;
  return {
    code: str(v.code) ?? '',
    message: str(v.message) ?? JSON.stringify(v),
    resource: str(v.resource),
    rule: str(v.rule),
    related_rule: str(v.related_rule),
    clients: strings(v.clients),
  };
}

function toDestination(v: unknown): ReachDestination {
  if (!isObject(v)) return {};
  return {
    via: str(v.via),
    rule: str(v.rule),
    slot: str(v.slot),
    hosts: strings(v.hosts),
    ports: Array.isArray(v.ports)
      ? v.ports.filter((p): p is number => typeof p === 'number')
      : undefined,
    methods: strings(v.methods),
    paths: strings(v.paths),
    plaintext: v.plaintext === true ? true : undefined,
  };
}

function toGrowth(v: unknown): ReachGrowth | undefined {
  if (!isObject(v)) return undefined;
  return {
    client: str(v.client) ?? '',
    secret: str(v.secret) ?? '',
    added: Array.isArray(v.added) ? v.added.map(toDestination) : [],
  };
}

const defined = <T>(x: T | undefined): x is T => x !== undefined;

export function errorInfo(error: unknown): ErrorInfo {
  const e = isObject(error) && isObject(error.error) ? error.error : {};
  return {
    kind: str(e.kind),
    message: errorMessage(error),
    field: str(e.field),
    node: str(e.node),
    issues: Array.isArray(e.issues) ? e.issues.map(toIssue).filter(defined) : [],
    reachGrowth: Array.isArray(e.reach_growth) ? e.reach_growth.map(toGrowth).filter(defined) : [],
  };
}

// 宛先を一行の文字列にする (「api.example.com:443 GET /v1/**」など)。
export function describeDestination(d: ReachDestination): string {
  const hosts = (d.hosts ?? []).join(', ') || '*';
  const ports = d.ports && d.ports.length > 0 ? `:${d.ports.join(',')}` : '';
  const parts = [`${hosts}${ports}`];
  if (d.methods && d.methods.length > 0) parts.push(d.methods.join(','));
  if (d.paths && d.paths.length > 0) parts.push(d.paths.join(' '));
  if (d.plaintext) parts.push('(also plain HTTP)');
  return parts.join(' ');
}
