import {
  Alert,
  Button,
  Group,
  Modal,
  NumberInput,
  Select,
  Stack,
  Table,
  Text,
  TextInput,
} from '@mantine/core';
import { useForm } from '@mantine/form';
import { IconPlus } from '@tabler/icons-react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';

import { type Schemas, errorMessage, fetchClient } from '@/shared/api/client';
import { call } from '@/shared/api/call';
import { absoluteTime, relativeTime } from '@/shared/lib/time';
import { ConfirmButton } from '@/shared/ui/ConfirmButton';
import { QueryState } from '@/shared/ui/QueryState';

import { leasesQuery, refetchMachines } from './api';
import { MAX_TTL_SECS, type TtlUnit, ttlSecs } from './bodies';

type Lease = Schemas['Lease'];

interface Values {
  ttl: number;
  unit: TtlUnit;
  note: string;
}

// Lease を作る (lease なし) か、延ばす (lease あり)。延ばすと期限は今から ttl 後になる。
function LeaseForm({
  machine,
  lease,
  onClose,
}: {
  machine: string;
  lease?: Lease;
  onClose: () => void;
}) {
  const queryClient = useQueryClient();
  const [error, setError] = useState<string>();
  const [pending, setPending] = useState(false);
  const form = useForm<Values>({
    initialValues: { ttl: 1, unit: 'hours', note: '' },
    validate: {
      ttl: (v, all) => {
        const secs = ttlSecs(v, all.unit);
        return secs >= 1 && secs <= MAX_TTL_SECS ? null : 'From 1 second to 7 days';
      },
      note: (v) => (new TextEncoder().encode(v).length <= 200 ? null : 'At most 200 bytes'),
    },
  });

  const submit = form.onSubmit(async (v) => {
    setPending(true);
    setError(undefined);
    const ttl_secs = ttlSecs(v.ttl, v.unit);
    const result = lease
      ? await fetchClient.PUT('/api/v1/leases/{id}', {
          params: { path: { id: lease.id } },
          body: { ttl_secs },
        })
      : await fetchClient.POST('/api/v1/machines/{id}/leases', {
          params: { path: { id: machine } },
          body: v.note ? { ttl_secs, note: v.note } : { ttl_secs },
        });
    setPending(false);
    refetchMachines(queryClient);
    if (result.error) {
      setError(errorMessage(result.error));
      return;
    }
    onClose();
  });

  return (
    <Modal opened onClose={onClose} title={lease ? 'Renew lease' : 'New lease'}>
      <form onSubmit={submit}>
        <Stack>
          {error && <Alert color="red">{error}</Alert>}
          <Text size="sm" c="dimmed">
            {lease
              ? 'The lease then expires this long from now.'
              : 'While a lease holds, the machine is not suspended when idle.'}
          </Text>
          <Group grow align="flex-start">
            <NumberInput label="For" min={1} {...form.getInputProps('ttl')} />
            <Select
              label="Unit"
              data={['minutes', 'hours', 'days']}
              allowDeselect={false}
              {...form.getInputProps('unit')}
            />
          </Group>
          {!lease && (
            <TextInput label="Note" placeholder="optional" {...form.getInputProps('note')} />
          )}
          <Group justify="flex-end">
            <Button type="button" variant="default" onClick={onClose}>
              Cancel
            </Button>
            <Button type="submit" loading={pending}>
              {lease ? 'Renew' : 'Create'}
            </Button>
          </Group>
        </Stack>
      </form>
    </Modal>
  );
}

export function Leases({ id }: { id: string }) {
  const { data, isPending, error } = useQuery(leasesQuery(id));
  const queryClient = useQueryClient();
  // 開いている書式。null は新しい Lease。
  const [editing, setEditing] = useState<Lease | null>();
  const leases = data?.leases ?? [];

  const release = async (lease: string) => {
    await call(
      'release the lease',
      fetchClient.DELETE('/api/v1/leases/{id}', { params: { path: { id: lease } } }),
    );
    refetchMachines(queryClient);
  };

  return (
    <Stack gap="xs">
      <Group justify="flex-end">
        <Button
          size="compact-sm"
          variant="default"
          leftSection={<IconPlus size={14} />}
          onClick={() => setEditing(null)}
        >
          New lease
        </Button>
      </Group>
      <QueryState
        pending={isPending}
        error={error}
        empty={leases.length === 0}
        emptyText="No leases"
      />
      {leases.length > 0 && (
        <Table.ScrollContainer minWidth={520}>
          <Table>
            <Table.Thead>
              <Table.Tr>
                <Table.Th>Holder</Table.Th>
                <Table.Th>Note</Table.Th>
                <Table.Th>Expires</Table.Th>
                <Table.Th />
              </Table.Tr>
            </Table.Thead>
            <Table.Tbody>
              {leases.map((l) => (
                <Table.Tr key={l.id}>
                  <Table.Td>{l.holder}</Table.Td>
                  <Table.Td>{l.note}</Table.Td>
                  <Table.Td title={absoluteTime(l.expires_ms)}>
                    {relativeTime(l.expires_ms)}
                  </Table.Td>
                  <Table.Td>
                    <Group gap={4} wrap="nowrap" justify="flex-end">
                      <Button variant="subtle" size="compact-sm" onClick={() => setEditing(l)}>
                        Renew
                      </Button>
                      <ConfirmButton
                        title="Release this lease?"
                        message="The machine's idle time is then counted from now."
                        confirmLabel="Release"
                        onConfirm={() => release(l.id)}
                      >
                        Release
                      </ConfirmButton>
                    </Group>
                  </Table.Td>
                </Table.Tr>
              ))}
            </Table.Tbody>
          </Table>
        </Table.ScrollContainer>
      )}
      {editing !== undefined && (
        <LeaseForm
          machine={id}
          lease={editing ?? undefined}
          onClose={() => setEditing(undefined)}
        />
      )}
    </Stack>
  );
}
