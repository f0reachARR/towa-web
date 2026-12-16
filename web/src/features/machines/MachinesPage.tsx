import { Button, Group, Stack, Table, Text, Title } from '@mantine/core';
import { IconPlus } from '@tabler/icons-react';
import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';

import { relativeTime } from '@/shared/lib/time';
import { QueryState } from '@/shared/ui/QueryState';
import { Toolbar } from '@/shared/ui/Toolbar';
import { AnchorLink } from '@/shared/ui/links';

import { machinesQuery } from './api';
import { CreateMachine } from './CreateMachine';
import { StateBadge } from './StateBadge';

export function MachinesPage({ project }: { project: string }) {
  const query = useQuery(machinesQuery(project));
  const [creating, setCreating] = useState(false);
  const machines = query.data?.machines ?? [];
  return (
    <Stack>
      <Group justify="space-between">
        <Title order={2}>Machines</Title>
        <Button leftSection={<IconPlus size={16} />} onClick={() => setCreating(true)}>
          New machine
        </Button>
      </Group>
      <Toolbar reloading={query.isFetching} onReload={() => void query.refetch()} />
      <QueryState
        pending={query.isPending}
        error={query.error}
        empty={machines.length === 0}
        emptyText="No machines in this project"
      />
      {machines.length > 0 && (
        <Table.ScrollContainer minWidth={640}>
          <Table highlightOnHover>
            <Table.Thead>
              <Table.Tr>
                <Table.Th>Machine</Table.Th>
                <Table.Th>State</Table.Th>
                <Table.Th>Class</Table.Th>
                <Table.Th>Shared</Table.Th>
                <Table.Th>Created</Table.Th>
              </Table.Tr>
            </Table.Thead>
            <Table.Tbody>
              {machines.map((m) => (
                <Table.Tr key={m.id}>
                  <Table.Td>
                    <AnchorLink to="/machines/$id" params={{ id: m.id }} fw={500}>
                      {m.name ?? m.id}
                    </AnchorLink>
                    {m.name && (
                      <Text size="xs" c="dimmed" ff="monospace">
                        {m.id}
                      </Text>
                    )}
                  </Table.Td>
                  <Table.Td>
                    <StateBadge machine={m} />
                  </Table.Td>
                  <Table.Td>
                    <Text size="sm">{m.runtime_class}</Text>
                  </Table.Td>
                  <Table.Td>
                    <Text size="sm">
                      {m.shared_with.length === 0 ? 'personal' : m.shared_with.join(', ')}
                    </Text>
                  </Table.Td>
                  <Table.Td>
                    <Text size="sm">{relativeTime(m.created_ms)}</Text>
                  </Table.Td>
                </Table.Tr>
              ))}
            </Table.Tbody>
          </Table>
        </Table.ScrollContainer>
      )}
      <CreateMachine project={project} opened={creating} onClose={() => setCreating(false)} />
    </Stack>
  );
}
