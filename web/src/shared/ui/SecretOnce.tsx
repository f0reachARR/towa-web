import { Alert, Code, CopyButton, Button, Group, Modal, Stack, Text } from '@mantine/core';

// towa が一度だけ返す秘密 (トークン、Webhook の secret)。閉じたら二度と見られない。
// 値は呼び出した側の state にだけ置き、閉じたら捨てさせる (TanStack Query の cache に入れない)。
export function SecretOnce({
  title,
  label,
  value,
  onClose,
}: {
  title: string;
  label: string;
  value: string | undefined;
  onClose: () => void;
}) {
  return (
    <Modal opened={value !== undefined} onClose={onClose} title={title} closeOnClickOutside={false}>
      <Stack>
        <Alert color="yellow">This is shown only once. Copy it now.</Alert>
        <Text size="sm" fw={500}>
          {label}
        </Text>
        <Code block style={{ wordBreak: 'break-all', whiteSpace: 'pre-wrap' }}>
          {value}
        </Code>
        <Group justify="flex-end">
          <CopyButton value={value ?? ''}>
            {({ copied, copy }) => (
              <Button variant="default" onClick={copy}>
                {copied ? 'Copied' : 'Copy'}
              </Button>
            )}
          </CopyButton>
          <Button onClick={onClose}>Done</Button>
        </Group>
      </Stack>
    </Modal>
  );
}
