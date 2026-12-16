import {
  Alert,
  Autocomplete,
  Button,
  Card,
  Group,
  Select,
  Stack,
  Table,
  Text,
  TextInput,
  Title,
} from '@mantine/core';
import { useForm } from '@mantine/form';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';

import { type Schemas, errorMessage, fetchClient } from '@/shared/api/client';
import { call } from '@/shared/api/call';
import { ConfirmButton } from '@/shared/ui/ConfirmButton';
import { QueryState } from '@/shared/ui/QueryState';

import {
  isOperator,
  membersQuery,
  profilesQuery,
  projectQuery,
  refetchProjects,
  sessionQuery,
} from './api';

type Role = Schemas['Role'];
const ROLES: Role[] = ['viewer', 'member', 'admin'];

// towa は default_profile を省くと null を書くので、いつも欄の値 (空なら null) を送る。
export const toProjectChange = (profile: string): Schemas['UpdateProjectRequest'] => ({
  default_profile: profile.trim() || null,
});

function DefaultProfile({ project }: { project: Schemas['Project'] }) {
  const queryClient = useQueryClient();
  const session = useQuery(sessionQuery());
  const operator = isOperator(session.data);
  const profiles = useQuery({ ...profilesQuery(), enabled: operator });
  const [value, setValue] = useState(project.default_profile ?? '');
  const [error, setError] = useState<string>();
  const [pending, setPending] = useState(false);
  const dirty = (value.trim() || null) !== project.default_profile;
  const names = (profiles.data?.items ?? []).map((p) => p.name);
  if (project.default_profile && !names.includes(project.default_profile)) {
    names.unshift(project.default_profile);
  }

  const save = async () => {
    setPending(true);
    setError(undefined);
    const result = await fetchClient.PATCH('/api/v1/projects/{project}', {
      params: { path: { project: project.id } },
      body: toProjectChange(value),
    });
    setPending(false);
    refetchProjects(queryClient);
    if (result.error) setError(errorMessage(result.error));
  };

  return (
    <Stack gap="xs">
      <Text size="sm" c="dimmed">
        The egress profile given to machines created without one. Changing it does not affect
        machines that exist.
      </Text>
      {error && <Alert color="red">{error}</Alert>}
      <Autocomplete
        aria-label="Default profile"
        placeholder="none"
        data={names}
        value={value}
        onChange={setValue}
        description={operator ? undefined : 'Type the profile name (only operators can list them)'}
      />
      <Group justify="flex-end">
        <Button
          variant="default"
          disabled={!dirty}
          onClick={() => setValue(project.default_profile ?? '')}
        >
          Reset
        </Button>
        <Button disabled={!dirty} loading={pending} onClick={() => void save()}>
          Save
        </Button>
      </Group>
    </Stack>
  );
}

function AddMember({ project }: { project: string }) {
  const queryClient = useQueryClient();
  const [error, setError] = useState<string>();
  const [pending, setPending] = useState(false);
  const form = useForm<{ principal: string; role: Role }>({
    initialValues: { principal: '', role: 'member' },
    validate: { principal: (v) => (v.trim() ? null : 'Enter a principal ID or name') },
  });

  const submit = form.onSubmit(async (v) => {
    setPending(true);
    setError(undefined);
    const result = await fetchClient.PUT('/api/v1/projects/{project}/members/{principal}', {
      params: { path: { project, principal: v.principal.trim() } },
      body: { role: v.role },
    });
    setPending(false);
    refetchProjects(queryClient);
    if (result.error) {
      setError(errorMessage(result.error));
      return;
    }
    form.reset();
  });

  return (
    <form onSubmit={submit}>
      <Stack gap="xs">
        {error && <Alert color="red">{error}</Alert>}
        <Group align="flex-start" wrap="wrap">
          <TextInput
            placeholder="Principal ID or name"
            aria-label="Principal"
            style={{ flex: '1 1 200px' }}
            {...form.getInputProps('principal')}
          />
          <Select
            aria-label="Role"
            data={ROLES}
            allowDeselect={false}
            w={120}
            {...form.getInputProps('role')}
          />
          <Button type="submit" loading={pending}>
            Add
          </Button>
        </Group>
      </Stack>
    </form>
  );
}

function Members({ project }: { project: string }) {
  const { data, isPending, error } = useQuery(membersQuery(project));
  const queryClient = useQueryClient();
  const members = data?.members ?? [];

  const setRole = async (principal: string, role: Role) => {
    await call(
      'change the role',
      fetchClient.PUT('/api/v1/projects/{project}/members/{principal}', {
        params: { path: { project, principal } },
        body: { role },
      }),
    );
    refetchProjects(queryClient);
  };

  const remove = async (principal: string) => {
    await call(
      'remove the member',
      fetchClient.DELETE('/api/v1/projects/{project}/members/{principal}', {
        params: { path: { project, principal } },
      }),
    );
    refetchProjects(queryClient);
  };

  return (
    <Stack gap="sm">
      <AddMember project={project} />
      <QueryState
        pending={isPending}
        error={error}
        empty={members.length === 0}
        emptyText="No members"
      />
      {members.length > 0 && (
        <Table.ScrollContainer minWidth={420}>
          <Table>
            <Table.Thead>
              <Table.Tr>
                <Table.Th>Principal</Table.Th>
                <Table.Th>Role</Table.Th>
                <Table.Th />
              </Table.Tr>
            </Table.Thead>
            <Table.Tbody>
              {members.map((m) => (
                <Table.Tr key={m.principal}>
                  <Table.Td>
                    <Text size="sm" ff="monospace">
                      {m.principal}
                    </Text>
                  </Table.Td>
                  <Table.Td>
                    <Select
                      size="xs"
                      w={110}
                      aria-label={`Role of ${m.principal}`}
                      data={ROLES}
                      value={m.role}
                      allowDeselect={false}
                      onChange={(role) => {
                        if (role && role !== m.role) void setRole(m.principal, role as Role);
                      }}
                    />
                  </Table.Td>
                  <Table.Td>
                    <ConfirmButton
                      title="Remove this member?"
                      message={`${m.principal} loses access to the project.`}
                      confirmLabel="Remove"
                      onConfirm={() => remove(m.principal)}
                    >
                      Remove
                    </ConfirmButton>
                  </Table.Td>
                </Table.Tr>
              ))}
            </Table.Tbody>
          </Table>
        </Table.ScrollContainer>
      )}
    </Stack>
  );
}

// Project の設定：既定の egress プロファイルとメンバー (projects:admin)。
export function ProjectSettingsPage({ project }: { project: string }) {
  const { data: p, isPending, error } = useQuery(projectQuery(project));
  if (!p) {
    return <QueryState pending={isPending} error={error} empty emptyText="No such project" />;
  }
  return (
    <Stack>
      <div>
        <Title order={2}>{p.name}</Title>
        <Text size="xs" c="dimmed" ff="monospace">
          {p.id}
        </Text>
      </div>
      <Card withBorder>
        <Title order={4} mb="xs">
          Default egress profile
        </Title>
        <DefaultProfile key={p.default_profile ?? ''} project={p} />
      </Card>
      <Card withBorder>
        <Title order={4} mb="xs">
          Members
        </Title>
        <Members project={p.id} />
      </Card>
    </Stack>
  );
}
