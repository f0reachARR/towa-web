import { Alert, Autocomplete, Button, Group, Modal, Stack, Text, TextInput } from '@mantine/core';
import { useForm } from '@mantine/form';
import { notifications } from '@mantine/notifications';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';

import { errorMessage, fetchClient } from '@/shared/api/client';
import { newKey } from '@/shared/api/call';

import { type Machine, imageTagsQuery, refetchMachines } from './api';
import { type CommitValues, NAME, NAME_ERROR, toCommitBody } from './bodies';

// stopped のマシンのディスクから Image を作る。towa は 202 と操作を返す。Image ができるまで、
// マシンの望む状態と restore_policy は変えられない。
export function CommitMachine({
  machine,
  opened,
  onClose,
}: {
  machine: Machine;
  opened: boolean;
  onClose: () => void;
}) {
  const tags = useQuery({ ...imageTagsQuery(machine.project), enabled: opened });
  const queryClient = useQueryClient();
  const [error, setError] = useState<string>();
  const [pending, setPending] = useState(false);
  const form = useForm<CommitValues>({
    initialValues: { name: '', tag: '', user: '' },
    validate: {
      name: (v) => (!v || NAME.test(v) ? null : NAME_ERROR),
      tag: (v) => (!v || NAME.test(v) ? null : NAME_ERROR),
    },
  });

  const submit = form.onSubmit(async (values) => {
    setPending(true);
    setError(undefined);
    const result = await fetchClient.POST('/api/v1/machines/{id}/commit', {
      params: { path: { id: machine.id }, header: newKey() },
      body: toCommitBody(values),
    });
    setPending(false);
    if (result.error || !result.data) {
      setError(errorMessage(result.error));
      return;
    }
    refetchMachines(queryClient);
    notifications.show({
      title: 'Committing',
      message: `Image ${result.data.image.id} (operation ${result.data.operation.id}). It is in the project's images.`,
    });
    form.reset();
    onClose();
  });

  return (
    <Modal opened={opened} onClose={onClose} title="Commit to an image" size="lg">
      <form onSubmit={submit}>
        <Stack>
          {error && <Alert color="red">{error}</Alert>}
          <Text size="sm" c="dimmed">
            Makes an image from this machine&apos;s disk. Until the image is ready or failed, the
            machine cannot be started and its restore policy cannot change.
          </Text>
          <TextInput label="Image name" placeholder="optional" {...form.getInputProps('name')} />
          <Autocomplete
            label="Tag"
            description="Moved to the new image when it is ready, if the tag has not moved meanwhile"
            placeholder="optional"
            data={(tags.data?.tags ?? []).map((t) => t.tag)}
            {...form.getInputProps('tag')}
          />
          <TextInput
            label="Default user"
            description="Instead of the source image's: name, uid, name:group or uid:gid"
            placeholder="optional"
            {...form.getInputProps('user')}
          />
          <Group justify="flex-end">
            <Button type="button" variant="default" onClick={onClose}>
              Cancel
            </Button>
            <Button type="submit" loading={pending}>
              Commit
            </Button>
          </Group>
        </Stack>
      </form>
    </Modal>
  );
}
