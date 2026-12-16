import {
  Alert,
  Anchor,
  Badge,
  Button,
  Card,
  Code,
  CopyButton,
  Group,
  Loader,
  Modal,
  SegmentedControl,
  Select,
  Stack,
  Text,
  TextInput,
} from '@mantine/core';
import { useForm } from '@mantine/form';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect, useState } from 'react';

import { errorMessage, fetchClient } from '@/shared/api/client';
import { newKey } from '@/shared/api/call';
import { relativeTime } from '@/shared/lib/time';

import {
  type Login,
  credentialsQuery,
  loginQuery,
  oauthAppsQuery,
  projectsQuery,
  refetchEgress,
} from './api';
import { type LoginValues, safeHttpUrl, toLoginBody } from './bodies';

const stateColor: Record<Login['state'], string> = {
  pending: 'blue',
  completed: 'teal',
  denied: 'red',
  expired: 'gray',
  failed: 'red',
};

// OAuth App のデバイスフローでログインを始める。`redo` を渡すと、その Credential のログインのやり直し。
export function StartLogin({
  opened,
  redo,
  onClose,
  onStarted,
}: {
  opened: boolean;
  redo?: { credential: string; app: string };
  onClose: () => void;
  onStarted: (login: Login) => void;
}) {
  const apps = useQuery({ ...oauthAppsQuery(), enabled: opened });
  const projects = useQuery({ ...projectsQuery(), enabled: opened });
  const credentials = useQuery({ ...credentialsQuery(), enabled: opened });
  const [error, setError] = useState<string>();
  const [pending, setPending] = useState(false);
  const form = useForm<LoginValues>({
    initialValues: {
      app: redo?.app ?? '',
      mode: redo ? 'redo' : 'new',
      project: '',
      credential: redo?.credential ?? '',
      description: '',
    },
    validate: {
      app: (v) => (v ? null : 'Pick an OAuth app'),
      credential: (v, values) => (values.mode === 'redo' && !v ? 'Pick a credential' : null),
      description: (v) => (new TextEncoder().encode(v).length > 500 ? 'Up to 500 bytes' : null),
    },
  });
  const v = form.values;
  // やり直せるのは、同じ OAuth App のログインで作った、取り消されていない Credential。
  const redoable = (credentials.data?.credentials ?? []).filter(
    (c) => !c.revoked && c.login?.app === v.app,
  );

  const submit = form.onSubmit(async (values) => {
    setPending(true);
    setError(undefined);
    const result = await fetchClient.POST('/api/v1/logins', {
      params: { header: newKey() },
      body: toLoginBody(values),
    });
    setPending(false);
    if (result.error || !result.data) {
      setError(errorMessage(result.error));
      return;
    }
    form.reset();
    onStarted(result.data);
  });

  return (
    <Modal opened={opened} onClose={onClose} title="Log in with an OAuth app">
      <form onSubmit={submit}>
        <Stack>
          {error && <Alert color="red">{error}</Alert>}
          <Select
            label="OAuth app"
            data={(apps.data?.oauth_apps ?? []).map((a) => ({
              value: a.name,
              label: `${a.name} (${a.slot})`,
            }))}
            nothingFoundMessage={apps.isPending ? 'Loading…' : 'No OAuth apps'}
            searchable
            {...form.getInputProps('app')}
            onChange={(value) => {
              form.setFieldValue('app', value ?? '');
              // 選んだ Credential は前の App のもの。
              form.setFieldValue('credential', '');
            }}
          />
          {apps.error && (
            <Text size="xs" c="red">
              {errorMessage(apps.error)}
            </Text>
          )}
          <SegmentedControl
            data={[
              { value: 'new', label: 'New credential' },
              { value: 'redo', label: 'Log in again' },
            ]}
            {...form.getInputProps('mode')}
          />
          {v.mode === 'new' ? (
            <Select
              label="Shared with project"
              description="Empty: a personal credential. Sharing needs the project's admin."
              data={(projects.data?.projects ?? []).map((p) => ({ value: p.id, label: p.name }))}
              clearable
              searchable
              {...form.getInputProps('project')}
              onChange={(value) => form.setFieldValue('project', value ?? '')}
            />
          ) : (
            <Select
              label="Credential"
              description="One made by a login with this app"
              data={redoable.map((c) => ({ value: c.id, label: c.description || c.id }))}
              nothingFoundMessage="None for this app"
              searchable
              {...form.getInputProps('credential')}
              onChange={(value) => form.setFieldValue('credential', value ?? '')}
            />
          )}
          <TextInput label="Description" {...form.getInputProps('description')} />
          <Group justify="flex-end">
            <Button type="button" variant="default" onClick={onClose}>
              Cancel
            </Button>
            <Button type="submit" loading={pending}>
              Start
            </Button>
          </Group>
        </Stack>
      </form>
    </Modal>
  );
}

