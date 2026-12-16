// 変更の呼び出しの結果を、画面の通知にする。openapi-fetch の { data, error } を受け、誤りなら
// 通知して undefined を返す。成功なら data を返す (本文のない 204 では null)。
import { notifications } from '@mantine/notifications';

import { errorMessage } from './client';

export async function call<T>(
  what: string,
  request: Promise<{ data?: T; error?: unknown; response: Response }>,
): Promise<T | null | undefined> {
  const { data, error, response } = await request;
  if (error !== undefined || !response.ok) {
    notifications.show({ color: 'red', title: `Could not ${what}`, message: errorMessage(error) });
    return undefined;
  }
  return data ?? null;
}

// 作成の要求の Idempotency-Key。towa-api は作成にこの鍵を求める。
export const newKey = () => ({ 'Idempotency-Key': crypto.randomUUID() });
