import { Badge, Card, Group, Stack, Text, Title } from '@mantine/core';
import { useQuery } from '@tanstack/react-query';

import { QueryState } from '@/shared/ui/QueryState';
import { AnchorLink } from '@/shared/ui/links';

import { membersQuery, projectsQuery } from './api';

function Members({ project }: { project: string }) {
  const { data, isPending, error } = useQuery(membersQuery(project));
  const members = data?.members ?? [];
  if (isPending || error || members.length === 0) {
    return (
      <QueryState
        pending={isPending}
        error={error}
        empty={members.length === 0}
        emptyText="No members"
      />
    );
  }
  return (
    <Group gap={6}>
      {members.map((m) => (
        <Badge key={m.principal} variant="light" color={m.role === 'admin' ? 'indigo' : 'gray'}>
          {m.principal} · {m.role}
        </Badge>
      ))}
    </Group>
  );
}

// トークンが届く Project の一覧。
export function ProjectsPage() {
  const { data, isPending, error } = useQuery(projectsQuery());
  const projects = data?.projects ?? [];
  return (
    <Stack>
      <Title order={2}>Projects</Title>
      <QueryState
        pending={isPending}
        error={error}
        empty={projects.length === 0}
        emptyText="This token reaches no project"
      />
      {projects.map((p) => (
        <Card key={p.id} withBorder>
          <Stack gap="xs">
            <Group justify="space-between">
              <AnchorLink to="/projects/$project/machines" params={{ project: p.id }} fw={600}>
                {p.name}
              </AnchorLink>
              <Text size="xs" c="dimmed" ff="monospace">
                {p.id}
              </Text>
            </Group>
            <Members project={p.id} />
          </Stack>
        </Card>
      ))}
    </Stack>
  );
}
