import {
  ActionIcon,
  Button,
  Card,
  Group,
  Modal,
  NumberInput,
  Select,
  Stack,
  TagsInput,
  Text,
  TextInput,
} from '@mantine/core';
import { useForm } from '@mantine/form';
import { IconPlus, IconX } from '@tabler/icons-react';
import { useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';

import { fetchClient } from '@/shared/api/client';
import { newKey } from '@/shared/api/call';

import { refetchAfterWrite } from './api';
import { type GrantValues, parsePorts, toGrantBody } from './bodies';
import { ErrorAlert } from './ErrorAlert';

// machine に grant (allow だけの規則) を足す。project の admin (egress:grant) の操作。
export function CreateGrant({ machine, onClose }: { machine: string; onClose: () => void }) {
  const queryClient = useQueryClient();
  const [error, setError] = useState<unknown>();
  const [pending, setPending] = useState(false);
  const form = useForm<GrantValues>({
    initialValues: { rules: [{ hosts: [], ports: '' }], expiresIn: 1, unit: 'hours' },
    validate: {
      rules: {
        hosts: (v) => (v.length > 0 ? null : 'At least one host'),
        ports: (v) => {
          const p = parsePorts(v);
          return typeof p === 'string' ? p : null;
        },
      },
      expiresIn: (v) => (v === '' || v > 0 ? null : 'Must be in the future'),
    },
  });

  const submit = form.onSubmit(async (values) => {
    setPending(true);
    setError(undefined);
    const result = await fetchClient.POST('/api/v1/machines/{id}/egress/grants', {
      params: { path: { id: machine }, header: newKey() },
      body: toGrantBody(values),
    });
    setPending(false);
    if (result.error || !result.response.ok) {
      setError(result.error ?? new Error(`HTTP ${result.response.status}`));
      return;
    }
    refetchAfterWrite(queryClient);
    onClose();
  });

  return (
    <Modal opened onClose={onClose} title="Grant access" size="lg">
      <form onSubmit={submit}>
        <Stack>
          {error !== undefined && <ErrorAlert error={error} />}
          <Text size="xs" c="dimmed">
            Allow rules only (no inject, no deny). The node removes the grant when it expires.
          </Text>
          {form.values.rules.map((_, i) => (
            <Card key={i} withBorder p="sm">
              <Group align="flex-start" wrap="nowrap" gap="xs">
                <Stack gap="xs" style={{ flex: 1 }}>
                  <TagsInput
                    label="Hosts"
                    placeholder="registry.yarnpkg.com, *.example.com"
                    {...form.getInputProps(`rules.${i}.hosts`)}
                  />
                  <TextInput
                    label="Ports"
                    placeholder="443"
                    description="Empty: kanata's default (80 and 443)"
                    {...form.getInputProps(`rules.${i}.ports`)}
                  />
                </Stack>
                <ActionIcon
                  type="button"
                  variant="subtle"
                  color="gray"
                  aria-label="Remove rule"
                  disabled={form.values.rules.length === 1}
                  onClick={() => form.removeListItem('rules', i)}
                >
                  <IconX size={16} />
                </ActionIcon>
              </Group>
            </Card>
          ))}
          <Group>
            <Button
              type="button"
              variant="subtle"
              size="compact-sm"
              leftSection={<IconPlus size={14} />}
              onClick={() => form.insertListItem('rules', { hosts: [], ports: '' })}
            >
              Add rule
            </Button>
          </Group>
          <Group align="flex-end" grow>
            <NumberInput
              label="Expires in"
              description="Empty: until the machine is deleted"
              min={0}
              decimalScale={2}
              {...form.getInputProps('expiresIn')}
            />
            <Select
              aria-label="Unit"
              data={['minutes', 'hours', 'days']}
              allowDeselect={false}
              {...form.getInputProps('unit')}
            />
          </Group>
          <Group justify="flex-end">
            <Button type="button" variant="default" onClick={onClose}>
              Cancel
            </Button>
            <Button type="submit" loading={pending}>
              Grant
            </Button>
          </Group>
        </Stack>
      </form>
    </Modal>
  );
}