// 始めたログインの進み。コードと入力先は始めたときの応答のものを見せる (pending を過ぎると towa は null を返す)。
// 状態は pending のあいだ読み直す。credential.login_* の出来事でも読み直す (feature.ts)。
export function LoginProgress({ started, onDismiss }: { started: Login; onDismiss: () => void }) {
  const queryClient = useQueryClient();
  // pending のあいだだけ読み直す。読めなくなったか、コードの期限を過ぎたらやめる。
  const { data } = useQuery({
    ...loginQuery(started.id),
    refetchInterval: (query) => {
      const state = query.state.data?.state ?? 'pending';
      const expires = query.state.data?.expires_ms ?? started.expires_ms;
      // 期限のあと towa が expired にするまで少し読み続ける (出来事の流れが切れていても止まらないよう)。
      return state === 'pending' && query.state.status !== 'error' && Date.now() < expires + 30_000
        ? 3000
        : false;
    },
  });
  const login = data ?? started;
  // 今の時刻。期限を過ぎたコードは、towa が expired にする前でも使えないものとして見せる。
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 5000);
    return () => clearInterval(timer);
  }, []);
  const lapsed = login.state === 'pending' && now >= login.expires_ms + 30_000;
  const done = login.state !== 'pending' || lapsed;
  const href = safeHttpUrl(started.verification_uri);

  useEffect(() => {
    if (done) refetchEgress(queryClient);
  }, [done, queryClient]);

  return (
    <Card withBorder>
      <Stack gap="xs">
        <Group justify="space-between">
          <Group gap="xs">
            <Text fw={500}>Login with {login.app}</Text>
            <Badge variant="light" color={lapsed ? 'gray' : stateColor[login.state]}>
              {lapsed ? 'expired' : login.state}
            </Badge>
            {!done && <Loader size="xs" />}
          </Group>
          {/* 待っているあいだは閉じさせない: towa にはログインの一覧がなく、閉じるとコードを失う。 */}
          {done && (
            <Button type="button" variant="subtle" size="compact-sm" onClick={onDismiss}>
              Close
            </Button>
          )}
        </Group>
        {!done && (
          <>
            <Text size="sm">
              Open{' '}
              {href ? (
                <Anchor href={href} target="_blank" rel="noopener noreferrer">
                  {started.verification_uri}
                </Anchor>
              ) : (
                <Code>{started.verification_uri}</Code>
              )}{' '}
              and enter this code (expires {relativeTime(login.expires_ms)}):
            </Text>
            <Group gap="xs">
              <Code fz="lg" fw={700}>
                {started.user_code}
              </Code>
              <CopyButton value={started.user_code ?? ''}>
                {({ copied, copy }) => (
                  <Button type="button" variant="default" size="compact-sm" onClick={copy}>
                    {copied ? 'Copied' : 'Copy'}
                  </Button>
                )}
              </CopyButton>
            </Group>
          </>
        )}
        {login.state === 'completed' && (
          <Text size="sm">
            The credential {login.credential ? <Code>{login.credential}</Code> : null} holds the
            token now.
          </Text>
        )}
        {login.error && (
          <Text size="sm" c="red">
            {login.error}
          </Text>
        )}
      </Stack>
    </Card>
  );
}
