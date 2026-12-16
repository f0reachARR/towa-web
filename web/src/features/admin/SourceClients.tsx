import {
  Alert,
  Button,
  Card,
  Group,
  Loader,
  Stack,
  Switch,
  TagsInput,
  Text,
  TextInput,
} from '@mantine/core';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';

import { type Schemas, errorMessage, fetchClient } from '@/shared/api/client';
import { call } from '@/shared/api/call';
import { relativeTime } from '@/shared/lib/time';
import { ConfirmButton } from '@/shared/ui/ConfirmButton';

import { refetchSourceClients, sourceClientQuery } from './api';
import { isNotFound } from './body';

// 一つの source の登録を丸ごと書く。登録がなければ (404) 作る画面になる。
function SourceClientForm({
  source,
  current,
}: {
  source: string;
  current: Schemas['SourceClient'] | undefined;
}) {
  const queryClient = useQueryClient();
  const [names, setNames] = useState(current?.names ?? []);
  const [unix, setUnix] = useState(current?.unix ?? false);
  const [error, setError] = useState<string>();
  const [pending, setPending] = useState(false);
  const valid = names.length > 0 || unix;

  const save = async () => {
    setPending(true);
    setError(undefined);
    const result = await fetchClient.PUT('/api/v1/source-clients/{source}', {
      params: { path: { source } },
      body: { names, unix },
    });
    setPending(false);
    if (result.error) {
      setError(errorMessage(result.error));
      return;
    }
    refetchSourceClients(queryClient);
  };

  return (
    <Card withBorder padding="sm">
      <Stack gap="sm">
        <Group justify="space-between">
          <Text fw={500}>{source}</Text>
          <Text size="xs" c="dimmed">
            {current ? `changed ${relativeTime(current.updated_ms)}` : 'not registered'}
          </Text>
        </Group>
        {error && <Alert color="red">{error}</Alert>}
        <TagsInput
          label="Certificate names"
          description="DNS names of the client certificates that may claim this source (no wildcards)"
          value={names}
          onChange={setNames}
        />
        <Switch
          label="Also brokers over the Unix socket"
          checked={unix}
          onChange={(e) => setUnix(e.currentTarget.checked)}
        />
        {!valid && (
          <Text size="xs" c="red">
            Give at least one name, or allow the Unix socket.
          </Text>
        )}
        <Text size="xs" c="dimmed">
          Saving closes the source's open Watch streams.
        </Text>
        <Group justify="flex-end">
          {current && (
            <ConfirmButton
              title={`Remove the registration of ${source}?`}
              confirmLabel="Remove"
              message="No broker can claim this source any more, and its open Watch streams close."
              onConfirm={async () => {
                await call(
                  'remove the registration',
                  fetchClient.DELETE('/api/v1/source-clients/{source}', {
                    params: { path: { source } },
                  }),
                );
                refetchSourceClients(queryClient);
              }}
            >
              Remove
            </ConfirmButton>
          )}
          <Button disabled={!valid} loading={pending} onClick={() => void save()}>
            {current ? 'Save' : 'Register'}
          </Button>
        </Group>
      </Stack>
    </Card>
  );
}

function Loaded({ source }: { source: string }) {
  const query = useQuery(sourceClientQuery(source));
  if (query.isPending) return <Loader size="sm" />;
  if (query.error && !isNotFound(query.error)) {
    return <Alert color="red">{errorMessage(query.error)}</Alert>;
  }
  // towa の登録が変わったとき (updated_ms) だけ欄を今の値に戻す。読み直しのたびに戻すと書きかけが消える。
  return (
    <SourceClientForm
      key={query.error ? 'none' : query.data?.updated_ms}
      source={source}
      current={query.error ? undefined : query.data}
    />
  );
}

export function SourceClients() {
  const [text, setText] = useState('');
  const [source, setSource] = useState('');
  return (
    <Stack>
      <Text size="sm" c="dimmed">
        Which external brokers may serve an egress secret source (of kanata's grpc type). towa has
        no list; open one by the source's name.
      </Text>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          setSource(text.trim());
        }}
      >
        <Group align="flex-end" gap="xs" wrap="nowrap">
          <TextInput
            label="Secret source"
            style={{ flex: 1 }}
            value={text}
            onChange={(e) => setText(e.currentTarget.value)}
          />
          <Button type="submit" variant="default" disabled={text.trim() === ''}>
            Open
          </Button>
        </Group>
      </form>
      {source && <Loaded key={source} source={source} />}
    </Stack>
  );
}
