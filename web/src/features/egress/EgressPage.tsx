import { Stack, Tabs, Text, Title } from '@mantine/core';

import type { Kind } from './api';
import { Credentials } from './Credentials';
import { Resources } from './Resources';

const kinds: { kind: Kind; label: string }[] = [
  { kind: 'profiles', label: 'Profiles' },
  { kind: 'rulesets', label: 'Rulesets' },
  { kind: 'secret-sources', label: 'Secret sources' },
];

// egress の資源 (運用者だけ) と Credential。資源は kanata の設定の JSON をそのまま書く。
export function EgressPage() {
  return (
    <Stack>
      <Title order={2}>Egress</Title>
      {/* タブを替えても中身を残す: 始めたログインのコードは、始めた応答にしかない。 */}
      <Tabs defaultValue="profiles">
        <Tabs.List>
          {kinds.map((k) => (
            <Tabs.Tab key={k.kind} value={k.kind}>
              {k.label}
            </Tabs.Tab>
          ))}
          <Tabs.Tab value="credentials">Credentials</Tabs.Tab>
        </Tabs.List>
        {kinds.map((k) => (
          <Tabs.Panel key={k.kind} value={k.kind} pt="md">
            <Text size="xs" c="dimmed" mb="xs">
              Operators only. towa validates the whole configuration with kanata before writing.
            </Text>
            <Resources kind={k.kind} />
          </Tabs.Panel>
        ))}
        <Tabs.Panel value="credentials" pt="md">
          <Credentials />
        </Tabs.Panel>
      </Tabs>
    </Stack>
  );
}
