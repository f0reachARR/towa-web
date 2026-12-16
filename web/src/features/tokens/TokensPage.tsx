import { Badge, Button, Group, Stack, Table, Text, Title, Tooltip } from '@mantine/core';
import { IconPlus } from '@tabler/icons-react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';

import { fetchClient } from '@/shared/api/client';
import { call } from '@/shared/api/call';
import { absoluteTime, relativeTime } from '@/shared/lib/time';
import { ConfirmButton } from '@/shared/ui/ConfirmButton';
import { QueryState } from '@/shared/ui/QueryState';
import { SecretOnce } from '@/shared/ui/SecretOnce';
import { Toolbar } from '@/shared/ui/Toolbar';

import { type Token, refetchTokens, sessionQuery, tokensQuery } from './api';
import { CreateToken } from './CreateToken';

function Expiry({ ms }: { ms: number | null }) {
  if (ms === null) return <Text size="sm">never</Text>;
  return (
    <Tooltip label={absoluteTime(ms)}>
      <Text size="sm">{relativeTime(ms)}</Text>
    </Tooltip>
  );
}

function Revoke({ token, own }: { token: Token; own: boolean }) {
  const queryClient = useQueryClient();
  return (
    <ConfirmButton
      title="Revoke this token?"
      confirmLabel="Revoke"
      message={
        <Stack gap="xs">
          <Text size="sm">
            {token.description || token.id} stops working, and so does every token made from it.
          </Text>
          {own && (
            <Text size="sm" c="red" fw={500}>
              This is the token this session signed in with. Revoking it ends the session.
            </Text>
          )}
        </Stack>
      }
      onConfirm={async () => {
        const done = await call(
          'revoke the token',
          fetchClient.DELETE('/api/v1/tokens/{id}', { params: { path: { id: token.id } } }),
        );
        if (done === undefined) return;
        if (own) {
          window.location.assign('/login');
          return;
        }
        refetchTokens(queryClient);
      }}
    >
      Revoke
    </ConfirmButton>
  );
}

export function TokensPage() {
  const query = useQuery(tokensQuery());
  const session = useQuery(sessionQuery());
  const [creating, setCreating] = useState(false);
  const [secret, setSecret] = useState<string>();
  const tokens = query.data?.tokens ?? [];
  const own = session.data?.token;
  const canCreate = session.data?.scopes.includes('tokens:write') ?? false;

  return (
    <Stack>
      <Group justify="space-between">
        <Title order={2}>Tokens</Title>
        <Button
          leftSection={<IconPlus size={16} />}
          disabled={!session.data || !canCreate}
          onClick={() => setCreating(true)}
        >
          New token
        </Button>
      </Group>
      <Toolbar reloading={query.isFetching} onReload={() => void query.refetch()}>
        <Text size="sm" c="dimmed">
          This session's token and the tokens made from it.
          {session.data &&
            !canCreate &&
            ' This token lacks tokens:write, so it cannot make or revoke tokens.'}
        </Text>
      </Toolbar>
      <QueryState
        pending={query.isPending}
        error={query.error}
        empty={tokens.length === 0}
        emptyText="No tokens"
      />
      {tokens.length > 0 && (
        <Table.ScrollContainer minWidth={720}>
          <Table>
            <Table.Thead>
              <Table.Tr>
                <Table.Th>Token</Table.Th>
                <Table.Th>Scopes</Table.Th>
                <Table.Th>Projects</Table.Th>
                <Table.Th>Expires</Table.Th>
                <Table.Th>Holder</Table.Th>
                <Table.Th />
              </Table.Tr>
            </Table.Thead>
            <Table.Tbody>
              {tokens.map((t) => (
                <Table.Tr key={t.id} opacity={t.revoked ? 0.6 : undefined}>
                  <Table.Td>
                    <Text size="sm" fw={500}>
                      {t.description || '—'}
                    </Text>
                    <Text size="xs" c="dimmed" ff="monospace">
                      {t.id}
                    </Text>
                    <Group gap={4} mt={2}>
                      {t.id === own && (
                        <Badge size="xs" variant="light">
                          this session
                        </Badge>
                      )}
                      {t.revoked && (
                        <Badge size="xs" variant="light" color="gray">
                          revoked
                        </Badge>
                      )}
                    </Group>
                  </Table.Td>
                  <Table.Td>
                    <Group gap={4} maw={280}>
                      {t.scopes.map((s) => (
                        <Badge key={s} size="xs" variant="outline" tt="none">
                          {s}
                        </Badge>
                      ))}
                    </Group>
                  </Table.Td>
                  <Table.Td>
                    {t.projects === null ? (
                      <Text size="sm" c="dimmed">
                        all
                      </Text>
                    ) : (
                      t.projects.map((p) => (
                        <Text key={p} size="xs" ff="monospace">
                          {p}
                        </Text>
                      ))
                    )}
                  </Table.Td>
                  <Table.Td>
                    <Expiry ms={t.expires_ms} />
                  </Table.Td>
                  <Table.Td>
                    <Text size="xs" ff="monospace">
                      {t.holder}
                    </Text>
                  </Table.Td>
                  <Table.Td>{!t.revoked && <Revoke token={t} own={t.id === own} />}</Table.Td>
                </Table.Tr>
              ))}
            </Table.Tbody>
          </Table>
        </Table.ScrollContainer>
      )}
      {session.data && (
        <CreateToken
          session={session.data}
          opened={creating}
          onClose={() => setCreating(false)}
          onCreated={setSecret}
        />
      )}
      <SecretOnce
        title="Token created"
        label="Token"
        value={secret}
        onClose={() => setSecret(undefined)}
      />
    </Stack>
  );
}
