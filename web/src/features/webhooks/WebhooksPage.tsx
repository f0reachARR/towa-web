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

import { refetchWebhooks, webhooksQuery } from './api';
import type { Webhook } from './body';
import { WebhookForm } from './WebhookForm';

function Delivery({ webhook: w }: { webhook: Webhook }) {
  return (
    <Stack gap={2}>
      <Group gap={4}>
        {!w.enabled ? (
          <Badge variant="light" color="gray">
            disabled
          </Badge>
        ) : w.failing_since_ms !== null ? (
          <Tooltip label={`since ${absoluteTime(w.failing_since_ms)}`}>
            <Badge variant="light" color="red">
              failing
            </Badge>
          </Tooltip>
        ) : (
          <Badge variant="light" color="teal">
            ok
          </Badge>
        )}
      </Group>
      <Text size="xs" c="dimmed">
        sent up to #{w.cursor}
      </Text>
      {w.attempts > 0 && (
        <Text size="xs" c="dimmed">
          {w.attempts} attempt{w.attempts === 1 ? '' : 's'}
          {w.enabled && ` · next ${relativeTime(w.next_ms)}`}
        </Text>
      )}
      {w.last_error && (
        <Text size="xs" c="red" style={{ wordBreak: 'break-word' }}>
          {w.last_error}
        </Text>
      )}
    </Stack>
  );
}

function Actions({ webhook, onEdit }: { webhook: Webhook; onEdit: () => void }) {
  const queryClient = useQueryClient();
  const [toggling, setToggling] = useState(false);
  const toggle = async () => {
    setToggling(true);
    await call(
      webhook.enabled ? 'disable the webhook' : 'enable the webhook',
      fetchClient.PATCH('/api/v1/webhooks/{id}', {
        params: { path: { id: webhook.id } },
        body: { enabled: !webhook.enabled },
      }),
    );
    setToggling(false);
    refetchWebhooks(queryClient);
  };
  return (
    <Group gap={4} wrap="nowrap">
      <Button variant="subtle" size="compact-sm" onClick={onEdit}>
        Change
      </Button>
      <Button variant="subtle" size="compact-sm" loading={toggling} onClick={() => void toggle()}>
        {webhook.enabled ? 'Disable' : 'Enable'}
      </Button>
      <ConfirmButton
        title="Delete this webhook?"
        message={`Events stop going to ${webhook.url}.`}
        onConfirm={async () => {
          await call(
            'delete the webhook',
            fetchClient.DELETE('/api/v1/webhooks/{id}', { params: { path: { id: webhook.id } } }),
          );
          refetchWebhooks(queryClient);
        }}
      >
        Delete
      </ConfirmButton>
    </Group>
  );
}

export function WebhooksPage({ project }: { project: string }) {
  const query = useQuery(webhooksQuery(project));
  const [creating, setCreating] = useState(false);
  const [editing, setEditing] = useState<Webhook>();
  const [secret, setSecret] = useState<string>();
  const webhooks = query.data?.webhooks ?? [];
  return (
    <Stack>
      <Group justify="space-between">
        <Title order={2}>Webhooks</Title>
        <Button leftSection={<IconPlus size={16} />} onClick={() => setCreating(true)}>
          New webhook
        </Button>
      </Group>
      <Toolbar reloading={query.isFetching} onReload={() => void query.refetch()}>
        <Text size="sm" c="dimmed">
          Project events sent to URLs, signed (Standard Webhooks).
        </Text>
      </Toolbar>
      <QueryState
        pending={query.isPending}
        error={query.error}
        empty={webhooks.length === 0}
        emptyText="No webhooks in this project"
      />
      {webhooks.length > 0 && (
        <Table.ScrollContainer minWidth={720}>
          <Table>
            <Table.Thead>
              <Table.Tr>
                <Table.Th>Webhook</Table.Th>
                <Table.Th>Kinds</Table.Th>
                <Table.Th>Delivery</Table.Th>
                <Table.Th />
              </Table.Tr>
            </Table.Thead>
            <Table.Tbody>
              {webhooks.map((w) => (
                <Table.Tr key={w.id}>
                  <Table.Td maw={320}>
                    <Text size="sm" fw={500} style={{ wordBreak: 'break-all' }}>
                      {w.url}
                    </Text>
                    {w.description && (
                      <Text size="xs" c="dimmed">
                        {w.description}
                      </Text>
                    )}
                    <Text size="xs" c="dimmed" ff="monospace">
                      {w.id} · {relativeTime(w.created_ms)}
                    </Text>
                  </Table.Td>
                  <Table.Td>
                    {w.kinds.length === 0 ? (
                      <Text size="sm" c="dimmed">
                        every kind
                      </Text>
                    ) : (
                      <Group gap={4} maw={240}>
                        {w.kinds.map((k) => (
                          <Badge key={k} size="xs" variant="outline" tt="none">
                            {k}
                          </Badge>
                        ))}
                      </Group>
                    )}
                  </Table.Td>
                  <Table.Td>
                    <Delivery webhook={w} />
                  </Table.Td>
                  <Table.Td>
                    <Actions webhook={w} onEdit={() => setEditing(w)} />
                  </Table.Td>
                </Table.Tr>
              ))}
            </Table.Tbody>
          </Table>
        </Table.ScrollContainer>
      )}
      <WebhookForm
        project={project}
        opened={creating}
        onClose={() => setCreating(false)}
        onCreated={(s) => s && setSecret(s)}
      />
      {editing && (
        <WebhookForm
          key={editing.id}
          project={project}
          webhook={editing}
          opened
          onClose={() => setEditing(undefined)}
        />
      )}
      <SecretOnce
        title="Webhook created"
        label="Signing secret"
        value={secret}
        onClose={() => setSecret(undefined)}
      />
    </Stack>
  );
}
