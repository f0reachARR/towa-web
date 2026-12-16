import { Alert, Button, Group, Modal, Stack, Text, TextInput } from '@mantine/core';
import { useForm } from '@mantine/form';
import { useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';

import { errorMessage, fetchClient } from '@/shared/api/client';
import { newKey } from '@/shared/api/call';

import { refetchNodes } from './api';
import { NAME, validEndpoint } from './status';

// ノードを登録する。towa はノードが最初に応答したときに node_id と hello を入れる。
export function RegisterNode({ opened, onClose }: { opened: boolean; onClose: () => void }) {
  const queryClient = useQueryClient();
  const [error, setError] = useState<string>();
  const [pending, setPending] = useState(false);
  const form = useForm({
    initialValues: { name: '', endpoint: '' },
    validate: {
      name: (v) => (NAME.test(v) ? null : '1 to 63 of a-z, 0-9 and -, not starting with -'),
      endpoint: validEndpoint,
    },
  });

  const submit = form.onSubmit(async (values) => {
    setPending(true);
    setError(undefined);
    const result = await fetchClient.POST('/api/v1/nodes', {
      params: { header: newKey() },
      body: { name: values.name, endpoint: values.endpoint.trim() },
    });
    setPending(false);
    if (result.error) {
      setError(errorMessage(result.error));
      return;
    }
    refetchNodes(queryClient);
    form.reset();
    onClose();
  });

  return (
    <Modal opened={opened} onClose={onClose} title="Register node">
      <form onSubmit={submit}>
        <Stack>
          {error && <Alert color="red">{error}</Alert>}
          <TextInput label="Name" required {...form.getInputProps('name')} />
          <TextInput
            label="Endpoint"
            description="towa-node's gRPC address"
            placeholder="http://10.0.0.2:7440"
            required
            {...form.getInputProps('endpoint')}
          />
          <Text size="xs" c="dimmed">
            towa has no way to remove a node, so check the name and endpoint.
          </Text>
          <Group justify="flex-end">
            <Button type="button" variant="default" onClick={onClose}>
              Cancel
            </Button>
            <Button type="submit" loading={pending}>
              Register
            </Button>
          </Group>
        </Stack>
      </form>
    </Modal>
  );
}
