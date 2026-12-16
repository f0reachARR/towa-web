import { Button, Code, Group, Stack, Table, TextInput } from '@mantine/core';
import { useForm } from '@mantine/form';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';

import { fetchClient } from '@/shared/api/client';
import { call } from '@/shared/api/call';
import { ConfirmButton } from '@/shared/ui/ConfirmButton';
import { QueryState } from '@/shared/ui/QueryState';
import { Toolbar } from '@/shared/ui/Toolbar';

import { refetchRegistries, registriesQuery } from './api';
import { normalizeHost, validHost } from './body';

export function Registries() {
  const queryClient = useQueryClient();
  const query = useQuery(registriesQuery());
  const [pending, setPending] = useState(false);
  const form = useForm({ initialValues: { host: '' }, validate: { host: validHost } });
  const hosts = query.data?.registries ?? [];

  const allow = form.onSubmit(async ({ host }) => {
    setPending(true);
    const done = await call(
      'allow the registry',
      fetchClient.PUT('/api/v1/registries/{host}', {
        params: { path: { host: normalizeHost(host) } },
      }),
    );
    setPending(false);
    refetchRegistries(queryClient);
    if (done !== undefined) form.reset();
  });

  return (
    <Stack>
      <form onSubmit={allow}>
        <Group align="flex-start" gap="xs" wrap="nowrap">
          <TextInput
            placeholder="ghcr.io or registry.example:5000"
            aria-label="Registry host"
            style={{ flex: 1 }}
            {...form.getInputProps('host')}
          />
          <Button type="submit" loading={pending}>
            Allow
          </Button>
        </Group>
      </form>
      <Toolbar reloading={query.isFetching} onReload={() => void query.refetch()} />
      <QueryState
        pending={query.isPending}
        error={query.error}
        empty={hosts.length === 0}
        emptyText="No registries allowed: images cannot be imported"
      />
      {hosts.length > 0 && (
        <Table>
          <Table.Tbody>
            {hosts.map((h) => (
              <Table.Tr key={h}>
                <Table.Td>
                  <Code>{h}</Code>
                </Table.Td>
                <Table.Td ta="right">
                  <ConfirmButton
                    title={`Disallow ${h}?`}
                    confirmLabel="Disallow"
                    message="Images can no longer be imported from it."
                    onConfirm={async () => {
                      await call(
                        'disallow the registry',
                        fetchClient.DELETE('/api/v1/registries/{host}', {
                          params: { path: { host: h } },
                        }),
                      );
                      refetchRegistries(queryClient);
                    }}
                  >
                    Disallow
                  </ConfirmButton>
                </Table.Td>
              </Table.Tr>
            ))}
          </Table.Tbody>
        </Table>
      )}
    </Stack>
  );
}
