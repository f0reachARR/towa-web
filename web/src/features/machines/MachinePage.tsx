import { Card, Code, Group, SimpleGrid, Stack, Table, Text, Title } from '@mantine/core';
import { useQuery } from '@tanstack/react-query';
import type { ReactNode } from 'react';

import { formatBytes } from '@/shared/lib/bytes';
import { absoluteTime, relativeTime } from '@/shared/lib/time';
import { QueryState } from '@/shared/ui/QueryState';
import { AnchorLink } from '@/shared/ui/links';

import { type Machine, leasesQuery, machineQuery } from './api';
import { MachineActions } from './MachineActions';
import { SharedWith } from './SharedWith';
import { StateBadge } from './StateBadge';

function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div>
      <Text size="xs" c="dimmed">
        {label}
      </Text>
      <Text size="sm" component="div">
        {children}
      </Text>
    </div>
  );
}

function Leases({ id }: { id: string }) {
  const { data, isPending, error } = useQuery(leasesQuery(id));
  const leases = data?.leases ?? [];
  if (leases.length === 0) {
    return <QueryState pending={isPending} error={error} empty emptyText="No leases" />;
  }
  return (
    <Table>
      <Table.Thead>
        <Table.Tr>
          <Table.Th>Holder</Table.Th>
          <Table.Th>Note</Table.Th>
          <Table.Th>Expires</Table.Th>
        </Table.Tr>
      </Table.Thead>
      <Table.Tbody>
        {leases.map((l) => (
          <Table.Tr key={l.id}>
            <Table.Td>{l.holder}</Table.Td>
            <Table.Td>{l.note}</Table.Td>
            <Table.Td>{relativeTime(l.expires_ms)}</Table.Td>
          </Table.Tr>
        ))}
      </Table.Tbody>
    </Table>
  );
}

function Details({ m }: { m: Machine }) {
  return (
    <SimpleGrid cols={{ base: 1, xs: 2, md: 3 }} spacing="md">
      <Field label="Project">
        <AnchorLink to="/projects/$project/machines" params={{ project: m.project }}>
          {m.project}
        </AnchorLink>
      </Field>
      <Field label="Hostname">{m.hostname ?? '—'}</Field>
      <Field label="Template">{m.template}</Field>
      <Field label="Image">
        <Code>{m.image}</Code>
      </Field>
      <Field label="Class">{m.runtime_class}</Field>
      <Field label="Network">{m.network}</Field>
      <Field label="Size">
        {m.resources.vcpus} vCPU · {formatBytes(m.resources.memory_bytes)} ·{' '}
        {formatBytes(m.resources.disk_bytes)} disk
      </Field>
      <Field label="Node">{m.node}</Field>
      <Field label="Generation">
        {m.generation} (node has {m.observed.generation})
      </Field>
      <Field label="Suspend when idle">
        {m.idle_suspend_secs ? `${Math.round(m.idle_suspend_secs / 60)} min` : 'never'}
      </Field>
      <Field label="Restore policy">{m.restore_policy}</Field>
      <Field label="Parent">
        {m.parent ? (
          <AnchorLink to="/machines/$id" params={{ id: m.parent }}>
            {m.parent}
          </AnchorLink>
        ) : (
          '—'
        )}
      </Field>
      <Field label="Created">{absoluteTime(m.created_ms)}</Field>
      <Field label="Updated">{relativeTime(m.updated_ms)}</Field>
    </SimpleGrid>
  );
}

// `sections` はほかの機能の欄 (egress など)。ルートが組む。
export function MachinePage({
  id,
  sections,
}: {
  id: string;
  sections?: (machine: Machine) => ReactNode;
}) {
  const { data: m, isPending, error } = useQuery(machineQuery(id));
  if (!m) {
    return <QueryState pending={isPending} error={error} empty emptyText="No such machine" />;
  }
  return (
    <Stack>
      <Group justify="space-between" align="flex-end">
        <div>
          <Title order={2}>{m.name ?? m.id}</Title>
          <Text size="xs" c="dimmed" ff="monospace">
            {m.id}
          </Text>
        </div>
        <StateBadge machine={m} />
      </Group>
      {m.declaration_error && (
        <Text c="red" size="sm">
          Not applied on the node: {m.declaration_error.message}
        </Text>
      )}
      <MachineActions machine={m} />
      <Card withBorder>
        <Details m={m} />
      </Card>
      <Card withBorder>
        <Title order={4} mb="xs">
          Shared with
        </Title>
        <SharedWith key={m.shared_with.join('\n')} machine={m} />
      </Card>
      <Card withBorder>
        <Title order={4} mb="xs">
          Leases
        </Title>
        <Leases id={m.id} />
      </Card>
      {sections?.(m)}
    </Stack>
  );
}
