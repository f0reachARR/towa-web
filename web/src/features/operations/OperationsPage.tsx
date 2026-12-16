import { Badge, Code, Stack, Table, Text, Title, Tooltip } from '@mantine/core';
import { useQuery } from '@tanstack/react-query';

import { relativeTime } from '@/shared/lib/time';
import { QueryState } from '@/shared/ui/QueryState';
import { Toolbar } from '@/shared/ui/Toolbar';

import { operationsQuery } from './api';

const stateColor: Record<string, string> = { succeeded: 'teal', failed: 'red', pending: 'yellow' };

export function OperationsPage({ project }: { project: string }) {
  const query = useQuery(operationsQuery(project));
  const operations = query.data?.operations ?? [];
  return (
    <Stack>
      <Title order={2}>Operations</Title>
      <Toolbar reloading={query.isFetching} onReload={() => void query.refetch()} />
      <QueryState
        pending={query.isPending}
        error={query.error}
        empty={operations.length === 0}
        emptyText="No operations"
      />
      {operations.length > 0 && (
        <Table.ScrollContainer minWidth={640}>
          <Table>
            <Table.Thead>
              <Table.Tr>
                <Table.Th>Kind</Table.Th>
                <Table.Th>Subject</Table.Th>
                <Table.Th>State</Table.Th>
                <Table.Th>Started</Table.Th>
                <Table.Th>Finished</Table.Th>
              </Table.Tr>
            </Table.Thead>
            <Table.Tbody>
              {operations.map((o) => (
                <Table.Tr key={o.id}>
                  <Table.Td>{o.kind}</Table.Td>
                  <Table.Td>
                    <Code>{o.subject}</Code>
                  </Table.Td>
                  <Table.Td>
                    <Tooltip label={o.error?.message ?? ''} disabled={!o.error} multiline maw={360}>
                      <Badge variant="light" color={stateColor[o.state] ?? 'gray'}>
                        {o.state}
                      </Badge>
                    </Tooltip>
                  </Table.Td>
                  <Table.Td>{relativeTime(o.created_ms)}</Table.Td>
                  <Table.Td>
                    <Text size="sm">{o.finished_ms ? relativeTime(o.finished_ms) : '—'}</Text>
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
