import { Alert, Code, Stack, Tabs, Text, Title } from '@mantine/core';
import { useQuery } from '@tanstack/react-query';

import { QueryState } from '@/shared/ui/QueryState';

import { sessionQuery } from './api';
import { operatorState } from './body';
import { OauthApps } from './OauthApps';
import { Principals } from './Principals';
import { Registries } from './Registries';
import { SourceClients } from './SourceClients';

// 運用者の画面。運用者でないセッションでは、towa の 403 を並べる代わりに理由を見せる。
export function AdminPage() {
  const session = useQuery(sessionQuery());
  if (!session.data) {
    return (
      <QueryState pending={session.isPending} error={session.error} empty={false} emptyText="" />
    );
  }
  const state = operatorState(session.data);
  return (
    <Stack>
      <Title order={2}>Admin</Title>
      {state === 'not-operator' && (
        <Alert color="gray" title="For operators">
          <Text size="sm">
            These screens (principals, OAuth apps, source clients, registries) change towa as a
            whole, so only operators can use them. This session's principal is not an operator.
          </Text>
        </Alert>
      )}
      {state === 'no-scope' && (
        <Alert color="gray" title="The token lacks the operator scope">
          <Text size="sm">
            This session's principal is an operator, but the token it signed in with does not have
            the <Code>operator</Code> scope, so towa refuses these changes. Sign in with a token
            that has it.
          </Text>
        </Alert>
      )}
      {state === 'operator' && (
        <Tabs defaultValue="principals" keepMounted={false}>
          <Tabs.List>
            <Tabs.Tab value="principals">Principals</Tabs.Tab>
            <Tabs.Tab value="oauth">OAuth apps</Tabs.Tab>
            <Tabs.Tab value="sources">Source clients</Tabs.Tab>
            <Tabs.Tab value="registries">Registries</Tabs.Tab>
          </Tabs.List>
          <Tabs.Panel value="principals" pt="md">
            <Principals session={session.data} />
          </Tabs.Panel>
          <Tabs.Panel value="oauth" pt="md">
            <OauthApps />
          </Tabs.Panel>
          <Tabs.Panel value="sources" pt="md">
            <SourceClients />
          </Tabs.Panel>
          <Tabs.Panel value="registries" pt="md">
            <Registries />
          </Tabs.Panel>
        </Tabs>
      )}
    </Stack>
  );
}
