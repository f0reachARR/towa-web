import { Button, type ButtonProps, Group, Modal, Stack, Text } from '@mantine/core';
import { type ReactNode, useState } from 'react';

// 押すと確かめてから `onConfirm` を呼ぶボタン (削除、取り消しなど)。`onConfirm` が終わるまで
// 確かめる画面を開いたままにする。
export function ConfirmButton({
  children,
  title,
  message,
  confirmLabel = 'Delete',
  onConfirm,
  ...props
}: ButtonProps & {
  children: ReactNode;
  title: string;
  message: ReactNode;
  confirmLabel?: string;
  onConfirm: () => Promise<unknown>;
}) {
  const [opened, setOpened] = useState(false);
  const [pending, setPending] = useState(false);
  return (
    <>
      <Button
        color="red"
        variant="subtle"
        size="compact-sm"
        {...props}
        onClick={() => setOpened(true)}
      >
        {children}
      </Button>
      <Modal opened={opened} onClose={() => setOpened(false)} title={title}>
        <Stack>
          <Text size="sm" component="div">
            {message}
          </Text>
          <Group justify="flex-end">
            <Button variant="default" onClick={() => setOpened(false)}>
              Cancel
            </Button>
            <Button
              color="red"
              loading={pending}
              onClick={async () => {
                setPending(true);
                await onConfirm();
                setPending(false);
                setOpened(false);
              }}
            >
              {confirmLabel}
            </Button>
          </Group>
        </Stack>
      </Modal>
    </>
  );
}
