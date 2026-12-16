import {
  ActionIcon,
  Alert,
  Autocomplete,
  Button,
  Group,
  Modal,
  PasswordInput,
  SegmentedControl,
  Select,
  Stack,
  Text,
  TextInput,
} from '@mantine/core';
import { useForm } from '@mantine/form';
import { IconPlus, IconX } from '@tabler/icons-react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';

import { errorMessage, fetchClient } from '@/shared/api/client';
import { newKey } from '@/shared/api/call';

import { projectsQuery, refetchEgress, resourcesQuery } from './api';
import { type CredentialValues, allSlots, slotFields, toCredentialBody } from './bodies';

const SLOT = /^[^.\s]+\.[^.\s]+$/;

const initialValues: CredentialValues = {
  mode: 'held',
  slot: '',
  description: '',
  owner: '',
  project: '',
  source: '',
  ref: '',
  shape: 'value',
  value: '',
  fields: [{ name: '', value: '' }],
};

// Credential を登録する。値は秘密なので、このフォームの state にだけ置き、送ったら (断られても) 消す。
export function CreateCredential({ opened, onClose }: { opened: boolean; onClose: () => void }) {
  const queryClient = useQueryClient();
  // ruleset と secret source の一覧は運用者だけが読める。読めなければ候補を出さないだけにする。
  const rulesets = useQuery({ ...resourcesQuery('rulesets'), enabled: opened, retry: false });
  const sources = useQuery({ ...resourcesQuery('secret-sources'), enabled: opened, retry: false });
  const projects = useQuery({ ...projectsQuery(), enabled: opened });
  const [error, setError] = useState<string>();
  const [pending, setPending] = useState(false);
  const form = useForm<CredentialValues>({
    initialValues,
    validate: {
      slot: (v) => (SLOT.test(v.trim()) ? null : 'Write <ruleset>.<slot>'),
      owner: (v, values) => (values.mode === 'ref' && !v.trim() ? 'Required for a ref' : null),
      source: (v, values) => (values.mode === 'ref' && !v ? 'Pick a secret source' : null),
      ref: (v, values) => (values.mode === 'ref' && !v ? 'Required' : null),
      value: (v, values) =>
        values.mode === 'held' && values.shape === 'value' && !v ? 'Required' : null,
      fields: {
        name: (v, values) =>
          values.mode === 'held' && values.shape === 'fields' && !v.trim() ? 'Required' : null,
        value: (v, values) =>
          values.mode === 'held' && values.shape === 'fields' && !v ? 'Required' : null,
      },
    },
  });
  const known = (rulesets.data?.items ?? []).map((r) => ({ name: r.name, body: r.body }));
  const v = form.values;

  const clearSecrets = () => {
    form.setFieldValue('value', '');
    form.setFieldValue(
      'fields',
      form.getValues().fields.map((f) => ({ ...f, value: '' })),
    );
  };

  const close = () => {
    form.reset();
    setError(undefined);
    onClose();
  };

  // slot の定義が読めれば、値の形 (value か fields とその名前) をそれに合わせる。
  const onSlotChange = (slot: string) => {
    form.setFieldValue('slot', slot);
    const fields = slotFields(known, slot.trim());
    if (fields) {
      form.setFieldValue('shape', 'fields');
      form.setFieldValue(
        'fields',
        fields.map((name) => ({ name, value: '' })),
      );
    } else if (allSlots(known).includes(slot.trim())) {
      form.setFieldValue('shape', 'value');
    }
  };

  const submit = form.onSubmit(async (values) => {
    setPending(true);
    setError(undefined);
    const result = await fetchClient.POST('/api/v1/credentials', {
      params: { header: newKey() },
      body: toCredentialBody(values),
    });
    setPending(false);
    clearSecrets();
    if (result.error || !result.response.ok) {
      setError(errorMessage(result.error));
      return;
    }
    refetchEgress(queryClient);
    close();
  });

  return (
    <Modal opened={opened} onClose={close} title="New credential" size="lg">
      <form onSubmit={submit} autoComplete="off">
        <Stack>
          {error && <Alert color="red">{error}</Alert>}
          <SegmentedControl
            data={[
              { value: 'held', label: 'Value held by towa' },
              { value: 'ref', label: 'Reference (operator)' },
            ]}
            {...form.getInputProps('mode')}
          />
          <Text size="xs" c="dimmed">
            {v.mode === 'held'
              ? 'towa-broker keeps the value. Needs credentials:write; sharing with a project needs its admin.'
              : 'Points at a value kanata reads from a secret source. Operators only.'}
          </Text>
          <Autocomplete
            label="Slot"
            description="<ruleset>.<slot>"
            data={allSlots(known)}
            {...form.getInputProps('slot')}
            onChange={onSlotChange}
          />
          <TextInput label="Description" {...form.getInputProps('description')} />
          <TextInput
            label="Owner"
            description={
              v.mode === 'ref'
                ? 'Principal (ID or name)'
                : 'Principal ID. Empty: you. Naming someone else needs an operator.'
            }
            {...form.getInputProps('owner')}
          />
          <Select
            label="Shared with project"
            description="Empty: a personal credential"
            data={(projects.data?.projects ?? []).map((p) => ({ value: p.id, label: p.name }))}
            clearable
            searchable
            {...form.getInputProps('project')}
            onChange={(value) => form.setFieldValue('project', value ?? '')}
          />
          {v.mode === 'ref' ? (
            <>
              <Select
                label="Secret source"
                data={(sources.data?.items ?? []).map((s) => s.name)}
                searchable
                {...form.getInputProps('source')}
                onChange={(value) => form.setFieldValue('source', value ?? '')}
              />
              <TextInput
                label="Ref"
                description="Where the source finds the value (variable name, path, parameter, ...)"
                {...form.getInputProps('ref')}
              />
            </>
          ) : (
            <>
              <SegmentedControl
                data={[
                  { value: 'value', label: 'One value' },
                  { value: 'fields', label: 'Fields' },
                ]}
                {...form.getInputProps('shape')}
              />
              {v.shape === 'value' ? (
                <PasswordInput
                  label="Value"
                  autoComplete="new-password"
                  {...form.getInputProps('value')}
                />
              ) : (
                <Stack gap="xs">
                  <Text size="xs" c="dimmed">
                    Exactly the slot's fields.
                  </Text>
                  {v.fields.map((_, i) => (
                    <Group key={i} gap="xs" align="flex-start" wrap="nowrap">
                      <TextInput
                        placeholder="field"
                        aria-label="Field name"
                        style={{ flex: 1 }}
                        {...form.getInputProps(`fields.${i}.name`)}
                      />
                      <PasswordInput
                        placeholder="value"
                        aria-label="Field value"
                        autoComplete="new-password"
                        style={{ flex: 2 }}
                        {...form.getInputProps(`fields.${i}.value`)}
                      />
                      <ActionIcon
                        variant="subtle"
                        color="gray"
                        type="button"
                        mt={6}
                        aria-label="Remove field"
                        disabled={v.fields.length === 1}
                        onClick={() => form.removeListItem('fields', i)}
                      >
                        <IconX size={16} />
                      </ActionIcon>
                    </Group>
                  ))}
                  <Group>
                    <Button
                      type="button"
                      variant="subtle"
                      size="compact-sm"
                      leftSection={<IconPlus size={14} />}
                      onClick={() => form.insertListItem('fields', { name: '', value: '' })}
                    >
                      Add field
                    </Button>
                  </Group>
                </Stack>
              )}
            </>
          )}
          <Group justify="flex-end">
            <Button type="button" variant="default" onClick={close}>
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
