import { Badge, Code, Group, Stack, Table, Text, TextInput, Title } from '@mantine/core';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';

import { absoluteTime, relativeTime } from '@/shared/lib/time';
import { QueryState } from '@/shared/ui/QueryState';
import { Toolbar } from '@/shared/ui/Toolbar';

import { eventsQuery } from './api';

const LIMIT = 200;

// 新しい出来事を上に並べる (最後の LIMIT 件を逆にする)。
// 新しい出来事が来ると、枠の SSE がこの問い合わせを読み直させる。
export function EventsPage({ project }: { project?: string }) {
  const [filter, setFilter] = useState('');
  const queryClient = useQueryClient();
  const query = useQuery(eventsQuery(queryClient, LIMIT, project));
  const events = (query.data?.events ?? [])
    .filter((e) => !filter || e.kind.includes(filter) || e.subject.includes(filter))
    .toReversed();
  return (
    <Stack>
      <Title order={2}>Events</Title>
      <Toolbar reloading={query.isFetching} onReload={() => void query.refetch()}>
        <TextInput
          size="xs"
          placeholder="Filter by kind or subject"
          value={filter}
          onChange={(e) => setFilter(e.currentTarget.value)}
        />
      </Toolbar>
      <QueryState
        pending={query.isPending}
        error={query.error}
        empty={events.length === 0}
        emptyText="No events"
      />
      {events.length > 0 && (
        <Table.ScrollContainer minWidth={640}>
          <Table>
            <Table.Thead>
              <Table.Tr>
                <Table.Th>When</Table.Th>
                <Table.Th>Kind</Table.Th>
                <Table.Th>Subject</Table.Th>
                <Table.Th>By</Table.Th>
                <Table.Th>Data</Table.Th>
              </Table.Tr>
            </Table.Thead>
            <Table.Tbody>
              {events.map((e) => (
                <Table.Tr key={e.seq}>
                  <Table.Td title={absoluteTime(e.time_ms)}>
                    <Text size="sm">{relativeTime(e.time_ms)}</Text>
                  </Table.Td>
                  <Table.Td>
                    <Badge
                      variant="light"
                      color={e.kind.includes('fail') || e.kind.includes('denied') ? 'red' : 'gray'}
                    >
                      {e.kind}
                    </Badge>
                  </Table.Td>
                  <Table.Td>
                    <Code>{e.subject}</Code>
                  </Table.Td>
                  <Table.Td>
                    <Text size="sm">{e.holder ?? '—'}</Text>
                  </Table.Td>
                  <Table.Td maw={320}>
                    <Group gap={4}>
                      <Text size="xs" ff="monospace" lineClamp={2}>
                        {JSON.stringify(e.data)}
                      </Text>
                    </Group>
                  </Table.Td>
                </Table.Tr>
              ))}
            </Table.Tbody>
          </Table>
        </Table.ScrollContainer>
      )}
    </Stack>
  );
}
