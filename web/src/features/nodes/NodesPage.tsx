import { Badge, Code, Stack, Table, Text, Title } from '@mantine/core';
import { useQuery } from '@tanstack/react-query';

import { api } from '@/shared/api/client';
import { QueryState } from '@/shared/ui/QueryState';

// ノードの一覧 (運用者だけが読める)。
export function NodesPage() {
  const { data, isPending, error } = useQuery(api.queryOptions('get', '/api/v1/nodes'));
  const nodes = data?.nodes ?? [];
  return (
    <Stack>
      <Title order={2}>Nodes</Title>
      <QueryState
        pending={isPending}
        error={error}
        empty={nodes.length === 0}
        emptyText="No nodes"
      />
      {nodes.length > 0 && (
        <Table.ScrollContainer minWidth={640}>
          <Table>
            <Table.Thead>
              <Table.Tr>
                <Table.Th>Node</Table.Th>
                <Table.Th>Endpoint</Table.Th>
                <Table.Th>Connected</Table.Th>
                <Table.Th>Egress</Table.Th>
              </Table.Tr>
            </Table.Thead>
            <Table.Tbody>
              {nodes.map((n) => (
                <Table.Tr key={n.id}>
                  <Table.Td>
                    <Text size="sm" fw={500}>
                      {n.name}
                    </Text>
                    <Text size="xs" c="dimmed" ff="monospace">
                      {n.id}
                    </Text>
                  </Table.Td>
                  <Table.Td>
                    <Code>{n.endpoint}</Code>
                  </Table.Td>
                  <Table.Td>
                    <Badge variant="light" color={n.hello ? 'teal' : 'gray'}>
                      {n.hello ? 'hello received' : 'not yet'}
                    </Badge>
                  </Table.Td>
                  <Table.Td>
                    <Text size="xs" ff="monospace" lineClamp={2}>
                      {n.egress ? JSON.stringify(n.egress) : '—'}
                    </Text>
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
