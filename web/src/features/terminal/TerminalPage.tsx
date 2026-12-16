import '@xterm/xterm/css/xterm.css';

import {
  Badge,
  Box,
  Button,
  Group,
  Menu,
  ScrollArea,
  Stack,
  Text,
  useComputedColorScheme,
} from '@mantine/core';
import { IconArrowLeft, IconListDetails, IconPlugConnected, IconPlus } from '@tabler/icons-react';
import { useQuery } from '@tanstack/react-query';
import { FitAddon } from '@xterm/addon-fit';
import { type ITheme, Terminal } from '@xterm/xterm';
import { type SyntheticEvent, useEffect, useRef, useState } from 'react';

import { api, errorMessage } from '@/shared/api/client';
import { relativeTime } from '@/shared/lib/time';
import { ButtonLink } from '@/shared/ui/links';

import {
  type Target,
  type TerminalConnection,
  type TerminalState,
  connectTerminal,
  isEnded,
  terminalUrl,
} from './connection';
import { extraKeys, withCtrl } from './keys';

const themes: Record<'light' | 'dark', ITheme> = {
  light: {
    background: '#ffffff',
    foreground: '#1f2328',
    cursor: '#1f2328',
    selectionBackground: '#b4d5fe',
  },
  dark: {
    background: '#1a1b1e',
    foreground: '#d4d4d4',
    cursor: '#d4d4d4',
    selectionBackground: '#264f78',
  },
};

const fontFamily = 'ui-monospace, SFMono-Regular, Menlo, Consolas, "Noto Sans Mono", monospace';

function StatusBadge({ state }: { state: TerminalState }) {
  switch (state.kind) {
    case 'connecting':
      return (
        <Badge color="gray" variant="light">
          Connecting
        </Badge>
      );
    case 'running':
      return (
        <Badge color="teal" variant="dot">
          Connected
        </Badge>
      );
    case 'exited':
      return (
        <Badge color="gray" variant="light">
          Exited ({state.signal !== undefined ? `signal ${state.signal}` : (state.code ?? '?')})
        </Badge>
      );
    case 'failed':
      return (
        <Badge color="red" variant="light">
          Failed
        </Badge>
      );
    case 'closed':
      return (
        <Badge color="yellow" variant="light">
          Disconnected (still running)
        </Badge>
      );
  }
}

// キーの列を押しても、端末からフォーカスを外さない (スマートフォンのキーボードを閉じない)。
const keepFocus = (event: SyntheticEvent) => event.preventDefault();

function useVisibleHeight(): number | undefined {
  const [height, setHeight] = useState(() => window.visualViewport?.height);
  useEffect(() => {
    const viewport = window.visualViewport;
    if (!viewport) return;
    const update = () => setHeight(viewport.height);
    viewport.addEventListener('resize', update);
    return () => viewport.removeEventListener('resize', update);
  }, []);
  return height;
}

// マシンの PTY セッションの一覧。選ぶと、残っている出力の初めから読み直して戻る。
function ExecsMenu({ machine, onPick }: { machine: string; onPick: (exec: string) => void }) {
  const [opened, setOpened] = useState(false);
  const execs = useQuery({
    ...api.queryOptions('get', '/api/machines/{id}/execs', { params: { path: { id: machine } } }),
    enabled: opened,
  });
  const running = (execs.data?.execs ?? []).filter(
    (e) => e.tty && e.state === 'EXEC_STATE_RUNNING',
  );
  return (
    <Menu position="bottom-end" withinPortal opened={opened} onChange={setOpened}>
      <Menu.Target>
        <Button size="compact-sm" variant="default" leftSection={<IconListDetails size={14} />}>
          Sessions
        </Button>
      </Menu.Target>
      <Menu.Dropdown>
        <Menu.Label>Running terminal sessions</Menu.Label>
        {execs.isPending && <Menu.Item disabled>Loading…</Menu.Item>}
        {execs.error && <Menu.Item disabled>{errorMessage(execs.error)}</Menu.Item>}
        {execs.data && running.length === 0 && <Menu.Item disabled>None</Menu.Item>}
        {running.map((e) => (
          <Menu.Item key={e.exec_id} onClick={() => onPick(e.exec_id)}>
            <Text size="sm" ff="monospace">
              {e.argv.join(' ')}
            </Text>
            <Text size="xs" c="dimmed">
              {e.user || 'default user'} · started {relativeTime(e.started_ms)}
            </Text>
          </Menu.Item>
        ))}
      </Menu.Dropdown>
    </Menu>
  );
}

