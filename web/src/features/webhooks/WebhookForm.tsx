import { Alert, Button, Group, Modal, Stack, Switch, TagsInput, TextInput } from '@mantine/core';
import { useForm } from '@mantine/form';
import { useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';

import { errorMessage, fetchClient } from '@/shared/api/client';
import { newKey } from '@/shared/api/call';
import { eventKindValues } from '@/shared/api/schema';

import { refetchWebhooks } from './api';
import {
  type Webhook,
  type WebhookValues,
  kindSuggestions,
  toCreateWebhookBody,
  toUpdateWebhookBody,
  validUrl,
} from './body';

const suggestions = kindSuggestions(eventKindValues);

// Webhook を作る (webhook がないとき) か変える。作ったときの署名の秘密は onCreated で
// 呼び出し元の state へ渡す。
export function WebhookForm({
  project,
  webhook,
  opened,
  onClose,
  onCreated,
}: {
  project: string;
  webhook?: Webhook;
  opened: boolean;
  onClose: () => void;
  onCreated?: (secret: string | undefined) => void;
}) {
  const queryClient = useQueryClient();
  const [error, setError] = useState<string>();
  const [pending, setPending] = useState(false);
  const form = useForm<WebhookValues>({
    initialValues: {
      url: webhook?.url ?? '',
      kinds: webhook?.kinds ?? [],
      description: webhook?.description ?? '',
      enabled: webhook?.enabled ?? true,
    },
    validate: {
      url: validUrl,
      kinds: (v) => (v.length <= 50 ? null : 'At most 50'),
      description: (v) => (v.length <= 500 ? null : 'At most 500 characters'),
    },
  });

  const submit = form.onSubmit(async (values) => {
    setError(undefined);
    if (webhook) {
      const body = toUpdateWebhookBody(webhook, values);
      if (Object.keys(body).length === 0) {
        onClose();
        return;
      }
      setPending(true);
      const result = await fetchClient.PATCH('/api/v1/webhooks/{id}', {
        params: { path: { id: webhook.id } },
        body,
      });
      setPending(false);
      if (result.error) {
        setError(errorMessage(result.error));
        return;
      }
      refetchWebhooks(queryClient);
      onClose();
      return;
    }
    setPending(true);
    const result = await fetchClient.POST('/api/v1/projects/{project}/webhooks', {
      params: { path: { project }, header: newKey() },
      body: toCreateWebhookBody(values),
    });
    setPending(false);
    if (result.error || !result.data) {
      setError(errorMessage(result.error));
      return;
    }
    refetchWebhooks(queryClient);
    form.reset();
    onCreated?.(result.data.secret);
    onClose();
  });

  return (
    <Modal
      opened={opened}
      onClose={onClose}
      title={webhook ? 'Change webhook' : 'New webhook'}
      size="lg"
    >
      <form onSubmit={submit}>
        <Stack>
          {error && <Alert color="red">{error}</Alert>}
          <TextInput
            label="URL"
            description="http or https, without a user or password"
            placeholder="https://example.com/towa"
            required
            {...form.getInputProps('url')}
          />
          <TagsInput
            label="Kinds"
            description="Event kinds to send, or prefixes ending in * (machine.*). Empty: every kind."
            data={suggestions}
            limit={30}
            maxDropdownHeight={240}
            clearable
            {...form.getInputProps('kinds')}
          />
          <TextInput label="Description" {...form.getInputProps('description')} />
          {webhook && (
            <Switch
              label="Enabled"
              description="Changing the URL or this clears the failures and tries again now"
              {...form.getInputProps('enabled', { type: 'checkbox' })}
            />
          )}
          <Group justify="flex-end">
            <Button type="button" variant="default" onClick={onClose}>
              Cancel
            </Button>
            <Button type="submit" loading={pending}>
              {webhook ? 'Save' : 'Create'}
            </Button>
          </Group>
        </Stack>
      </form>
    </Modal>
  );
}
