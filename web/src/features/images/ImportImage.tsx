import { Alert, Button, Group, Modal, Stack, TextInput } from '@mantine/core';
import { useForm } from '@mantine/form';
import { notifications } from '@mantine/notifications';
import { useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';

import { errorMessage, fetchClient } from '@/shared/api/client';
import { newKey } from '@/shared/api/call';

import { refetchImages } from './api';
import { type ImportValues, NAME, NAME_ERROR, toImportBody } from './bodies';

// OCI イメージの取り込み。towa は 202 と操作を返し、Image は importing で一覧に出る
// (ready になるのは image. の出来事で知る)。
export function ImportImage({
  project,
  opened,
  onClose,
}: {
  project: string;
  opened: boolean;
  onClose: () => void;
}) {
  const queryClient = useQueryClient();
  const [error, setError] = useState<string>();
  const [pending, setPending] = useState(false);
  const form = useForm<ImportValues>({
    initialValues: { reference: '', name: '', user: '' },
    validate: {
      reference: (v) =>
        !v.trim() ? 'Enter an OCI reference' : /\s/.test(v.trim()) ? 'No spaces' : null,
      name: (v) => (!v || NAME.test(v) ? null : NAME_ERROR),
    },
  });

  const submit = form.onSubmit(async (values) => {
    setPending(true);
    setError(undefined);
    const result = await fetchClient.POST('/api/v1/projects/{project}/images', {
      params: { path: { project }, header: newKey() },
      body: toImportBody(values),
    });
    setPending(false);
    if (result.error || !result.data) {
      setError(errorMessage(result.error));
      return;
    }
    refetchImages(queryClient);
    notifications.show({
      title: 'Importing',
      message: `${result.data.image.name ?? result.data.image.reference} (operation ${result.data.operation.id})`,
    });
    form.reset();
    onClose();
  });

  return (
    <Modal opened={opened} onClose={onClose} title="Import image" size="lg">
      <form onSubmit={submit}>
        <Stack>
          {error && <Alert color="red">{error}</Alert>}
          <TextInput
            label="Reference"
            description="Only from registries the operator allowed"
            placeholder="docker.io/library/ubuntu:24.04"
            {...form.getInputProps('reference')}
          />
          <TextInput label="Name" placeholder="optional" {...form.getInputProps('name')} />
          <TextInput
            label="Default user"
            description="For exec, instead of the image's User: name, uid, name:group or uid:gid"
            placeholder="optional"
            {...form.getInputProps('user')}
          />
          <Group justify="flex-end">
            <Button type="button" variant="default" onClick={onClose}>
              Cancel
            </Button>
            <Button type="submit" loading={pending}>
              Import
            </Button>
          </Group>
        </Stack>
      </form>
    </Modal>
  );
}
