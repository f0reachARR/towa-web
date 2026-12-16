import {
  Accordion,
  Badge,
  Button,
  Card,
  Code,
  Group,
  SimpleGrid,
  Stack,
  Table,
  Text,
  Title,
} from '@mantine/core';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { type ReactNode, useState } from 'react';

import { type Schemas, fetchClient } from '@/shared/api/client';
import { call } from '@/shared/api/call';
import { absoluteTime, relativeTime } from '@/shared/lib/time';
import { ConfirmButton } from '@/shared/ui/ConfirmButton';
import { QueryState } from '@/shared/ui/QueryState';

import { type Grant, refetchAfterWrite, machineEgressQuery } from './api';
import { CreateGrant } from './CreateGrant';
import { EditFields } from './EditFields';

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

const rule = (r: Schemas['EgressGrantAllowRule']) => {
  const ports = Array.isArray(r.ports) && r.ports.length > 0 ? `:${r.ports.join(',')}` : '';
  return `${r.hosts.join(', ')}${ports}`;
};

function GrantState({ g }: { g: Grant }) {
  if (g.expired) {
    return (
      <Badge variant="light" color="gray">
        expired
      </Badge>
    );
  }
  return (
    <Badge variant="light" color={g.applied ? 'teal' : 'yellow'}>
      {g.applied ? 'applied' : 'not applied yet'}
    </Badge>
  );
}

function Grants({ grants }: { grants: Grant[] }) {
  const queryClient = useQueryClient();
  if (grants.length === 0) {
    return (
      <Text size="sm" c="dimmed">
        No grants
      </Text>
    );
  }
  const revoke = async (id: string) => {
    await call(
      'revoke the grant',
      fetchClient.DELETE('/api/v1/grants/{id}', { params: { path: { id } } }),
    );
    refetchAfterWrite(queryClient);
  };
  return (
    <Table.ScrollContainer minWidth={560}>
      <Table>
        <Table.Thead>
          <Table.Tr>
            <Table.Th>Allows</Table.Th>
            <Table.Th>Expires</Table.Th>
            <Table.Th>State</Table.Th>
            <Table.Th />
          </Table.Tr>
        </Table.Thead>
        <Table.Tbody>
          {grants.map((g) => (
            <Table.Tr key={g.id}>
              <Table.Td>
                {g.allow.map((r, i) => (
                  <Text key={i} size="sm" ff="monospace">
                    {rule(r)}
                  </Text>
                ))}
                <Text size="xs" c="dimmed" ff="monospace">
                  {g.id} · {relativeTime(g.created_ms)}
                </Text>
              </Table.Td>
              <Table.Td>
                {g.expires_ms === null ? (
                  'with the machine'
                ) : (
                  <Text size="sm" title={absoluteTime(g.expires_ms)}>
                    {relativeTime(g.expires_ms)}
                  </Text>
                )}
              </Table.Td>
              <Table.Td>
                <GrantState g={g} />
              </Table.Td>
              <Table.Td>
                <ConfirmButton
                  title="Revoke this grant?"
                  message={`The machine can no longer reach ${g.allow.map(rule).join('; ')} through it.`}
                  confirmLabel="Revoke"
                  onConfirm={() => revoke(g.id)}
                >
                  Revoke
                </ConfirmButton>
              </Table.Td>
            </Table.Tr>
          ))}
        </Table.Tbody>
      </Table>
    </Table.ScrollContainer>
  );
}

function Section({ machine }: { machine: Schemas['Machine'] }) {
  const { data, isPending, error } = useQuery(machineEgressQuery(machine.id));
  const [editing, setEditing] = useState(false);
  const [granting, setGranting] = useState(false);
  const gone = machine.desired_state === 'deleted';
  const fields = data?.egress ?? null;
  const credentials = Object.entries(fields?.credentials ?? {});

  return (
    <Card withBorder>
      <Group justify="space-between" mb="xs">
        <Title order={4}>Egress</Title>
        {data && (
          <Group gap="xs">
            <Button
              size="compact-sm"
              variant="default"
              disabled={gone}
              onClick={() => setEditing(true)}
            >
              Edit
            </Button>
            <Button
              size="compact-sm"
              variant="default"
              disabled={gone}
              onClick={() => setGranting(true)}
            >
              Grant access
            </Button>
          </Group>
        )}
      </Group>
      {!data ? (
        <QueryState pending={isPending} error={error} empty emptyText="No egress" />
      ) : (
        <Stack>
          <SimpleGrid cols={{ base: 1, xs: 2 }} spacing="md">
            <Field label="Network">{data.network}</Field>
            <Field label="Profile">{fields?.profile ?? '—'}</Field>
            <Field label="Extra rulesets">
              {fields?.rulesets && fields.rulesets.length > 0 ? fields.rulesets.join(', ') : '—'}
            </Field>
            <Field label="Egress version">{data.version}</Field>
          </SimpleGrid>
          <div>
            <Text size="xs" c="dimmed" mb={4}>
              Credentials by slot
            </Text>
            {credentials.length === 0 ? (
              <Text size="sm">—</Text>
            ) : (
              <Table.ScrollContainer minWidth={360}>
                <Table>
                  <Table.Tbody>
                    {credentials.map(([slot, id]) => (
                      <Table.Tr key={slot}>
                        <Table.Td>
                          <Code>{slot}</Code>
                        </Table.Td>
                        <Table.Td ff="monospace">{id}</Table.Td>
                      </Table.Tr>
                    ))}
                  </Table.Tbody>
                </Table>
              </Table.ScrollContainer>
            )}
          </div>
          <div>
            <Text size="xs" c="dimmed" mb={4}>
              Grants
            </Text>
            <Grants grants={data.grants} />
          </div>
          <Accordion variant="contained">
            <Accordion.Item value="effective">
              <Accordion.Control>
                <Text size="sm">Effective configuration (what the node gets)</Text>
              </Accordion.Control>
              <Accordion.Panel>
                {data.effective ? (
                  <Code block>{JSON.stringify(data.effective, null, 2)}</Code>
                ) : (
                  <Text size="sm" c="dimmed">
                    Not part of the egress configuration (no egress network, or deleted).
                  </Text>
                )}
              </Accordion.Panel>
            </Accordion.Item>
          </Accordion>
        </Stack>
      )}
      {editing && data && (
        <EditFields machine={machine} fields={fields} onClose={() => setEditing(false)} />
      )}
      {granting && <CreateGrant machine={machine.id} onClose={() => setGranting(false)} />}
    </Card>
  );
}

// マシンの画面の egress の欄。network が none のマシンには egress がないので何も出さない。
export function MachineEgressSection({ machine }: { machine: Schemas['Machine'] }) {
  if (machine.network === 'none') return null;
  return <Section machine={machine} />;
}
