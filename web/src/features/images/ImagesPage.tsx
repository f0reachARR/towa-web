import {
  Badge,
  Button,
  Code,
  Group,
  Stack,
  Table,
  Tabs,
  Text,
  Title,
  Tooltip,
} from '@mantine/core';
import { notifications } from '@mantine/notifications';
import { IconDownload, IconPlus, IconTag } from '@tabler/icons-react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';

import { fetchClient } from '@/shared/api/client';
import { call, newKey } from '@/shared/api/call';
import { formatBytes } from '@/shared/lib/bytes';
import { relativeTime } from '@/shared/lib/time';
import { ConfirmButton } from '@/shared/ui/ConfirmButton';
import { QueryState } from '@/shared/ui/QueryState';

import { imagesQuery, refetchImages, tagsQuery, templatesQuery } from './api';
import { CreateTemplate } from './CreateTemplate';
import { ImportImage } from './ImportImage';
import { SetTag } from './SetTag';

const stateColor: Record<string, string> = {
  ready: 'teal',
  importing: 'yellow',
  deleting: 'orange',
  failed: 'red',
  deleted: 'gray',
};

function Images({ project }: { project: string }) {
  const { data, isPending, error } = useQuery(imagesQuery(project));
  const queryClient = useQueryClient();
  const [importing, setImporting] = useState(false);
  const images = data?.images ?? [];

  const remove = async (id: string) => {
    const result = await call(
      'delete the image',
      fetchClient.DELETE('/api/v1/images/{id}', { params: { path: { id }, header: newKey() } }),
    );
    refetchImages(queryClient);
    if (result) {
      notifications.show({ title: 'Deleting', message: `Operation ${result.operation.id}` });
    }
  };

  return (
    <Stack>
      <Group justify="flex-end">
        <Button leftSection={<IconDownload size={16} />} onClick={() => setImporting(true)}>
          Import image
        </Button>
      </Group>
      <QueryState
        pending={isPending}
        error={error}
        empty={images.length === 0}
        emptyText="No images"
      />
      {images.length > 0 && (
        <Table.ScrollContainer minWidth={720}>
          <Table>
            <Table.Thead>
              <Table.Tr>
                <Table.Th>Image</Table.Th>
                <Table.Th>State</Table.Th>
                <Table.Th>Size</Table.Th>
                <Table.Th>Origin</Table.Th>
                <Table.Th>Created</Table.Th>
                <Table.Th />
              </Table.Tr>
            </Table.Thead>
            <Table.Tbody>
              {images.map((i) => (
                <Table.Tr key={i.id}>
                  <Table.Td>
                    <Text size="sm" fw={500}>
                      {i.name ?? i.reference}
                    </Text>
                    <Text size="xs" c="dimmed" ff="monospace">
                      {i.id}
                    </Text>
                  </Table.Td>
                  <Table.Td>
                    <Tooltip label={i.error?.message ?? ''} disabled={!i.error}>
                      <Badge variant="light" color={stateColor[i.state] ?? 'gray'}>
                        {i.state}
                      </Badge>
                    </Tooltip>
                  </Table.Td>
                  <Table.Td>{formatBytes(i.size_bytes)}</Table.Td>
                  <Table.Td>
                    <Text size="sm">
                      {i.source_machine ? `commit of ${i.source_machine}` : i.reference}
                    </Text>
                  </Table.Td>
                  <Table.Td>{relativeTime(i.created_ms)}</Table.Td>
                  <Table.Td>
                    {/* towa が消せるのは ready か failed の Image だけ */}
                    <ConfirmButton
                      title="Delete this image?"
                      message={`${i.name ?? i.reference} is deleted on its node. towa refuses while templates, machines or tags use it.`}
                      disabled={i.state !== 'ready' && i.state !== 'failed'}
                      onConfirm={() => remove(i.id)}
                    >
                      Delete
                    </ConfirmButton>
                  </Table.Td>
                </Table.Tr>
              ))}
            </Table.Tbody>
          </Table>
        </Table.ScrollContainer>
      )}
      <ImportImage project={project} opened={importing} onClose={() => setImporting(false)} />
    </Stack>
  );
}

