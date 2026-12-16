import { Alert, Code, List, Text } from '@mantine/core';

import { errorLines } from './bodies';

// towa の誤り。kanata が断ったときは、その問題を一つずつ並べる。
export function ErrorAlert({ error }: { error: unknown }) {
  const { message, field, issues } = errorLines(error);
  return (
    <Alert color="red">
      <Text size="sm">{message}</Text>
      {field && (
        <Text size="xs" mt={4}>
          Field: <Code>{field}</Code>
        </Text>
      )}
      {issues.length > 0 && (
        <List size="sm" mt="xs" spacing={4}>
          {issues.map((issue, i) => (
            <List.Item key={i}>
              <Code>{issue}</Code>
            </List.Item>
          ))}
        </List>
      )}
    </Alert>
  );
}
