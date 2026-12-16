import {
  Alert,
  Button,
  Center,
  Code,
  Paper,
  PasswordInput,
  Stack,
  Text,
  Title,
} from '@mantine/core';
import { useState } from 'react';

import { errorMessage, fetchClient } from '@/shared/api/client';

// towa のトークンでログインする。トークンは towa-web のサーバーに渡り、ブラウザには
// セッションの cookie だけが残る。
export function LoginPage({ onSignedIn }: { onSignedIn: () => void }) {
  const [token, setToken] = useState('');
  const [error, setError] = useState<string>();
  const [pending, setPending] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setPending(true);
    setError(undefined);
    const result = await fetchClient.POST('/api/session', { body: { token } });
    setPending(false);
    if (result.error) {
      setError(errorMessage(result.error));
      return;
    }
    setToken('');
    onSignedIn();
  };

  return (
    <Center mih="100dvh" p="md">
      <Paper withBorder shadow="sm" p="xl" w="100%" maw={440}>
        <form onSubmit={submit}>
          <Stack>
            <Title order={2}>towa</Title>
            <Text size="sm" c="dimmed">
              Sign in with a towa token (<Code>towa_…</Code>). Make a narrowed one with{' '}
              <Code>towa token create</Code>; this page cannot make tokens.
            </Text>
            {error && (
              <Alert color="red" title="Could not sign in">
                {error}
              </Alert>
            )}
            <PasswordInput
              label="Token"
              value={token}
              onChange={(e) => setToken(e.currentTarget.value)}
              autoComplete="off"
              required
            />
            <Button type="submit" loading={pending} disabled={token.trim() === ''}>
              Sign in
            </Button>
          </Stack>
        </form>
      </Paper>
    </Center>
  );
}
