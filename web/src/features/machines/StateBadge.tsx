import { Badge, Group, Tooltip } from '@mantine/core';

import type { Machine } from './api';

const colors: Record<string, string> = {
  running: 'teal',
  stopped: 'gray',
  suspended: 'blue',
  pending: 'yellow',
  absent: 'yellow',
  deleted: 'red',
  unknown: 'orange',
};

// マシンの状態：ノードが報告した phase と、望む状態が違えば「→ 望む状態」を添える。
export function StateBadge({ machine }: { machine: Machine }) {
  const phase = machine.observed.phase;
  const desired = machine.desired_state;
  const converging = phase !== desired;
  const error = machine.observed.error ?? null;
  return (
    <Group gap={4} wrap="nowrap">
      <Badge color={colors[phase] ?? 'gray'} variant="light">
        {phase}
      </Badge>
      {converging && (
        <Tooltip label={`towa is moving the machine to ${desired}`}>
          <Badge color="gray" variant="outline">
            → {desired}
          </Badge>
        </Tooltip>
      )}
      {error && (
        <Tooltip label={error.message} multiline maw={360}>
          <Badge color="red" variant="filled">
            {error.kind}
          </Badge>
        </Tooltip>
      )}
    </Group>
  );
}
