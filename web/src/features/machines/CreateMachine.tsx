import {
  Alert,
  Button,
  Checkbox,
  Group,
  Modal,
  NumberInput,
  SegmentedControl,
  Select,
  Stack,
  TagsInput,
  Text,
  TextInput,
} from '@mantine/core';
import { useForm } from '@mantine/form';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useNavigate } from '@tanstack/react-router';
import { useState } from 'react';

import { type Schemas, errorMessage, fetchClient } from '@/shared/api/client';
import { GiB, MiB, formatBytes } from '@/shared/lib/bytes';

import { refetchMachines, templatesQuery } from './api';

interface Values {
  template: string;
  name: string;
  desired_state: 'running' | 'stopped';
  shared_with: string[];
  override: boolean;
  vcpus: number;
  memory_gib: number;
  disk_gib: number;
  idle_suspend_mins: number | '';
}

// 名前は空でもよい (towa は ID だけのマシンを作る)。あれば towa の名前の規則に合わせる。
const NAME = /^[a-z0-9][a-z0-9-]{0,62}$/;

export function toCreateBody(v: Values): Schemas['MachineCreate'] {
  const body: Schemas['MachineCreate'] = { template: v.template, desired_state: v.desired_state };
  if (v.name) body.name = v.name;
  if (v.shared_with.length > 0) body.shared_with = v.shared_with;
  if (v.override) {
    body.resources = {
      vcpus: v.vcpus,
      // towa は MiB の倍数しか受けない。
      memory_bytes: Math.round((v.memory_gib * GiB) / MiB) * MiB,
      disk_bytes: Math.round((v.disk_gib * GiB) / MiB) * MiB,
    };
  }
  if (v.idle_suspend_mins !== '') body.idle_suspend_secs = v.idle_suspend_mins * 60;
  return body;
}

export function CreateMachine({
  project,
  opened,
  onClose,
}: {
  project: string;
  opened: boolean;
  onClose: () => void;
}) {
  const templates = useQuery({ ...templatesQuery(project), enabled: opened });
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const [error, setError] = useState<string>();
  const [pending, setPending] = useState(false);
  const form = useForm<Values>({
    initialValues: {
      template: '',
      name: '',
      desired_state: 'running',
      shared_with: [],
      override: false,
      vcpus: 2,
      memory_gib: 2,
      disk_gib: 10,
      idle_suspend_mins: '',
    },
    validate: {
      template: (v) => (v ? null : 'Pick a template'),
      name: (v) => (!v || NAME.test(v) ? null : '1 to 63 of a-z, 0-9 and -, not starting with -'),
    },
  });
  const list = templates.data?.templates ?? [];
  const chosen = list.find((t) => t.id === form.values.template);

  const submit = form.onSubmit(async (values) => {
    setPending(true);
    setError(undefined);
    const result = await fetchClient.POST('/api/v1/projects/{project}/machines', {
      params: { path: { project }, header: { 'Idempotency-Key': crypto.randomUUID() } },
      body: toCreateBody(values),
    });
    setPending(false);
    if (result.error || !result.data) {
      setError(errorMessage(result.error));
      return;
    }
    refetchMachines(queryClient);
    form.reset();
    onClose();
    void navigate({ to: '/machines/$id', params: { id: result.data.id } });
  });

  return (
    <Modal opened={opened} onClose={onClose} title="New machine" size="lg">
      <form onSubmit={submit}>
        <Stack>
          {error && <Alert color="red">{error}</Alert>}
          <Select
            label="Template"
            description="The image, class, network and size come from the template"
            data={list.map((t) => ({ value: t.id, label: `${t.name} (${t.runtime_class})` }))}
            searchable
            nothingFoundMessage={templates.isPending ? 'Loading…' : 'No templates in this project'}
            {...form.getInputProps('template')}
          />
          {chosen && (
            <Text size="xs" c="dimmed">
              {chosen.resources.vcpus} vCPU · {formatBytes(chosen.resources.memory_bytes)} memory ·{' '}
              {formatBytes(chosen.resources.disk_bytes)} disk · network {chosen.network}
            </Text>
          )}
          <TextInput label="Name" placeholder="optional" {...form.getInputProps('name')} />
          <div>
            <Text size="sm" fw={500} mb={4}>
              Start as
            </Text>
            <SegmentedControl
              data={['running', 'stopped']}
              {...form.getInputProps('desired_state')}
            />
          </div>
          <TagsInput
            label="Shared with"
            description="Members (ID or name) who may use it too, or project for every member. Empty: only you."
            {...form.getInputProps('shared_with')}
          />
          <NumberInput
            label="Suspend when idle (minutes)"
            description="Empty: never. The class must support suspend."
            min={1}
            max={43200}
            {...form.getInputProps('idle_suspend_mins')}
          />
          <Checkbox
            label="Override the template's size"
            {...form.getInputProps('override', { type: 'checkbox' })}
          />
          {form.values.override && (
            <Group grow>
              <NumberInput label="vCPUs" min={1} {...form.getInputProps('vcpus')} />
              <NumberInput
                label="Memory (GiB)"
                min={0.25}
                step={0.25}
                decimalScale={2}
                {...form.getInputProps('memory_gib')}
              />
              <NumberInput label="Disk (GiB)" min={1} {...form.getInputProps('disk_gib')} />
            </Group>
          )}
          <Group justify="flex-end">
            <Button variant="default" onClick={onClose}>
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
