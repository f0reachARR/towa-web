import { JsonInput as MantineJsonInput, type JsonInputProps } from '@mantine/core';

// JSON の本文を書く欄。整形して見せ、壊れた JSON は誤りとして示す。
export function JsonInput(props: JsonInputProps) {
  return (
    <MantineJsonInput
      formatOnBlur
      autosize
      minRows={6}
      maxRows={24}
      validationError="Not valid JSON"
      styles={{ input: { fontFamily: 'var(--mantine-font-family-monospace)' } }}
      {...props}
    />
  );
}

// 欄の文字列を JSON にする。空なら undefined、壊れていれば例外。
export function parseJson(text: string): unknown {
  return text.trim() === '' ? undefined : JSON.parse(text);
}
