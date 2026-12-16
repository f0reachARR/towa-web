import { Alert, Button, Code, Group, Modal, Stack, Table, Text, TextInput } from '@mantine/core';
import { useForm } from '@mantine/form';
import { IconPlus } from '@tabler/icons-react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';

import { type Schemas, errorMessage, fetchClient } from '@/shared/api/client';
import { call } from '@/shared/api/call';
import { relativeTime } from '@/shared/lib/time';
import { ConfirmButton } from '@/shared/ui/ConfirmButton';
import { QueryState } from '@/shared/ui/QueryState';
import { Toolbar } from '@/shared/ui/Toolbar';

import { oauthAppsQuery, refetchOauthApps } from './api';
import {
  type OauthAppValues,
  oauthAppValues,
  toPutOauthAppBody,
  validName,
  validSlot,
} from './body';

type OauthApp = Schemas['OauthApp'];

const empty: OauthAppValues = {
  name: '',
  client_id: '',
  device_authorization_url: '',
  token_url: '',
  slot: '',
  field: '',
};

// PUT は丸ごと書くので、変えるときは今の値をすべて入れておく。
// `taken` はある App の名前。PUT は同じ名前のものを黙って置き換えるので、作るときは断る。
function OauthAppForm({
  app,
  taken,
  onClose,
}: {
  app?: OauthApp;
  taken: string[];
  onClose: () => void;
}) {
  const queryClient = useQueryClient();
  const [error, setError] = useState<string>();
  const [pending, setPending] = useState(false);
  const form = useForm<OauthAppValues>({
    initialValues: app ? oauthAppValues(app) : empty,
    validate: {
      name: (v) =>
        validName(v) ??
        (!app && taken.includes(v) ? 'An app has this name; change it instead' : null),
      client_id: (v) => (v.trim() ? null : 'Required'),
      slot: validSlot,
    },
  });

  const submit = form.onSubmit(async (values) => {
    setPending(true);
    setError(undefined);
    const result = await fetchClient.PUT('/api/v1/oauth-apps/{name}', {
      params: { path: { name: values.name } },
      body: toPutOauthAppBody(values),
    });
    setPending(false);
    if (result.error) {
      setError(errorMessage(result.error));
      return;
    }
    refetchOauthApps(queryClient);
    onClose();
  });

  return (
    <Modal opened onClose={onClose} title={app ? `Change ${app.name}` : 'New OAuth app'} size="lg">
      <form onSubmit={submit}>
        <Stack>
          {error && <Alert color="red">{error}</Alert>}
          <TextInput label="Name" required disabled={!!app} {...form.getInputProps('name')} />
          <TextInput label="Client ID" required {...form.getInputProps('client_id')} />
          <TextInput
            label="Device authorization URL"
            placeholder="https://github.com/login/device/code"
            description="Empty: GitHub's"
            {...form.getInputProps('device_authorization_url')}
          />
          <TextInput
            label="Token URL"
            placeholder="https://github.com/login/oauth/access_token"
            description="Empty: GitHub's"
            {...form.getInputProps('token_url')}
          />
          <TextInput
            label="Slot"
            description="The egress slot the token goes into (<ruleset>.<slot>)"
            required
            {...form.getInputProps('slot')}
          />
          <TextInput
            label="Field"
            description="Required if the slot has fields; otherwise leave empty"
            {...form.getInputProps('field')}
          />
          <Text size="xs" c="dimmed">
            Logins use the device flow, so there is no client secret.
          </Text>
          <Group justify="flex-end">
            <Button type="button" variant="default" onClick={onClose}>
              Cancel
            </Button>
            <Button type="submit" loading={pending}>
              Save
            </Button>
          </Group>
        </Stack>
      </form>
    </Modal>
  );
}

export function OauthApps() {
  const queryClient = useQueryClient();
  const query = useQuery(oauthAppsQuery());
  const [editing, setEditing] = useState<OauthApp | 'new'>();
  const apps = query.data?.oauth_apps ?? [];
  return (
    <Stack>
      <Toolbar reloading={query.isFetching} onReload={() => void query.refetch()}>
        <Button
          size="compact-sm"
          leftSection={<IconPlus size={14} />}
          onClick={() => setEditing('new')}
        >
          New OAuth app
        </Button>
      </Toolbar>
      <QueryState
        pending={query.isPending}
        error={query.error}
        empty={apps.length === 0}
        emptyText="No OAuth apps"
      />
      {apps.length > 0 && (
        <Table.ScrollContainer minWidth={640}>
          <Table>
            <Table.Thead>
              <Table.Tr>
                <Table.Th>App</Table.Th>
                <Table.Th>Slot</Table.Th>
                <Table.Th>URLs</Table.Th>
                <Table.Th />
              </Table.Tr>
            </Table.Thead>
            <Table.Tbody>
              {apps.map((a) => (
                <Table.Tr key={a.name}>
                  <Table.Td>
                    <Text size="sm" fw={500}>
                      {a.name}
                    </Text>
                    <Text size="xs" c="dimmed" ff="monospace">
                      {a.client_id}
                    </Text>
                    <Text size="xs" c="dimmed">
                      changed {relativeTime(a.updated_ms)}
                    </Text>
                  </Table.Td>
                  <Table.Td>
                    <Code>{a.field ? `${a.slot} · ${a.field}` : a.slot}</Code>
                  </Table.Td>
                  <Table.Td maw={280}>
                    <Text size="xs" style={{ wordBreak: 'break-all' }}>
                      {a.device_authorization_url}
                    </Text>
                    <Text size="xs" style={{ wordBreak: 'break-all' }}>
                      {a.token_url}
                    </Text>
                  </Table.Td>
                  <Table.Td>
                    <Group gap={4} wrap="nowrap">
                      <Button variant="subtle" size="compact-sm" onClick={() => setEditing(a)}>
                        Change
                      </Button>
                      <ConfirmButton
                        title={`Delete ${a.name}?`}
                        message="Logins can no longer use this app. towa refuses while a login uses it."
                        onConfirm={async () => {
                          await call(
                            'delete the OAuth app',
                            fetchClient.DELETE('/api/v1/oauth-apps/{name}', {
                              params: { path: { name: a.name } },
                            }),
                          );
                          refetchOauthApps(queryClient);
                        }}
                      >
                        Delete
                      </ConfirmButton>
                    </Group>
                  </Table.Td>
                </Table.Tr>
              ))}
            </Table.Tbody>
          </Table>
        </Table.ScrollContainer>
      )}
      {editing && (
        <OauthAppForm
          key={editing === 'new' ? 'new' : editing.name}
          app={editing === 'new' ? undefined : editing}
          taken={apps.map((a) => a.name)}
          onClose={() => setEditing(undefined)}
        />
      )}
    </Stack>
  );
}