function Templates({ project }: { project: string }) {
  const { data, isPending, error } = useQuery(templatesQuery(project));
  const queryClient = useQueryClient();
  const [creating, setCreating] = useState(false);
  const templates = data?.templates ?? [];

  const remove = async (id: string) => {
    await call(
      'delete the template',
      fetchClient.DELETE('/api/v1/templates/{id}', { params: { path: { id } } }),
    );
    refetchImages(queryClient);
  };

  return (
    <Stack>
      <Group justify="flex-end">
        <Button leftSection={<IconPlus size={16} />} onClick={() => setCreating(true)}>
          New template
        </Button>
      </Group>
      <QueryState
        pending={isPending}
        error={error}
        empty={templates.length === 0}
        emptyText="No templates"
      />
      {templates.length > 0 && (
        <Table.ScrollContainer minWidth={720}>
          <Table>
            <Table.Thead>
              <Table.Tr>
                <Table.Th>Template</Table.Th>
                <Table.Th>Image</Table.Th>
                <Table.Th>Class</Table.Th>
                <Table.Th>Size</Table.Th>
                <Table.Th />
              </Table.Tr>
            </Table.Thead>
            <Table.Tbody>
              {templates.map((t) => (
                <Table.Tr key={t.id}>
                  <Table.Td>
                    <Text size="sm" fw={500}>
                      {t.name}
                    </Text>
                    <Text size="xs" c="dimmed" ff="monospace">
                      {t.id}
                    </Text>
                  </Table.Td>
                  <Table.Td>
                    {t.image_tag ? (
                      <Badge variant="outline">tag {t.image_tag}</Badge>
                    ) : (
                      <Code>{t.image}</Code>
                    )}
                  </Table.Td>
                  <Table.Td>
                    {t.runtime_class} · {t.network}
                  </Table.Td>
                  <Table.Td>
                    {t.resources.vcpus} vCPU · {formatBytes(t.resources.memory_bytes)} ·{' '}
                    {formatBytes(t.resources.disk_bytes)}
                  </Table.Td>
                  <Table.Td>
                    <ConfirmButton
                      title="Delete this template?"
                      message={`${t.name} goes away. Machines made from it are not affected.`}
                      onConfirm={() => remove(t.id)}
                    >
                      Delete
                    </ConfirmButton>
                  </Table.Td>
                </Table.Tr>
              ))}
            </Table.Tbody>
          </Table>
        </Table.ScrollContainer>
      )}
      <CreateTemplate project={project} opened={creating} onClose={() => setCreating(false)} />
    </Stack>
  );
}

function Tags({ project }: { project: string }) {
  const { data, isPending, error } = useQuery(tagsQuery(project));
  const queryClient = useQueryClient();
  // 開いている書式。{} は新しいタグ、tag があれば付け替え。
  const [editing, setEditing] = useState<{ tag?: string; image?: string }>();
  const tags = data?.tags ?? [];

  const remove = async (tag: string) => {
    await call(
      'remove the tag',
      fetchClient.DELETE('/api/v1/projects/{project}/image-tags/{tag}', {
        params: { path: { project, tag } },
      }),
    );
    refetchImages(queryClient);
  };

  return (
    <Stack>
      <Group justify="flex-end">
        <Button leftSection={<IconTag size={16} />} onClick={() => setEditing({})}>
          Set a tag
        </Button>
      </Group>
      <QueryState pending={isPending} error={error} empty={tags.length === 0} emptyText="No tags" />
      {tags.length > 0 && (
        <Table.ScrollContainer minWidth={560}>
          <Table>
            <Table.Thead>
              <Table.Tr>
                <Table.Th>Tag</Table.Th>
                <Table.Th>Image</Table.Th>
                <Table.Th>Updated</Table.Th>
                <Table.Th />
              </Table.Tr>
            </Table.Thead>
            <Table.Tbody>
              {tags.map((t) => (
                <Table.Tr key={t.tag}>
                  <Table.Td>{t.tag}</Table.Td>
                  <Table.Td>
                    <Code>{t.image}</Code>
                  </Table.Td>
                  <Table.Td>{relativeTime(t.updated_ms)}</Table.Td>
                  <Table.Td>
                    <Group gap={4} wrap="nowrap" justify="flex-end">
                      <Button
                        variant="subtle"
                        size="compact-sm"
                        onClick={() => setEditing({ tag: t.tag, image: t.image })}
                      >
                        Move
                      </Button>
                      <ConfirmButton
                        title="Remove this tag?"
                        message={`Templates that follow ${t.tag} cannot make machines until it is set again.`}
                        confirmLabel="Remove"
                        onConfirm={() => remove(t.tag)}
                      >
                        Remove
                      </ConfirmButton>
                    </Group>
                  </Table.Td>
                </Table.Tr>
              ))}
            </Table.Tbody>
          </Table>
        </Table.ScrollContainer>
      )}
      {/* 開くたびに作り直し、書式の初期値を選んだタグにする */}
      {editing && (
        <SetTag
          project={project}
          tag={editing.tag}
          image={editing.image}
          opened
          onClose={() => setEditing(undefined)}
        />
      )}
    </Stack>
  );
}

export function ImagesPage({ project }: { project: string }) {
  return (
    <Stack>
      <Title order={2}>Images</Title>
      <Tabs defaultValue="images" keepMounted={false}>
        <Tabs.List>
          <Tabs.Tab value="images">Images</Tabs.Tab>
          <Tabs.Tab value="templates">Templates</Tabs.Tab>
          <Tabs.Tab value="tags">Tags</Tabs.Tab>
        </Tabs.List>
        <Tabs.Panel value="images" pt="md">
          <Images project={project} />
        </Tabs.Panel>
        <Tabs.Panel value="templates" pt="md">
          <Templates project={project} />
        </Tabs.Panel>
        <Tabs.Panel value="tags" pt="md">
          <Tags project={project} />
        </Tabs.Panel>
      </Tabs>
    </Stack>
  );
}
