import { Badge, Button, Code, Group, Stack, Table, Text } from '@mantine/core';
import { IconLogin, IconPlus } from '@tabler/icons-react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';

import { fetchClient } from '@/shared/api/client';
import { call } from '@/shared/api/call';
import { relativeTime } from '@/shared/lib/time';
import { ConfirmButton } from '@/shared/ui/ConfirmButton';
import { QueryState } from '@/shared/ui/QueryState';
import { Toolbar } from '@/shared/ui/Toolbar';

import { type Credential, type Login, credentialsQuery, refetchEgress } from './api';
import { CreateCredential } from './CreateCredential';
import { LoginProgress, StartLogin } from './Logins';

function LoginCell({ c }: { c: Credential }) {
  if (!c.login) return <Text size="sm">—</Text>;
  return (
    <Stack gap={0}>
      <Text size="sm">
        {c.login.app}
        {c.login.state ? ` · ${c.login.state}` : ''}
      </Text>
      {c.login.expires_ms !== null && (
        <Text size="xs" c="dimmed">
          token expires {relativeTime(c.login.expires_ms)}
        </Text>
      )}
      {c.login.error && (
        <Text size="xs" c="red">
          {c.login.error}
        </Text>
      )}
    </Stack>
  );
}

export function Credentials() {
  const queryClient = useQueryClient();
  const { data, isPending, isFetching, error, refetch } = useQuery(credentialsQuery());
  const [creating, setCreating] = useState(false);
  // ログインを始める画面。redo があればその Credential のやり直し。
  const [starting, setStarting] = useState<{ redo?: { credential: string; app: string } }>();
  const [started, setStarted] = useState<Login[]>([]);
  const list = data?.credentials ?? [];

  const revoke = async (id: string) => {
    await call(
      'revoke the credential',
      fetchClient.DELETE('/api/v1/credentials/{id}', { params: { path: { id } } }),
    );
    refetchEgress(queryClient);
  };

  return (
    <Stack>
      <Toolbar reloading={isFetching} onReload={() => void refetch()}>
        <Group gap="xs">
          <Button
            size="compact-sm"
            leftSection={<IconPlus size={14} />}
            onClick={() => setCreating(true)}
          >
            New
          </Button>
          <Button
            size="compact-sm"
            variant="default"
            leftSection={<IconLogin size={14} />}
            onClick={() => setStarting({})}
          >
            Log in
          </Button>
        </Group>
      </Toolbar>
      {started.map((l) => (
        <LoginProgress
          key={l.id}
          started={l}
          onDismiss={() => setStarted((s) => s.filter((x) => x.id !== l.id))}
        />
      ))}
      {list.length === 0 ? (
        <QueryState
          pending={isPending}
          error={error}
          empty
          emptyText="No credentials you can see"
        />
      ) : (
        <Table.ScrollContainer minWidth={760}>
          <Table>
            <Table.Thead>
              <Table.Tr>
                <Table.Th>Credential</Table.Th>
                <Table.Th>Slot</Table.Th>
                <Table.Th>Owner</Table.Th>
                <Table.Th>Shared with</Table.Th>
                <Table.Th>Login</Table.Th>
                <Table.Th>State</Table.Th>
                <Table.Th />
              </Table.Tr>
            </Table.Thead>
            <Table.Tbody>
              {list.map((c) => (
                <Table.Tr key={c.id}>
                  <Table.Td>
                    <Text size="sm">{c.description || c.id}</Text>
                    <Text size="xs" c="dimmed" ff="monospace">
                      {c.id}
                    </Text>
                  </Table.Td>
                  <Table.Td>
                    <Code>{c.slot}</Code>
                    <Text size="xs" c="dimmed">
                      {c.source}
                    </Text>
                  </Table.Td>
                  <Table.Td>{c.owner}</Table.Td>
                  <Table.Td>{c.project ?? 'personal'}</Table.Td>
                  <Table.Td>
                    <LoginCell c={c} />
                  </Table.Td>
                  <Table.Td>
                    <Badge variant="light" color={c.revoked ? 'gray' : 'teal'}>
                      {c.revoked ? 'revoked' : 'active'}
                    </Badge>
                  </Table.Td>
                  <Table.Td>
                    {!c.revoked && (
                      <Group gap={4} wrap="nowrap" justify="flex-end">
                        {c.login && (
                          <Button
                            variant="subtle"
                            size="compact-sm"
                            onClick={() =>
                              setStarting({ redo: { credential: c.id, app: c.login?.app ?? '' } })
                            }
                          >
                            Log in again
                          </Button>
                        )}
                        <ConfirmButton
                          title="Revoke this credential?"
                          message={
                            <>
                              {c.description || c.id} stops working: its login token and held value
                              are deleted and machines lose it from their egress fields.
                            </>
                          }
                          confirmLabel="Revoke"
                          onConfirm={() => revoke(c.id)}
                        >
                          Revoke
                        </ConfirmButton>
                      </Group>
                    )}
                  </Table.Td>
                </Table.Tr>
              ))}
            </Table.Tbody>
          </Table>
        </Table.ScrollContainer>
      )}
      <CreateCredential opened={creating} onClose={() => setCreating(false)} />
      {starting && (
        <StartLogin
          opened
          redo={starting.redo}
          onClose={() => setStarting(undefined)}
          onStarted={(login) => {
            setStarting(undefined);
            setStarted((s) => [login, ...s]);
          }}
        />
      )}
    </Stack>
  );
}
