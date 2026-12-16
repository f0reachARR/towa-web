import { Alert, Button, Group, Modal, Select, Stack, TextInput } from '@mantine/core';
import { useForm } from '@mantine/form';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';

import { errorMessage, fetchClient } from '@/shared/api/client';
import { newKey } from '@/shared/api/call';

import { imagesQuery, refetchImages, tagsQuery } from './api';
import { NAME, NAME_ERROR } from './bodies';

// タグを Image に付ける、付け替える (PUT なので同じ書式で両方)。`tag` を渡すと付け替え。
export function SetTag({
  project,
  tag,
  image,
  opened,
  onClose,
}: {
  project: string;
  tag?: string;
  image?: string;
  opened: boolean;
  onClose: () => void;
}) {
  const images = useQuery({ ...imagesQuery(project), enabled: opened });
  // 新しく付けるとき、ある名前なら付け替えになってしまう (PUT は同じ書式)。付け替えは Move で行う。
  const tags = useQuery({ ...tagsQuery(project), enabled: opened && tag === undefined });
  const taken = (tags.data?.tags ?? []).map((t) => t.tag);
  const queryClient = useQueryClient();
  const [error, setError] = useState<string>();
  const [pending, setPending] = useState(false);
  const form = useForm({
    initialValues: { tag: tag ?? '', image: image ?? '' },
    validate: {
      tag: (v) =>
        !NAME.test(v)
          ? NAME_ERROR
          : tag === undefined && taken.includes(v)
            ? 'This tag exists; use Move on its row'
            : null,
      image: (v) => (v ? null : 'Pick an image'),
    },
  });
  // towa は ready の Image にだけタグを付ける。
  const options = (images.data?.images ?? [])
    .filter((i) => i.state === 'ready')
    .map((i) => ({ value: i.id, label: i.name ?? i.reference }));

  const submit = form.onSubmit(async (values) => {
    setPending(true);
    setError(undefined);
    const result = await fetchClient.PUT('/api/v1/projects/{project}/image-tags/{tag}', {
      params: { path: { project, tag: values.tag }, header: newKey() },
      body: { image: values.image },
    });
    setPending(false);
    if (result.error) {
      setError(errorMessage(result.error));
      return;
    }
    refetchImages(queryClient);
    form.reset();
    onClose();
  });

  return (
    <Modal opened={opened} onClose={onClose} title={tag ? `Move tag ${tag}` : 'Set a tag'}>
      <form onSubmit={submit}>
        <Stack>
          {error && <Alert color="red">{error}</Alert>}
          <TextInput label="Tag" disabled={tag !== undefined} {...form.getInputProps('tag')} />
          <Select
            label="Image"
            description="Only ready images"
            data={options}
            searchable
            nothingFoundMessage={images.isPending ? 'Loading…' : 'No ready images'}
            {...form.getInputProps('image')}
          />
          <Group justify="flex-end">
            <Button type="button" variant="default" onClick={onClose}>
              Cancel
            </Button>
            <Button type="submit" loading={pending}>
              Save
            </Button>
          </Group>
        </Stack>
      </form>
    </Modal>
  );
}
