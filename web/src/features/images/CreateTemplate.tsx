import {
  Alert,
  Autocomplete,
  Button,
  Group,
  Modal,
  NumberInput,
  SegmentedControl,
  Select,
  SimpleGrid,
  Stack,
  Text,
  TextInput,
} from '@mantine/core';
import { useForm } from '@mantine/form';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';

import { errorMessage, fetchClient } from '@/shared/api/client';
import { newKey } from '@/shared/api/call';
import { GiB, MiB } from '@/shared/lib/bytes';

import { imagesQuery, refetchImages, tagsQuery } from './api';
import { NAME, NAME_ERROR, type TemplateValues, gibToBytes, toTemplateBody } from './bodies';

// 空の欄は '' になるので、数であることも確かめる。範囲は towa の MachineResources。
const inRange = (gib: unknown, min: number, max: number) =>
  typeof gib === 'number' && gibToBytes(gib) >= min && gibToBytes(gib) <= max;

// 使える class はノードが申告するもので、画面からは読めないので、よくあるものを候補にだけ出す。
const CLASSES = ['firecracker', 'gvisor'];

export function CreateTemplate({
  project,
  opened,
  onClose,
}: {
  project: string;
  opened: boolean;
  onClose: () => void;
}) {
  const images = useQuery({ ...imagesQuery(project), enabled: opened });
  const tags = useQuery({ ...tagsQuery(project), enabled: opened });
  const queryClient = useQueryClient();
  const [error, setError] = useState<string>();
  const [pending, setPending] = useState(false);
  const form = useForm<TemplateValues>({
    initialValues: {
      name: '',
      source: 'image',
      image: '',
      image_tag: '',
      runtime_class: '',
      network: 'none',
      vcpus: 1,
      memory_gib: 1,
      disk_gib: 4,
    },
    validate: {
      name: (v) => (NAME.test(v) ? null : NAME_ERROR),
      image: (v, all) => (all.source === 'image' && !v ? 'Pick an image' : null),
      image_tag: (v, all) => (all.source === 'tag' && !v ? 'Pick a tag' : null),
      runtime_class: (v) => (v.trim() ? null : 'Enter a runtime class'),
      vcpus: (v) => (typeof v === 'number' && v >= 1 && v <= 64 ? null : '1 to 64'),
      memory_gib: (v) => (inRange(v, 128 * MiB, 1024 * GiB) ? null : '128 MiB to 1 TiB'),
      disk_gib: (v) => (inRange(v, MiB, 64 * 1024 * GiB) ? null : '1 MiB to 64 TiB'),
    },
  });
  // 削除中と削除済みの Image からは作れない (towa が 400 で断る)。
  const imageOptions = (images.data?.images ?? [])
    .filter((i) => i.state !== 'deleting' && i.state !== 'deleted')
    .map((i) => ({ value: i.id, label: `${i.name ?? i.reference} (${i.state})` }));
  const tagOptions = (tags.data?.tags ?? []).map((t) => t.tag);

  const submit = form.onSubmit(async (values) => {
    setPending(true);
    setError(undefined);
    const result = await fetchClient.POST('/api/v1/projects/{project}/templates', {
      params: { path: { project }, header: newKey() },
      body: toTemplateBody(values),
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
    <Modal opened={opened} onClose={onClose} title="New template" size="lg">
      <form onSubmit={submit}>
        <Stack>
          {error && <Alert color="red">{error}</Alert>}
          <TextInput label="Name" {...form.getInputProps('name')} />
          <div>
            <Text size="sm" fw={500} mb={4}>
              Image from
            </Text>
            <SegmentedControl
              data={[
                { value: 'image', label: 'An image' },
                { value: 'tag', label: 'A tag' },
              ]}
              {...form.getInputProps('source')}
            />
            <Text size="xs" c="dimmed" mt={4}>
              A template that follows a tag gives new machines the image the tag points at then.
            </Text>
          </div>
          {form.values.source === 'image' ? (
            <Select
              label="Image"
              data={imageOptions}
              searchable
              nothingFoundMessage={images.isPending ? 'Loading…' : 'No images in this project'}
              {...form.getInputProps('image')}
            />
          ) : (
            <Select
              label="Tag"
              data={tagOptions}
              searchable
              nothingFoundMessage={tags.isPending ? 'Loading…' : 'No tags in this project'}
              {...form.getInputProps('image_tag')}
            />
          )}
          <Autocomplete
            label="Runtime class"
            description="One the image's node offers"
            data={CLASSES}
            {...form.getInputProps('runtime_class')}
          />
          <div>
            <Text size="sm" fw={500} mb={4}>
              Network
            </Text>
            <SegmentedControl
              data={[
                { value: 'none', label: 'none' },
                { value: 'egress', label: 'egress' },
              ]}
              {...form.getInputProps('network')}
            />
          </div>
          <SimpleGrid cols={{ base: 1, xs: 3 }}>
            <NumberInput label="vCPUs" min={1} max={64} {...form.getInputProps('vcpus')} />
            <NumberInput
              label="Memory (GiB)"
              min={0.125}
              step={0.25}
              decimalScale={3}
              {...form.getInputProps('memory_gib')}
            />
            <NumberInput
              label="Disk (GiB)"
              min={0.5}
              step={1}
              decimalScale={3}
              {...form.getInputProps('disk_gib')}
            />
          </SimpleGrid>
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
