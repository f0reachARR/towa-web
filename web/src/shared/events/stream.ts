// 出来事 (`/api/v1/events/stream` の SSE) を一本の接続で受け、種類の接頭辞ごとに登録した処理に配る。
// ブラウザは同じサーバーへの接続の数に上限があるので、機能ごとに接続を張らない。
// towa は出来事の種類を SSE の event の名前にして送る。EventSource は名前ごとにしか受けられないので、
// スペックの EventKind の値すべてに受け口を置く。
import { eventKindValues } from '@/shared/api/schema';

export type LiveState = 'connecting' | 'live' | 'offline';

export type Listener = (data: unknown) => void;

// 種類の接頭辞 (`machine.`、`image.` など。`` ならすべて) → 処理。`resync` は、つながったときに呼ぶ。
export type Listeners = Record<string, Listener[]>;

export const RESYNC = 'resync';

// EventSource.CLOSED (テストの環境に EventSource がなくても読めるよう、値で持つ)。
const CLOSED = 2;

export interface StreamOptions {
  url: string;
  listeners: Listeners;
  onState: (state: LiveState) => void;
  kinds?: readonly string[];
  // 断られて閉じたあと、つなぎ直すまでの時間。
  retryMs?: number;
  // テストで差し替える。
  createSource?: (url: string) => EventSource;
}

export function matching(listeners: Listeners, kind: string): Listener[] {
  return Object.entries(listeners)
    .filter(([prefix]) => prefix !== RESYNC && kind.startsWith(prefix))
    .flatMap(([, list]) => list);
}

export function connectEvents({
  url,
  listeners,
  onState,
  kinds = eventKindValues,
  retryMs = 5000,
  createSource = (u) => new EventSource(u),
}: StreamOptions): () => void {
  let source: EventSource | undefined;
  let retry: ReturnType<typeof setTimeout> | undefined;
  let closed = false;

  const connect = () => {
    onState('connecting');
    source = createSource(url);
    source.addEventListener('open', () => {
      onState('live');
      // つなぎ直すあいだに出た出来事を取りこぼさないよう、つながったら読み直させる。
      for (const listener of listeners[RESYNC] ?? []) listener(undefined);
    });
    for (const kind of kinds) {
      const targets = matching(listeners, kind);
      if (targets.length === 0) continue;
      source.addEventListener(kind, (message) => {
        const data = parse((message as MessageEvent<string>).data);
        for (const listener of targets) listener(data);
      });
    }
    source.addEventListener('error', () => {
      // 切れたときはブラウザがつなぎ直す。断られた (401 など) ときは閉じるので、少し待ってから
      // 自分でつなぎ直す。
      if (source?.readyState === CLOSED && !closed) {
        onState('offline');
        retry = setTimeout(connect, retryMs);
      }
    });
  };

  connect();
  return () => {
    closed = true;
    source?.close();
    clearTimeout(retry);
  };
}

function parse(data: string): unknown {
  try {
    return JSON.parse(data);
  } catch {
    return data;
  }
}
