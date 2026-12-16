import { Accordion, Button, Code, Group, Stack, Text } from '@mantine/core';
import { IconPlus } from '@tabler/icons-react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';

import { type Schemas, fetchClient } from '@/shared/api/client';
import { relativeTime } from '@/shared/lib/time';
import { ConfirmButton } from '@/shared/ui/ConfirmButton';
import { QueryState } from '@/shared/ui/QueryState';
import { Toolbar } from '@/shared/ui/Toolbar';

import { type Kind, refetchEgress, resourcesQuery } from './api';
import { EgressError } from './EgressError';
import { type ErrorInfo, errorInfo } from './errors';
import { ResourceEditor } from './ResourceEditor';

type Resource = Schemas['EgressResource'];

// egress の資源の一覧 (運用者だけが読める)。作成、編集、削除もここから。
export function Resources({ kind }: { kind: Kind }) {
  const queryClient = useQueryClient();
  const { data, isPending, isFetching, error, refetch } = useQuery(resourcesQuery(kind));
  // 編集中の資源。null は新規。
  const [editing, setEditing] = useState<Resource | null>();
  // 削除の誤り (kanata の問題を見せるため、通知でなくここに出す)。
  const [deleteError, setDeleteError] = useState<ErrorInfo>();
  const items = data?.items ?? [];

  const remove = async (name: string) => {
    setDeleteError(undefined);
    const result = await fetchClient.DELETE('/api/v1/egress/{kind}/{name}', {
      params: { path: { kind, name } },
    });
    if (result.error || !result.response.ok) {
      setDeleteError(errorInfo(result.error));
    }
    refetchEgress(queryClient);
  };

  return (
    <Stack>
      <Toolbar reloading={isFetching} onReload={() => void refetch()}>
        <Button
          size="compact-sm"
          leftSection={<IconPlus size={14} />}
          onClick={() => setEditing(null)}
        >
          New
        </Button>
      </Toolbar>
      {deleteError && <EgressError info={deleteError} />}
      {items.length === 0 ? (
        <QueryState pending={isPending} error={error} empty emptyText="None" />
      ) : (
        <Accordion variant="separated">
          {items.map((r) => (
            <Accordion.Item key={r.name} value={r.name}>
              <Accordion.Control>
                <Text fw={500}>{r.name}</Text>
                <Text size="xs" c="dimmed">
                  changed {relativeTime(r.updated_ms)}
                </Text>
              </Accordion.Control>
              <Accordion.Panel>
                <Stack gap="xs">
                  <Code block>{r.body ? JSON.stringify(r.body, null, 2) : 'Unreadable body'}</Code>
                  <Group justify="flex-end" gap="xs">
                    <Button variant="default" size="compact-sm" onClick={() => setEditing(r)}>
                      Edit
                    </Button>
                    <ConfirmButton
                      title={`Delete ${r.name}?`}
                      message="towa checks that the configuration still validates without it."
                      onConfirm={() => remove(r.name)}
                    >
                      Delete
                    </ConfirmButton>
                  </Group>
                </Stack>
              </Accordion.Panel>
            </Accordion.Item>
          ))}
        </Accordion>
      )}
      {editing !== undefined && (
        <ResourceEditor
          kind={kind}
          existing={editing ?? undefined}
          taken={items.map((r) => r.name)}
          onClose={() => setEditing(undefined)}
        />
      )}
    </Stack>
  );
}
