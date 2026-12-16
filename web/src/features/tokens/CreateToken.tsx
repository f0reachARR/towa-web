import {
  Alert,
  Button,
  Checkbox,
  Group,
  Modal,
  MultiSelect,
  NumberInput,
  SegmentedControl,
  SimpleGrid,
  Stack,
  Text,
  TextInput,
} from '@mantine/core';
import { useForm } from '@mantine/form';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';

import { type Schemas, errorMessage, fetchClient } from '@/shared/api/client';
import { absoluteTime } from '@/shared/lib/time';

import { projectsQuery, refetchTokens } from './api';
import { MAX_EXPIRES_SECS, type TokenValues, expiresSecs, toCreateTokenBody } from './body';

// セッションのトークンから絞ったトークンを作る。スコープはセッションが持つものだけ選べる。
// 秘密は onCreated で呼び出し元の state へ渡し、この画面には残さない。
export function CreateToken({
  session,
  opened,
  onClose,
  onCreated,
}: {
  session: Schemas['WhoAmI'];
  opened: boolean;
  onClose: () => void;
  onCreated: (secret: string) => void;
}) {
  const queryClient = useQueryClient();
  const projects = useQuery({ ...projectsQuery(), enabled: opened });
  const [error, setError] = useState<string>();
  const [pending, setPending] = useState(false);
  const form = useForm<TokenValues>({
    initialValues: {
      scopes: [],
      projects: [],
      expires: 30,
      unit: 'days',
      holder: '',
      description: '',
    },
    validate: {
      scopes: (v) => (v.length > 0 ? null : 'Pick at least one scope'),
      expires: (v, values) => {
        if (v === '') return null;
        const secs = expiresSecs({ expires: v, unit: values.unit });
        return secs !== undefined && secs >= 1 && secs <= MAX_EXPIRES_SECS
          ? null
          : 'Between 1 second and 10 years';
      },
    },
  });

  // セッションが Project に絞られていれば、その中からだけ選べる。
  const allowed = session.projects;
  const projectOptions = (projects.data?.projects ?? [])
    .filter((p) => allowed === null || allowed.includes(p.id))
    .map((p) => ({ value: p.id, label: p.name }));

  const submit = form.onSubmit(async (values) => {
    setPending(true);
    setError(undefined);
    const result = await fetchClient.POST('/api/v1/tokens', { body: toCreateTokenBody(values) });
    setPending(false);
    if (result.error || !result.data) {
      setError(errorMessage(result.error));
      return;
    }
    refetchTokens(queryClient);
    form.reset();
    onCreated(result.data.token);
    onClose();
  });

  return (
    <Modal opened={opened} onClose={onClose} title="New token" size="lg">
      <form onSubmit={submit}>
        <Stack>
          {error && <Alert color="red">{error}</Alert>}
          <Checkbox.Group
            label="Scopes"
            description="Only the scopes this session's token has"
            {...form.getInputProps('scopes')}
          >
            <SimpleGrid cols={{ base: 1, xs: 2 }} mt="xs" spacing="xs">
              {session.scopes.map((s) => (
                <Checkbox key={s} value={s} label={s} />
              ))}
            </SimpleGrid>
          </Checkbox.Group>
          <MultiSelect
            label="Projects"
            description={
              allowed === null
                ? 'Empty: every project the token’s authority can use'
                : 'Empty: the same projects as this session'
            }
            data={projectOptions}
            searchable
            clearable
            nothingFoundMessage={projects.isPending ? 'Loading…' : 'No projects'}
            {...form.getInputProps('projects')}
          />
          <div>
            <Group align="flex-end" gap="xs" wrap="nowrap">
              <NumberInput
                label="Expires in"
                placeholder="never"
                min={1}
                style={{ flex: 1 }}
                {...form.getInputProps('expires')}
              />
              <SegmentedControl data={['hours', 'days']} {...form.getInputProps('unit')} />
            </Group>
            <Text size="xs" c="dimmed" mt={4}>
              Empty: no expiry of its own.
              {session.expires_ms !== null &&
                ` It ends no later than this session's token (${absoluteTime(session.expires_ms)}).`}
            </Text>
          </div>
          <TextInput
            label="Holder"
            description="Principal ID that presents the token (delegation). Empty: you."
            placeholder="prn_…"
            {...form.getInputProps('holder')}
          />
          <TextInput label="Description" {...form.getInputProps('description')} />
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
