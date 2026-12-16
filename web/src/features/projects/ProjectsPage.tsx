import { Badge, Button, Card, Group, Stack, Text, Title } from '@mantine/core';
import { IconPlus, IconSettings } from '@tabler/icons-react';
import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';

import { QueryState } from '@/shared/ui/QueryState';
import { AnchorLink, ButtonLink } from '@/shared/ui/links';

import { isOperator, membersQuery, projectsQuery, sessionQuery } from './api';
import { CreateProject } from './CreateProject';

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

// トークンが届く Project の一覧。運用者なら作れる。
export function ProjectsPage() {
  const { data, isPending, error } = useQuery(projectsQuery());
  const session = useQuery(sessionQuery());
  const [creating, setCreating] = useState(false);
  const projects = data?.projects ?? [];
  return (
    <Stack>
      <Group justify="space-between">
        <Title order={2}>Projects</Title>
        {isOperator(session.data) && (
          <Button leftSection={<IconPlus size={16} />} onClick={() => setCreating(true)}>
            New project
          </Button>
        )}
      </Group>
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
              <div>
                <AnchorLink to="/projects/$project/machines" params={{ project: p.id }} fw={600}>
                  {p.name}
                </AnchorLink>
                <Text size="xs" c="dimmed" ff="monospace">
                  {p.id}
                </Text>
              </div>
              <ButtonLink
                to="/projects/$project/settings"
                params={{ project: p.id }}
                variant="default"
                size="compact-sm"
                leftSection={<IconSettings size={14} />}
              >
                Settings
              </ButtonLink>
            </Group>
            <Members project={p.id} />
          </Stack>
        </Card>
      ))}
      <CreateProject opened={creating} onClose={() => setCreating(false)} />
    </Stack>
  );
}
