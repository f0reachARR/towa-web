import { Badge, Code, Stack, Table, Tabs, Text, Title, Tooltip } from '@mantine/core';
import { useQuery } from '@tanstack/react-query';

import { formatBytes } from '@/shared/lib/bytes';
import { relativeTime } from '@/shared/lib/time';
import { QueryState } from '@/shared/ui/QueryState';

import { imagesQuery, tagsQuery, templatesQuery } from './api';

const stateColor: Record<string, string> = {
  ready: 'teal',
  importing: 'yellow',
  deleting: 'orange',
  failed: 'red',
  deleted: 'gray',
};

function Images({ project }: { project: string }) {
  const { data, isPending, error } = useQuery(imagesQuery(project));
  const images = data?.images ?? [];
  if (images.length === 0) {
    return <QueryState pending={isPending} error={error} empty emptyText="No images" />;
  }
  return (
    <Table.ScrollContainer minWidth={640}>
      <Table>
        <Table.Thead>
          <Table.Tr>
            <Table.Th>Image</Table.Th>
            <Table.Th>State</Table.Th>
            <Table.Th>Size</Table.Th>
            <Table.Th>Origin</Table.Th>
            <Table.Th>Created</Table.Th>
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
            </Table.Tr>
          ))}
        </Table.Tbody>
      </Table>
    </Table.ScrollContainer>
  );
}

function Templates({ project }: { project: string }) {
  const { data, isPending, error } = useQuery(templatesQuery(project));
  const templates = data?.templates ?? [];
  if (templates.length === 0) {
    return <QueryState pending={isPending} error={error} empty emptyText="No templates" />;
  }
  return (
    <Table.ScrollContainer minWidth={640}>
      <Table>
        <Table.Thead>
          <Table.Tr>
            <Table.Th>Template</Table.Th>
            <Table.Th>Image</Table.Th>
            <Table.Th>Class</Table.Th>
            <Table.Th>Size</Table.Th>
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
            </Table.Tr>
          ))}
        </Table.Tbody>
      </Table>
    </Table.ScrollContainer>
  );
}

function Tags({ project }: { project: string }) {
  const { data, isPending, error } = useQuery(tagsQuery(project));
  const tags = data?.tags ?? [];
  if (tags.length === 0) {
    return <QueryState pending={isPending} error={error} empty emptyText="No tags" />;
  }
  return (
    <Table>
      <Table.Thead>
        <Table.Tr>
          <Table.Th>Tag</Table.Th>
          <Table.Th>Image</Table.Th>
          <Table.Th>Updated</Table.Th>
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
          </Table.Tr>
        ))}
      </Table.Tbody>
    </Table>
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
