import { Alert, Button, Group, Stack, TagsInput, Text } from '@mantine/core';
import { useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';

import { errorMessage, fetchClient } from '@/shared/api/client';

import { type Machine, refetchMachines } from './api';

// 共有の一覧の全体を置き換える。一度共有にしたマシンは、個人に戻せない (towa-api が 409 で断る)。
export function SharedWith({ machine }: { machine: Machine }) {
  const queryClient = useQueryClient();
  const [value, setValue] = useState(machine.shared_with);
  const [error, setError] = useState<string>();
  const [pending, setPending] = useState(false);
  const dirty = value.join('\n') !== machine.shared_with.join('\n');

  const save = async () => {
    setPending(true);
    setError(undefined);
    const result = await fetchClient.PUT('/api/v1/machines/{id}/shared-with', {
      params: { path: { id: machine.id } },
      body: { shared_with: value },
    });
    setPending(false);
    if (result.error) {
      setError(errorMessage(result.error));
      return;
    }
    refetchMachines(queryClient);
  };

  return (
    <Stack gap="xs">
      <Text size="sm" c="dimmed">
        Members who may use this machine besides its egress principal ({machine.egress_principal}),
        or project for every member.
      </Text>
      {error && <Alert color="red">{error}</Alert>}
      <TagsInput
        value={value}
        onChange={setValue}
        placeholder="personal"
        aria-label="Shared with"
      />
      <Group justify="flex-end">
        <Button variant="default" disabled={!dirty} onClick={() => setValue(machine.shared_with)}>
          Reset
        </Button>
        <Button disabled={!dirty} loading={pending} onClick={() => void save()}>
          Save
        </Button>
      </Group>
    </Stack>
  );
}
