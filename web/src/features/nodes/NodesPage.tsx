import {
  Alert,
  Badge,
  Button,
  Card,
  Code,
  Collapse,
  Group,
  SimpleGrid,
  Stack,
  Text,
  Title,
  Tooltip,
  UnstyledButton,
} from '@mantine/core';
import { useDisclosure } from '@mantine/hooks';
import { IconChevronDown, IconChevronRight, IconPlus } from '@tabler/icons-react';
import { useQuery } from '@tanstack/react-query';
import { type ReactNode, useState } from 'react';

import { formatBytes } from '@/shared/lib/bytes';
import { QueryState } from '@/shared/ui/QueryState';
import { Toolbar } from '@/shared/ui/Toolbar';

import { type Node, nodesQuery, sessionQuery } from './api';
import { RegisterNode } from './RegisterNode';
import { canOperate, egressStatus } from './status';

function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div style={{ minWidth: 0 }}>
      <Text size="xs" c="dimmed">
        {label}
      </Text>
      <Text size="sm" component="div" style={{ wordBreak: 'break-all' }}>
        {children}
      </Text>
    </div>
  );
}

function Caps({ caps }: { caps: string[] }) {
  if (caps.length === 0) {
    return (
      <Text size="xs" c="dimmed">
        none
      </Text>
    );
  }
  return (
    <Group gap={4}>
      {caps.map((c) => (
        <Badge key={c} size="xs" variant="outline" tt="none">
          {c}
        </Badge>
      ))}
    </Group>
  );
}

function Details({ node }: { node: Node }) {
  const { hello, egress, denials } = node;
  return (
    <Stack gap="md" pt="sm">
      {hello ? (
        <Stack gap="xs">
          <Text size="sm" fw={500}>
            Hello
          </Text>
          <SimpleGrid cols={{ base: 1, xs: 2 }} spacing="xs">
            <Field label="Version">{hello.version}</Field>
            <Field label="Node ID">
              <Text size="xs" ff="monospace">
                {hello.node_id}
              </Text>
            </Field>
            <Field label="Data endpoint">
              <Code>{hello.data_endpoint}</Code>
            </Field>
            <Field label="Capacity">
              {hello.capacity
                ? `${hello.capacity.vcpus} vCPU · ${formatBytes(hello.capacity.memory_bytes)} memory · ${formatBytes(hello.capacity.disk_bytes)} disk · ${hello.capacity.machines} machines`
                : 'not reported'}
            </Field>
          </SimpleGrid>
          <Field label="Capabilities">
            <Caps caps={hello.capabilities} />
          </Field>
          <Field label="Runtime classes">
            <Stack gap={6} mt={2}>
              {hello.runtime_classes.map((rc) => (
                <div key={rc.name}>
                  <Text size="sm" fw={500}>
                    {rc.name}
                  </Text>
                  <Caps caps={rc.capabilities} />
                </div>
              ))}
            </Stack>
          </Field>
        </Stack>
      ) : (
        <Text size="sm" c="dimmed">
          The node has not answered yet, so there is no hello.
        </Text>
      )}
      <Stack gap="xs">
        <Text size="sm" fw={500}>
          Egress
        </Text>
        {egress ? (
          <SimpleGrid cols={3} spacing="xs">
            <Field label="Latest">{egress.latest_version}</Field>
            <Field label="Received">{egress.version}</Field>
            <Field label="Applied">{egress.applied_version}</Field>
          </SimpleGrid>
        ) : (
          <Text size="sm" c="dimmed">
            No report from the node yet.
          </Text>
        )}
        {egress?.error && (
          <Alert color="red" p="xs">
            <Text size="sm" style={{ wordBreak: 'break-word' }}>
              {egress.error}
            </Text>
          </Alert>
        )}
      </Stack>
      <Stack gap="xs">
        <Text size="sm" fw={500}>
          Denials read
        </Text>
        {denials.store === '' ? (
          <Text size="sm" c="dimmed">
            kanata's denial log not read yet.
          </Text>
        ) : (
          <SimpleGrid cols={{ base: 1, xs: 2 }} spacing="xs">
            <Field label="Store">
              <Text size="xs" ff="monospace">
                {denials.store}
              </Text>
            </Field>
            <Field label="After">{denials.after}</Field>
          </SimpleGrid>
        )}
      </Stack>
    </Stack>
  );
}

function NodeCard({ node }: { node: Node }) {
  const [opened, { toggle }] = useDisclosure(false);
  const eg = egressStatus(node.egress);
  const Chevron = opened ? IconChevronDown : IconChevronRight;
  return (
    <Card withBorder padding="sm">
      <UnstyledButton onClick={toggle} aria-expanded={opened} w="100%">
        <Group justify="space-between" wrap="nowrap" align="flex-start">
          <Group gap="xs" wrap="nowrap" align="flex-start" style={{ minWidth: 0 }}>
            <Chevron size={16} style={{ marginTop: 3, flexShrink: 0 }} />
            <div style={{ minWidth: 0 }}>
              <Text size="sm" fw={500}>
                {node.name}
                {node.hello && (
                  <Text span size="xs" c="dimmed">
                    {' '}
                    v{node.hello.version}
                  </Text>
                )}
              </Text>
              <Text size="xs" c="dimmed" ff="monospace" style={{ wordBreak: 'break-all' }}>
                {node.endpoint}
              </Text>
              <Text size="xs" c="dimmed" ff="monospace">
                {node.id}
              </Text>
            </div>
          </Group>
          <Stack gap={4} align="flex-end" style={{ flexShrink: 0 }}>
            <Badge variant="light" color={node.hello ? 'teal' : 'gray'}>
              {node.hello ? 'connected' : 'not yet'}
            </Badge>
            <Tooltip label={eg.detail ?? ''} disabled={!eg.detail} multiline maw={320}>
              <Badge variant="light" color={eg.color}>
                egress {eg.label}
              </Badge>
            </Tooltip>
          </Stack>
        </Group>
      </UnstyledButton>
      <Collapse expanded={opened}>
        <Details node={node} />
      </Collapse>
    </Card>
  );
}

// ノードの一覧 (運用者だけが読める)。一つを開くと、hello、egress、拒否の記録の位置を見せる。
export function NodesPage() {
  const session = useQuery(sessionQuery());
  const allowed = session.data ? canOperate(session.data) : undefined;
  const query = useQuery({ ...nodesQuery(), enabled: allowed === true });
  const [registering, setRegistering] = useState(false);
  const nodes = query.data?.nodes ?? [];
  return (
    <Stack>
      <Group justify="space-between">
        <Title order={2}>Nodes</Title>
        {allowed && (
          <Button leftSection={<IconPlus size={16} />} onClick={() => setRegistering(true)}>
            Register node
          </Button>
        )}
      </Group>
      {allowed === false && (
        <Alert color="gray" title="For operators">
          Only operators can see nodes, with a token that has the <Code>operator</Code> scope.
        </Alert>
      )}
      {allowed === undefined && (
        <QueryState pending={session.isPending} error={session.error} empty={false} emptyText="" />
      )}
      {allowed && (
        <>
          <Toolbar reloading={query.isFetching} onReload={() => void query.refetch()} />
          <QueryState
            pending={query.isPending}
            error={query.error}
            empty={nodes.length === 0}
            emptyText="No nodes"
          />
          {nodes.map((n) => (
            <NodeCard key={n.id} node={n} />
          ))}
          <RegisterNode opened={registering} onClose={() => setRegistering(false)} />
        </>
      )}
    </Stack>
  );
}
