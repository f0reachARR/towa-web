import { Alert, Button, Group, Modal, Stack, Text } from '@mantine/core';
import {
  IconCamera,
  IconPlayerPause,
  IconPlayerPlay,
  IconPlayerStop,
  IconTerminal2,
  IconTrash,
} from '@tabler/icons-react';
import { useQueryClient } from '@tanstack/react-query';
import { useNavigate } from '@tanstack/react-router';
import { useState } from 'react';

import { type Schemas, errorMessage, fetchClient } from '@/shared/api/client';
import { ButtonLink } from '@/shared/ui/links';

import { type Machine, refetchMachines } from './api';
import { canCommit } from './bodies';
import { CommitMachine } from './CommitMachine';

type Desired = Schemas['DesiredState'];

// 望む状態を変えるボタン、端末、削除。変えるときは読んだ generation を If-Match で送り、
// あいだにほかの人が変えていれば towa-api が断る (412)。
export function MachineActions({ machine }: { machine: Machine }) {
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const [error, setError] = useState<string>();
  const [pending, setPending] = useState<Desired>();
  const [confirming, setConfirming] = useState(false);
  const [committing, setCommitting] = useState(false);
  const ifMatch = String(machine.generation);

  const setDesired = async (desired: Desired) => {
    setPending(desired);
    setError(undefined);
    const result =
      desired === 'deleted'
        ? await fetchClient.DELETE('/api/v1/machines/{id}', {
            params: { path: { id: machine.id }, header: { 'If-Match': ifMatch } },
          })
        : await fetchClient.PATCH('/api/v1/machines/{id}', {
            params: { path: { id: machine.id }, header: { 'If-Match': ifMatch } },
            body: { desired_state: desired },
          });
    setPending(undefined);
    refetchMachines(queryClient);
    if (result.error) {
      setError(errorMessage(result.error));
      return;
    }
    if (desired === 'deleted') {
      setConfirming(false);
      void navigate({ to: '/projects/$project/machines', params: { project: machine.project } });
    }
  };

  const d = machine.desired_state;
  const gone = d === 'deleted';
  return (
    <Stack gap="xs">
      {error && (
        <Alert color="red" withCloseButton onClose={() => setError(undefined)}>
          {error}
        </Alert>
      )}
      <Group gap="xs">
        <ButtonLink
          to="/machines/$id/terminal"
          params={{ id: machine.id }}
          leftSection={<IconTerminal2 size={16} />}
          disabled={gone || machine.observed.phase !== 'running'}
        >
          Terminal
        </ButtonLink>
        <Button
          variant="default"
          leftSection={<IconPlayerPlay size={16} />}
          disabled={gone || d === 'running'}
          loading={pending === 'running'}
          onClick={() => void setDesired('running')}
        >
          {d === 'suspended' ? 'Resume' : 'Start'}
        </Button>
        <Button
          variant="default"
          leftSection={<IconPlayerPause size={16} />}
          disabled={gone || d !== 'running'}
          loading={pending === 'suspended'}
          onClick={() => void setDesired('suspended')}
        >
          Suspend
        </Button>
        <Button
          variant="default"
          leftSection={<IconPlayerStop size={16} />}
          disabled={gone || d === 'stopped'}
          loading={pending === 'stopped'}
          onClick={() => void setDesired('stopped')}
        >
          Stop
        </Button>
        <Button
          variant="default"
          leftSection={<IconCamera size={16} />}
          disabled={!canCommit(machine)}
          title={canCommit(machine) ? undefined : 'Stop the machine first'}
          onClick={() => setCommitting(true)}
        >
          Commit
        </Button>
        <Button
          color="red"
          variant="light"
          leftSection={<IconTrash size={16} />}
          disabled={gone}
          onClick={() => setConfirming(true)}
        >
          Delete
        </Button>
      </Group>
      <Modal opened={confirming} onClose={() => setConfirming(false)} title="Delete this machine?">
        <Stack>
          <Text size="sm">
            {machine.name ?? machine.id} and its disk go away. Machines it made are asked to go too.
          </Text>
          <Group justify="flex-end">
            <Button variant="default" onClick={() => setConfirming(false)}>
              Cancel
            </Button>
            <Button
              color="red"
              loading={pending === 'deleted'}
              onClick={() => void setDesired('deleted')}
            >
              Delete
            </Button>
          </Group>
        </Stack>
      </Modal>
      <CommitMachine machine={machine} opened={committing} onClose={() => setCommitting(false)} />
    </Stack>
  );
}
