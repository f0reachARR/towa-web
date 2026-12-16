import { Alert, Code, List, Stack, Text } from '@mantine/core';
import type { ReactNode } from 'react';

import { type ErrorInfo, describeDestination } from './errors';

// towa の誤りを、kanata の問題とシークレットの届く宛先の増加まで読めるように見せる。
export function EgressError({ info, children }: { info: ErrorInfo; children?: ReactNode }) {
  const growth = info.kind === 'REACH_GROWTH';
  return (
    <Alert color={growth ? 'yellow' : 'red'}>
      <Stack gap="xs">
        <Text size="sm">{info.message}</Text>
        {info.field && (
          <Text size="xs">
            Field: <Code>{info.field}</Code>
          </Text>
        )}
        {info.node && (
          <Text size="xs">
            Refused for node <Code>{info.node}</Code>
          </Text>
        )}
        {info.issues.length > 0 && (
          <List size="sm" spacing={4}>
            {info.issues.map((issue, i) => (
              <List.Item key={i}>
                {issue.code && <Code>{issue.code}</Code>} {issue.message}
                {(issue.resource || issue.rule) && (
                  <Text size="xs" c="dimmed">
                    {[issue.resource, issue.rule, issue.related_rule].filter(Boolean).join(' · ')}
                  </Text>
                )}
                {issue.clients && issue.clients.length > 0 && (
                  <Text size="xs" c="dimmed">
                    Machines: {issue.clients.join(', ')}
                  </Text>
                )}
              </List.Item>
            ))}
          </List>
        )}
        {info.reachGrowth.length > 0 && (
          <List size="sm" spacing={4}>
            {info.reachGrowth.map((g, i) => (
              <List.Item key={i}>
                Secret <Code>{g.secret}</Code> of <Code>{g.client}</Code> would also reach:
                <List size="xs" withPadding>
                  {g.added.map((d, j) => (
                    <List.Item key={j}>
                      {describeDestination(d)}
                      {d.via && (
                        <Text span size="xs" c="dimmed">
                          {' '}
                          via {d.via}
                          {d.rule ? ` ${d.rule}` : ''}
                        </Text>
                      )}
                    </List.Item>
                  ))}
                </List>
              </List.Item>
            ))}
          </List>
        )}
        {children}
      </Stack>
    </Alert>
  );
}
