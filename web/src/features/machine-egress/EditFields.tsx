import {
  ActionIcon,
  Autocomplete,
  Button,
  Group,
  Modal,
  Select,
  Stack,
  TagsInput,
  Text,
} from '@mantine/core';
import { useForm } from '@mantine/form';
import { IconPlus, IconX } from '@tabler/icons-react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';

import { type Schemas, fetchClient } from '@/shared/api/client';

import { credentialsQuery, refetchAfterWrite, resourceNamesQuery } from './api';
import { type FieldsValues, fromFields, toFieldsBody } from './bodies';
import { ErrorAlert } from './ErrorAlert';

// マシンの egress 欄を置き換える。machine を操作できる者 (shared_with) が書ける。
export function EditFields({
  machine,
  fields,
  onClose,
}: {
  machine: Schemas['Machine'];
  fields: Schemas['MachineEgressFields'] | null;
  onClose: () => void;
}) {
  const queryClient = useQueryClient();
  const profiles = useQuery({ ...resourceNamesQuery('profiles'), retry: false });
  const rulesets = useQuery({ ...resourceNamesQuery('rulesets'), retry: false });
  const credentials = useQuery(credentialsQuery());
  const [error, setError] = useState<unknown>();
  const [pending, setPending] = useState<'save' | 'reset'>();
  const form = useForm<FieldsValues>({ initialValues: fromFields(fields) });

  const put = async (body: Schemas['MachineEgressFieldsInput'] | null, which: 'save' | 'reset') => {
    setPending(which);
    setError(undefined);
    const result = await fetchClient.PUT('/api/v1/machines/{id}/egress', {
      params: { path: { id: machine.id } },
      body,
    });
    setPending(undefined);
    if (result.error || !result.response.ok) {
      setError(result.error ?? new Error(`HTTP ${result.response.status}`));
      return;
    }
    refetchAfterWrite(queryClient);
    onClose();
  };

  const usable = (credentials.data?.credentials ?? []).filter((c) => !c.revoked);
  // 一覧に見えない Credential (machine 自身のトークンなど) も、今の割り当てなら選べるように残す。
  const credentialOptions = (slot: string, current: string) => {
    const options = usable
      .filter((c) => !slot || c.slot === slot)
      .map((c) => ({ value: c.id, label: `${c.description || c.id} (${c.slot})` }));
    return current && !options.some((o) => o.value === current)
      ? [{ value: current, label: current }, ...options]
      : options;
  };

  return (
    <Modal opened onClose={onClose} title="Egress fields" size="lg">
      <form onSubmit={form.onSubmit((v) => void put(toFieldsBody(v), 'save'))}>
        <Stack>
          {error !== undefined && <ErrorAlert error={error} />}
          <Autocomplete
            label="Profile"
            description="Empty: the project's default profile"
            data={(profiles.data?.items ?? []).map((p) => p.name)}
            {...form.getInputProps('profile')}
          />
          <TagsInput
            label="Extra rulesets"
            description="Added after the profile's, in this order"
            data={(rulesets.data?.items ?? []).map((r) => r.name)}
            {...form.getInputProps('rulesets')}
          />
          <Stack gap="xs">
            <Text size="sm" fw={500}>
              Credentials by slot
            </Text>
            {form.values.credentials.length === 0 && (
              <Text size="xs" c="dimmed">
                None
              </Text>
            )}
            {form.values.credentials.map((c, i) => (
              <Group key={i} gap="xs" align="flex-start" wrap="nowrap">
                <Autocomplete
                  placeholder="<ruleset>.<slot>"
                  aria-label="Slot"
                  style={{ flex: 1 }}
                  data={[...new Set(usable.map((u) => u.slot))]}
                  {...form.getInputProps(`credentials.${i}.slot`)}
                />
                <Select
                  placeholder="Credential"
                  aria-label="Credential"
                  style={{ flex: 1 }}
                  searchable
                  data={credentialOptions(c.slot, c.credential)}
                  {...form.getInputProps(`credentials.${i}.credential`)}
                  onChange={(value) =>
                    form.setFieldValue(`credentials.${i}.credential`, value ?? '')
                  }
                />
                <ActionIcon
                  type="button"
                  variant="subtle"
                  color="gray"
                  mt={6}
                  aria-label="Remove"
                  onClick={() => form.removeListItem('credentials', i)}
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
                onClick={() => form.insertListItem('credentials', { slot: '', credential: '' })}
              >
                Add credential
              </Button>
            </Group>
          </Stack>
          <Group justify="space-between">
            <Button
              type="button"
              variant="subtle"
              color="gray"
              loading={pending === 'reset'}
              onClick={() => void put(null, 'reset')}
            >
              Clear (default profile only)
            </Button>
            <Group gap="xs">
              <Button type="button" variant="default" onClick={onClose}>
                Cancel
              </Button>
              <Button type="submit" loading={pending === 'save'}>
                Save
              </Button>
            </Group>
          </Group>
        </Stack>
      </form>
    </Modal>
  );
}
