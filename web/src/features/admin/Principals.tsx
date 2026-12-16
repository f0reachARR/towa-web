import {
  Alert,
  Badge,
  Button,
  Card,
  Checkbox,
  Group,
  SegmentedControl,
  Stack,
  Text,
  TextInput,
  Title,
} from '@mantine/core';
import { useForm } from '@mantine/form';
import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';

import { type Schemas, errorMessage, fetchClient } from '@/shared/api/client';
import { SecretOnce } from '@/shared/ui/SecretOnce';

import { principalQuery } from './api';
import { canMakeOperator, validPrincipalName } from './body';

type Kind = 'human' | 'service' | 'agent';

function PrincipalCard({ p }: { p: Schemas['PrincipalSummary'] & { disabled?: boolean } }) {
  return (
    <Card withBorder padding="sm">
      <Group gap="xs">
        <Text fw={500}>{p.name}</Text>
        <Badge variant="light">{p.kind}</Badge>
        {p.operator && (
          <Badge variant="light" color="orange">
            operator
          </Badge>
        )}
        {p.disabled && (
          <Badge variant="light" color="gray">
            disabled
          </Badge>
        )}
      </Group>
      <Text size="xs" c="dimmed" ff="monospace">
        {p.id}
      </Text>
    </Card>
  );
}

// 主体を作り、その最初のトークンを一度だけ見せる。冪等ではないので作り直しの鍵はない。
function CreatePrincipal({ session }: { session: Schemas['WhoAmI'] }) {
  const [error, setError] = useState<string>();
  const [pending, setPending] = useState(false);
  const [created, setCreated] = useState<Schemas['PrincipalSummary']>();
  const [secret, setSecret] = useState<string>();
  const operatorAllowed = canMakeOperator(session);
  const form = useForm<{ name: string; kind: Kind; operator: boolean }>({
    initialValues: { name: '', kind: 'human', operator: false },
    validate: { name: validPrincipalName },
  });

  const submit = form.onSubmit(async (values) => {
    setPending(true);
    setError(undefined);
    const result = await fetchClient.POST('/api/v1/principals', {
      body: { name: values.name, kind: values.kind, operator: values.operator },
    });
    setPending(false);
    if (result.error || !result.data) {
      setError(errorMessage(result.error));
      return;
    }
    setCreated(result.data.principal);
    setSecret(result.data.token.token);
    form.reset();
  });

  return (
    <form onSubmit={submit}>
      <Stack>
        <Title order={4}>New principal</Title>
        {error && <Alert color="red">{error}</Alert>}
        <TextInput
          label="Name"
          description="Letters, digits, - . and @ (no _)"
          required
          {...form.getInputProps('name')}
        />
        <div>
          <Text size="sm" fw={500} mb={4}>
            Kind
          </Text>
          <SegmentedControl data={['human', 'service', 'agent']} {...form.getInputProps('kind')} />
        </div>
        <Checkbox
          label="Operator (acts on every project)"
          description={
            operatorAllowed
              ? undefined
              : 'Only from a token with no project limit and no expiry; this session’s has one'
          }
          disabled={!operatorAllowed}
          {...form.getInputProps('operator', { type: 'checkbox' })}
        />
        <Group justify="flex-end">
          <Button type="submit" loading={pending}>
            Create
          </Button>
        </Group>
        {created && <PrincipalCard p={created} />}
      </Stack>
      <SecretOnce
        title="Principal created"
        label={`First token of ${created?.name ?? ''}`}
        value={secret}
        onClose={() => setSecret(undefined)}
      />
    </form>
  );
}

function LookupPrincipal() {
  const [text, setText] = useState('');
  const [id, setId] = useState('');
  const query = useQuery({ ...principalQuery(id), enabled: id !== '' });
  return (
    <Stack>
      <Title order={4}>Look up</Title>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          setId(text.trim());
        }}
      >
        <Group align="flex-end" gap="xs" wrap="nowrap">
          <TextInput
            label="ID or name"
            placeholder="prn_… or bob"
            style={{ flex: 1 }}
            value={text}
            onChange={(e) => setText(e.currentTarget.value)}
          />
          <Button type="submit" variant="default" loading={query.isFetching}>
            Look up
          </Button>
        </Group>
      </form>
      {query.error && <Alert color="red">{errorMessage(query.error)}</Alert>}
      {query.data && <PrincipalCard p={query.data} />}
    </Stack>
  );
}

export function Principals({ session }: { session: Schemas['WhoAmI'] }) {
  return (
    <Stack gap="xl">
      <Text size="sm" c="dimmed">
        towa has no list of principals. Make one here, or look one up by ID or name.
      </Text>
      <CreatePrincipal session={session} />
      <LookupPrincipal />
    </Stack>
  );
}
