import { afterEach, describe, expect, it, vi } from 'vitest';

import { PING_INTERVAL_MS, type TerminalState, connectTerminal, terminalUrl } from './connection';

// WebSocket の代わり。テストからフレームを流し、送られたものを覚える。
class FakeSocket extends EventTarget {
  binaryType = 'blob';
  readyState: number = WebSocket.CONNECTING;
  sent: (string | Uint8Array)[] = [];
  send(data: string | Uint8Array) {
    this.sent.push(data);
  }
  close() {}
  open() {
    this.readyState = WebSocket.OPEN;
    this.dispatchEvent(new Event('open'));
  }
  receive(data: string | ArrayBuffer) {
    this.dispatchEvent(new MessageEvent('message', { data }));
  }
  drop() {
    this.readyState = WebSocket.CLOSED;
    this.dispatchEvent(new CloseEvent('close'));
  }
}

function setup() {
  const socket = new FakeSocket();
  const states: TerminalState[] = [];
  const output: string[] = [];
  const decoder = new TextDecoder();
  const connection = connectTerminal({
    url: 'ws://towa.test/api/machines/m/terminal',
    onOutput: (data) => output.push(decoder.decode(data)),
    onState: (state) => states.push(state),
    createSocket: () => socket as unknown as WebSocket,
  });
  return { socket, states, output, connection };
}

const bytes = (s: string) => new TextEncoder().encode(s).buffer as ArrayBuffer;

describe('terminalUrl', () => {
  it('names a new shell or where to come back to', () => {
    expect(terminalUrl('https://towa.example', 'mch_1', 100, 30, {})).toBe(
      'wss://towa.example/api/machines/mch_1/terminal?cols=100&rows=30',
    );
    expect(
      terminalUrl('http://127.0.0.1:7900', 'mch_1', 80, 24, { exec: 'ex_1', offset: 42 }),
    ).toBe('ws://127.0.0.1:7900/api/machines/mch_1/terminal?cols=80&rows=24&exec=ex_1&offset=42');
  });
});

describe('connectTerminal', () => {
  it('relays bytes and counts where the output got to', () => {
    const { socket, states, output, connection } = setup();
    expect(socket.binaryType).toBe('arraybuffer');
    expect(connection.resumePoint()).toBeUndefined();
    socket.open();
    socket.receive('{"type":"started","exec_id":"ex_1","offset":0}');
    socket.receive(bytes('$ '));
    socket.receive(bytes('ls\r\n'));
    connection.send('ls\r');
    connection.resize(120, 40);
    expect(output).toEqual(['$ ', 'ls\r\n']);
    expect(connection.resumePoint()).toEqual({ exec: 'ex_1', offset: 6 });
    expect(new TextDecoder().decode(socket.sent[0] as Uint8Array)).toBe('ls\r');
    expect(socket.sent[1]).toBe('{"type":"resize","cols":120,"rows":40}');
    socket.drop();
    expect(states.map((s) => s.kind)).toEqual(['connecting', 'running', 'closed']);
  });

  it('moves its count when the node skips output it no longer has', () => {
    const { socket, connection } = setup();
    socket.open();
    socket.receive('{"type":"started","exec_id":"ex_1","offset":10}');
    socket.receive('{"type":"offset","offset":500}');
    socket.receive(bytes('abc'));
    expect(connection.resumePoint()).toEqual({ exec: 'ex_1', offset: 503 });
  });

  it('keeps how the exec ended', () => {
    const { socket, states } = setup();
    socket.open();
    socket.receive('{"type":"started","exec_id":"ex_1","offset":0}');
    socket.receive('{"type":"exit","code":0}');
    socket.drop();
    expect(states.at(-1)).toEqual({ kind: 'exited', code: 0, signal: undefined });
  });

  it('keeps the error from towa-web', () => {
    const { socket, states } = setup();
    socket.open();
    socket.receive('{"type":"error","message":"a data plane token: 409"}');
    socket.drop();
    expect(states.at(-1)).toEqual({ kind: 'failed', message: 'a data plane token: 409' });
  });

  it('explains a refused upgrade', () => {
    const { socket, states } = setup();
    socket.drop();
    expect(states.at(-1)?.kind).toBe('failed');
  });

  describe('ping', () => {
    afterEach(() => {
      vi.useRealTimers();
    });

    it('keeps sending ping while open and stops after close', () => {
      vi.useFakeTimers();
      const { socket } = setup();
      socket.open();
      vi.advanceTimersByTime(PING_INTERVAL_MS * 2);
      expect(socket.sent).toEqual(['{"type":"ping"}', '{"type":"ping"}']);
      socket.drop();
      vi.advanceTimersByTime(PING_INTERVAL_MS * 2);
      expect(socket.sent).toHaveLength(2);
    });
  });
});
