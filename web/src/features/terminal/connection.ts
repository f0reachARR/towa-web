// 端末の WebSocket (`/api/machines/{id}/terminal`、docs/design.md の「端末」)。バイナリのフレームは
// 端末の入力と出力、テキストのフレームは JSON。towa の exec は接続が切れても動き続けるので、
// 受け取った出力の位置 (stdout の offset) を数えておき、同じ exec にその位置から戻れるようにする。
// 何も打たないあいだに途中のリバースプロキシに切られないよう、ping のフレームを送り続ける
// (ブラウザからは制御フレームの Ping を送れない)。

// ping のフレームを送る間隔。nginx などの既定の待ち時間 (60 秒) より短くする。
export const PING_INTERVAL_MS = 30_000;

type ClientFrame = { type: 'resize'; cols: number; rows: number } | { type: 'ping' };

type ServerFrame =
  | { type: 'started'; exec_id: string; offset: number }
  | { type: 'offset'; offset: number }
  | { type: 'exit'; code?: number; signal?: number }
  | { type: 'error'; message: string }
  | { type: 'pong' };

export type TerminalState =
  | { kind: 'connecting' }
  | { kind: 'running' }
  | { kind: 'exited'; code?: number; signal?: number }
  | { kind: 'failed'; message: string }
  // exec が終わる前に接続が切れた。exec はマシンの中で動き続けている。
  | { kind: 'closed' };

// 新しいシェルか、既にある exec のどこから読むか。
export type Target = { shell?: string } | { exec: string; offset: number };

export interface TerminalConnection {
  send(data: string | Uint8Array): void;
  resize(cols: number, rows: number): void;
  close(): void;
  // 戻るときに要るもの：exec の ID と、次に読む位置。始まる前なら undefined。
  resumePoint(): { exec: string; offset: number } | undefined;
}

export function terminalUrl(
  origin: string,
  machine: string,
  cols: number,
  rows: number,
  target: Target,
): string {
  const url = new URL(`/api/machines/${encodeURIComponent(machine)}/terminal`, origin);
  url.protocol = url.protocol === 'https:' ? 'wss:' : 'ws:';
  const params = new URLSearchParams({ cols: String(cols), rows: String(rows) });
  if ('exec' in target) {
    params.set('exec', target.exec);
    params.set('offset', String(target.offset));
  } else if (target.shell) {
    params.set('shell', target.shell);
  }
  url.search = params.toString();
  return url.toString();
}

export const isEnded = (state: TerminalState) =>
  state.kind === 'exited' || state.kind === 'failed' || state.kind === 'closed';

export function connectTerminal({
  url,
  onOutput,
  onState,
  createSocket = (target) => new WebSocket(target),
}: {
  url: string;
  onOutput: (data: Uint8Array) => void;
  onState: (state: TerminalState) => void;
  createSocket?: (url: string) => WebSocket;
}): TerminalConnection {
  const encoder = new TextEncoder();
  const socket = createSocket(url);
  socket.binaryType = 'arraybuffer';
  let state: TerminalState = { kind: 'connecting' };
  let exec: string | undefined;
  let position = 0;
  const setState = (next: TerminalState) => {
    state = next;
    onState(next);
  };
  onState(state);

  let pinger: ReturnType<typeof setInterval> | undefined;
  const stopPinging = () => clearInterval(pinger);
  const open = () => socket.readyState === WebSocket.OPEN;
  const sendFrame = (frame: ClientFrame) => {
    if (open()) socket.send(JSON.stringify(frame));
  };
  socket.addEventListener('open', () => {
    pinger = setInterval(() => sendFrame({ type: 'ping' }), PING_INTERVAL_MS);
  });
  socket.addEventListener('message', (event: MessageEvent) => {
    // テキストでなければバイナリ (binaryType が arraybuffer なので ArrayBuffer)。instanceof で
    // 確かめないのは、別の realm の ArrayBuffer (テストの環境など) を見落とさないため。
    if (typeof event.data !== 'string') {
      const data = new Uint8Array(event.data as ArrayBuffer);
      position += data.byteLength;
      onOutput(data);
      return;
    }
    let frame: ServerFrame;
    try {
      frame = JSON.parse(event.data) as ServerFrame;
    } catch {
      return;
    }
    switch (frame.type) {
      case 'started':
        exec = frame.exec_id;
        position = frame.offset;
        setState({ kind: 'running' });
        break;
      case 'offset':
        position = frame.offset;
        break;
      case 'exit':
        setState({ kind: 'exited', code: frame.code, signal: frame.signal });
        break;
      case 'error':
        setState({ kind: 'failed', message: frame.message });
        break;
      case 'pong':
        break;
    }
  });
  socket.addEventListener('close', () => {
    stopPinging();
    if (isEnded(state)) return;
    // 切り替える前に断られた (セッションがない、マシンの ID が違う)。ブラウザは理由を見せない。
    if (state.kind === 'connecting') {
      setState({
        kind: 'failed',
        message: 'Could not open the terminal. Check that you are signed in.',
      });
      return;
    }
    setState({ kind: 'closed' });
  });

  return {
    send(data) {
      if (open()) socket.send(typeof data === 'string' ? encoder.encode(data) : data);
    },
    resize(cols, rows) {
      sendFrame({ type: 'resize', cols, rows });
    },
    close() {
      stopPinging();
      socket.close();
    },
    resumePoint() {
      return exec === undefined ? undefined : { exec, offset: position };
    },
  };
}