// マシンの端末。xterm は一つを使い続け、接続だけを張り替える (戻るときは続きを同じ画面に書く)。
export function TerminalPage({ machine, title }: { machine: string; title: string }) {
  const containerRef = useRef<HTMLDivElement>(null);
  const terminalRef = useRef<Terminal | null>(null);
  const fitRef = useRef<FitAddon | null>(null);
  const connectionRef = useRef<TerminalConnection | null>(null);
  const ctrlRef = useRef(false);
  const [ctrl, setCtrl] = useState(false);
  const [state, setState] = useState<TerminalState>({ kind: 'connecting' });
  // 切れたとき、戻る先 (exec と位置)。始まる前に切れたなら undefined。
  const [resume, setResume] = useState<{ exec: string; offset: number }>();
  // 何につなぐか。変えるたびに接続を張り替える (同じ値でも数を変えて張り替える)。
  const [target, setTarget] = useState<{ n: number; to: Target }>({ n: 0, to: {} });
  const scheme = useComputedColorScheme('dark');
  const schemeRef = useRef(scheme);
  const visibleHeight = useVisibleHeight();

  // 端末は一度だけ作る。
  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;
    const terminal = new Terminal({
      fontFamily,
      fontSize: 14,
      cursorBlink: true,
      scrollback: 5000,
      theme: themes[schemeRef.current],
    });
    const fit = new FitAddon();
    terminal.loadAddon(fit);
    terminal.open(container);
    fit.fit();
    const subscriptions = [
      terminal.onData((data) => {
        if (ctrlRef.current) {
          ctrlRef.current = false;
          setCtrl(false);
          connectionRef.current?.send(withCtrl(data));
          return;
        }
        connectionRef.current?.send(data);
      }),
      terminal.onBinary((data) =>
        connectionRef.current?.send(Uint8Array.from(data, (c) => c.charCodeAt(0) & 0xff)),
      ),
      terminal.onResize(({ cols, rows }) => connectionRef.current?.resize(cols, rows)),
    ];
    // 大きさが落ち着いてから合わせる (シェルに大きさの変更を何度も送らないように)。
    let timer: ReturnType<typeof setTimeout> | undefined;
    const observer = new ResizeObserver(() => {
      clearTimeout(timer);
      timer = setTimeout(() => fit.fit(), 100);
    });
    observer.observe(container);
    terminal.focus();
    terminalRef.current = terminal;
    fitRef.current = fit;
    return () => {
      clearTimeout(timer);
      observer.disconnect();
      for (const s of subscriptions) s.dispose();
      terminal.dispose();
      terminalRef.current = null;
      fitRef.current = null;
    };
  }, []);

  // 接続。
  useEffect(() => {
    const terminal = terminalRef.current;
    if (!terminal) return;
    fitRef.current?.fit();
    // 張り替えたあとに古い接続から届くもの (閉じた知らせなど) は捨てる。
    let current = true;
    let connection: TerminalConnection | undefined;
    connection = connectTerminal({
      url: terminalUrl(window.location.origin, machine, terminal.cols, terminal.rows, target.to),
      onOutput: (data) => {
        if (current) terminal.write(data);
      },
      onState: (next) => {
        if (!current) return;
        setState(next);
        // 始まった exec は、切れても失敗しても (ノードとの接続が切れたなど) マシンの中で
        // 動いている。終わったとき (exited) だけ戻る先がない。
        setResume(
          next.kind === 'closed' || next.kind === 'failed' ? connection?.resumePoint() : undefined,
        );
        // URL に入れた大きさは、つなぐあいだに変わりうる (画面の高さが落ち着く、フォントが
        // 読み込まれる)。始まったら今の大きさを送り直す。
        if (next.kind === 'running') {
          fitRef.current?.fit();
          connection?.resize(terminal.cols, terminal.rows);
        }
      },
    });
    connectionRef.current = connection;
    terminal.focus();
    return () => {
      current = false;
      connection.close();
    };
  }, [machine, target]);

  useEffect(() => {
    schemeRef.current = scheme;
    if (terminalRef.current) terminalRef.current.options.theme = themes[scheme];
  }, [scheme]);

  const switchTo = (to: Target, clear: boolean) => {
    if (clear) terminalRef.current?.reset();
    setTarget((t) => ({ n: t.n + 1, to }));
  };
  const reconnect = () => {
    if (resume) switchTo(resume, false);
  };
  const sendKey = (data: string) => {
    ctrlRef.current = false;
    setCtrl(false);
    connectionRef.current?.send(data);
    terminalRef.current?.focus();
  };

  const ended = isEnded(state);
  const canResume = resume !== undefined;
  const height = `calc(${visibleHeight ? `${visibleHeight}px` : '100dvh'} - var(--app-shell-header-offset, 0px) - var(--app-shell-footer-offset, 0px) - 2 * var(--mantine-spacing-md))`;

  return (
    <Stack gap="xs" h={height} mih={240}>
      <Group justify="space-between" wrap="nowrap" gap="xs">
        <Group gap="xs" wrap="nowrap" miw={0}>
          <ButtonLink
            to="/machines/$id"
            params={{ id: machine }}
            variant="subtle"
            size="compact-sm"
            px={4}
            aria-label="Back to the machine"
          >
            <IconArrowLeft size={16} />
          </ButtonLink>
          <Text fw={600} ff="monospace" truncate>
            {title}
          </Text>
          <StatusBadge state={state} />
        </Group>
        <Group gap="xs" wrap="nowrap">
          {canResume && (
            <Button
              size="compact-sm"
              leftSection={<IconPlugConnected size={14} />}
              onClick={reconnect}
            >
              Reconnect
            </Button>
          )}
          {ended && (
            <Button
              size="compact-sm"
              variant="default"
              leftSection={<IconPlus size={14} />}
              onClick={() => switchTo({}, true)}
            >
              New shell
            </Button>
          )}
          <ExecsMenu machine={machine} onPick={(exec) => switchTo({ exec, offset: 0 }, true)} />
        </Group>
      </Group>
      {state.kind === 'failed' && (
        <Text size="sm" c="red">
          {state.message}
        </Text>
      )}
      <Box
        ref={containerRef}
        flex={1}
        mih={0}
        p={4}
        bg={themes[scheme].background}
        style={{
          border: '1px solid var(--mantine-color-default-border)',
          borderRadius: 'var(--mantine-radius-md)',
          overflow: 'hidden',
        }}
      />
      <ScrollArea type="never">
        <Group gap={6} wrap="nowrap">
          <Button
            size="compact-sm"
            variant={ctrl ? 'filled' : 'default'}
            onMouseDown={keepFocus}
            onClick={() => {
              ctrlRef.current = !ctrl;
              setCtrl(!ctrl);
              terminalRef.current?.focus();
            }}
            aria-pressed={ctrl}
          >
            Ctrl
          </Button>
          {extraKeys.map((key) => (
            <Button
              key={key.label}
              size="compact-sm"
              variant="default"
              onMouseDown={keepFocus}
              onClick={() => sendKey(key.data)}
            >
              {key.label}
            </Button>
          ))}
        </Group>
      </ScrollArea>
    </Stack>
  );
}
