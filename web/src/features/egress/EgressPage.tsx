import { Accordion, Badge, Code, Stack, Table, Tabs, Text, Title } from '@mantine/core';
import { useQuery } from '@tanstack/react-query';

import { type Schemas, api } from '@/shared/api/client';
import { relativeTime } from '@/shared/lib/time';
import { QueryState } from '@/shared/ui/QueryState';

type Kind = Schemas['EgressResourceKind'];

const kinds: { kind: Kind; label: string }[] = [
  { kind: 'profiles', label: 'Profiles' },
  { kind: 'rulesets', label: 'Rulesets' },
  { kind: 'secret-sources', label: 'Secret sources' },
];

// egress の資源は運用者が CLI で書く。ここでは中身を読むだけにする。
function Resources({ kind }: { kind: Kind }) {
  const { data, isPending, error } = useQuery(
    api.queryOptions('get', '/api/v1/egress/{kind}', { params: { path: { kind } } }),
  );
  const items = data?.items ?? [];
  if (items.length === 0) {
    return <QueryState pending={isPending} error={error} empty emptyText="None" />;
  }
  return (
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
            <Code block>{JSON.stringify(r.body, null, 2)}</Code>
          </Accordion.Panel>
        </Accordion.Item>
      ))}
    </Accordion>
  );
}

function Credentials() {
  const { data, isPending, error } = useQuery(api.queryOptions('get', '/api/v1/credentials'));
  const list = data?.credentials ?? [];
  if (list.length === 0) {
    return (
      <QueryState pending={isPending} error={error} empty emptyText="No credentials you can see" />
    );
  }
  return (
    <Table.ScrollContainer minWidth={640}>
      <Table>
        <Table.Thead>
          <Table.Tr>
            <Table.Th>Credential</Table.Th>
            <Table.Th>Slot</Table.Th>
            <Table.Th>Owner</Table.Th>
            <Table.Th>Shared with</Table.Th>
            <Table.Th>State</Table.Th>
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
              </Table.Td>
              <Table.Td>{c.owner}</Table.Td>
              <Table.Td>{c.project ?? 'personal'}</Table.Td>
              <Table.Td>
                <Badge variant="light" color={c.revoked ? 'gray' : 'teal'}>
                  {c.revoked ? 'revoked' : 'active'}
                </Badge>
              </Table.Td>
            </Table.Tr>
          ))}
        </Table.Tbody>
      </Table>
    </Table.ScrollContainer>
  );
}

export function EgressPage() {
  return (
    <Stack>
      <Title order={2}>Egress</Title>
      <Tabs defaultValue="profiles" keepMounted={false}>
        <Tabs.List>
          {kinds.map((k) => (
            <Tabs.Tab key={k.kind} value={k.kind}>
              {k.label}
            </Tabs.Tab>
          ))}
          <Tabs.Tab value="credentials">Credentials</Tabs.Tab>
        </Tabs.List>
        {kinds.map((k) => (
          <Tabs.Panel key={k.kind} value={k.kind} pt="md">
            <Resources kind={k.kind} />
          </Tabs.Panel>
        ))}
        <Tabs.Panel value="credentials" pt="md">
          <Credentials />
        </Tabs.Panel>
      </Tabs>
    </Stack>
  );
}
