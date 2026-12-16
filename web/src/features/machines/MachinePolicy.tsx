import { Alert, Button, Group, NumberInput, Select, SimpleGrid, Stack } from '@mantine/core';
import { useForm } from '@mantine/form';
import { useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';

import { errorMessage, fetchClient } from '@/shared/api/client';

import { type Machine, refetchMachines } from './api';
import { type PolicyValues, policyValues, toPolicyChange } from './bodies';

// idle での suspend と restore policy。読んだ generation を If-Match で送る (MachineActions と同じ)。
// 値が変わったら作り直すよう、呼ぶ側が key を付ける (generation は含めない：断られても書きかけを残す)。
export function MachinePolicy({ machine }: { machine: Machine }) {
  const queryClient = useQueryClient();
  const [error, setError] = useState<string>();
  const [pending, setPending] = useState(false);
  const form = useForm<PolicyValues>({
    initialValues: policyValues(machine),
    validate: {
      idle_suspend_mins: (v) => (v === '' || (v >= 1 && v <= 43200) ? null : '1 to 43200 minutes'),
    },
  });
  const change = toPolicyChange(machine, form.values);
  const dirty = Object.keys(change).length > 0;

  const submit = form.onSubmit(async (values) => {
    setPending(true);
    setError(undefined);
    const result = await fetchClient.PATCH('/api/v1/machines/{id}', {
      params: { path: { id: machine.id }, header: { 'If-Match': String(machine.generation) } },
      body: toPolicyChange(machine, values),
    });
    setPending(false);
    refetchMachines(queryClient);
    if (result.error) setError(errorMessage(result.error));
  });

  const gone = machine.desired_state === 'deleted';
  return (
    <form onSubmit={submit}>
      <Stack gap="xs">
        {error && (
          <Alert color="red" withCloseButton onClose={() => setError(undefined)}>
            {error}
          </Alert>
        )}
        <SimpleGrid cols={{ base: 1, xs: 2 }}>
          <NumberInput
            label="Suspend when idle (minutes)"
            description="Empty: never. The class must support suspend."
            min={1}
            max={43200}
            disabled={gone}
            {...form.getInputProps('idle_suspend_mins')}
          />
          <Select
            label="Restore policy"
            description="When a suspended machine cannot be restored"
            data={[
              { value: 'require', label: 'require (fail, keep the image)' },
              { value: 'cold_boot', label: 'cold_boot (boot from the disk)' },
            ]}
            allowDeselect={false}
            disabled={gone}
            {...form.getInputProps('restore_policy')}
          />
        </SimpleGrid>
        <Group justify="flex-end">
          <Button type="button" variant="default" disabled={!dirty} onClick={() => form.reset()}>
            Reset
          </Button>
          <Button type="submit" disabled={!dirty || gone} loading={pending}>
            Save
          </Button>
        </Group>
      </Stack>
    </form>
  );
}
