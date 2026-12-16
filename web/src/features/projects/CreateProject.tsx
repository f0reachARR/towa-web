import { Alert, Button, Group, Modal, Stack, TextInput } from '@mantine/core';
import { useForm } from '@mantine/form';
import { useQueryClient } from '@tanstack/react-query';
import { useNavigate } from '@tanstack/react-router';
import { useState } from 'react';

import { errorMessage, fetchClient } from '@/shared/api/client';
import { newKey } from '@/shared/api/call';

import { refetchProjects } from './api';

const NAME = /^[a-z0-9][a-z0-9-]{0,62}$/;

// Project を作る (運用者だけ)。作ったら設定の画面でメンバーを加える。
export function CreateProject({ opened, onClose }: { opened: boolean; onClose: () => void }) {
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const [error, setError] = useState<string>();
  const [pending, setPending] = useState(false);
  const form = useForm({
    initialValues: { name: '' },
    validate: {
      name: (v) => (NAME.test(v) ? null : '1 to 63 of a-z, 0-9 and -, not starting with -'),
    },
  });

  const submit = form.onSubmit(async ({ name }) => {
    setPending(true);
    setError(undefined);
    const result = await fetchClient.POST('/api/v1/projects', {
      params: { header: newKey() },
      body: { name },
    });
    setPending(false);
    if (result.error || !result.data) {
      setError(errorMessage(result.error));
      return;
    }
    refetchProjects(queryClient);
    form.reset();
    onClose();
    void navigate({ to: '/projects/$project/settings', params: { project: result.data.id } });
  });

  return (
    <Modal opened={opened} onClose={onClose} title="New project">
      <form onSubmit={submit}>
        <Stack>
          {error && <Alert color="red">{error}</Alert>}
          <TextInput label="Name" {...form.getInputProps('name')} />
          <Group justify="flex-end">
            <Button type="button" variant="default" onClick={onClose}>
              Cancel
            </Button>
            <Button type="submit" loading={pending}>
              Create
            </Button>
          </Group>
        </Stack>
      </form>
    </Modal>
  );
}
