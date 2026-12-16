import { type QueryClient, queryOptions } from '@tanstack/react-query';

import { type Schemas, fetchClient } from '@/shared/api/client';

const PAGE = 1000;
// 一度にたどるページの上限。これを超える古いログは、最初の画面では読みきらない。
const MAX_PAGES = 50;

export interface LatestEvents {
  events: Schemas['Event'][];
  // 次に `after` に渡す番号。
  cursor: number;
  // 末尾まで読んだ (MAX_PAGES で止まっていない)。
  complete: boolean;
}

// towa の一覧は古いものから `after` の続きを返し、最新から読む方法がない。`after` からページを
// たどり、`events` に足して末尾の `keep` 件を残す。
export async function readOn(
  keep: number,
  project: string | undefined,
  from: LatestEvents,
  signal?: AbortSignal,
): Promise<LatestEvents> {
  let { events, cursor } = from;
  for (let page = 0; page < MAX_PAGES; page += 1) {
    const { data, error } = await fetchClient.GET('/api/v1/events', {
      params: { query: { after: cursor, limit: PAGE, ...(project ? { project } : {}) } },
      signal,
    });
    if (error || !data) throw error ?? new Error('no events');
    events = events.concat(data.events).slice(-keep);
    const done = data.cursor === cursor || data.events.length < PAGE;
    cursor = data.cursor;
    if (done) return { events, cursor, complete: true };
  }
  return { events, cursor, complete: false };
}

// 鍵の先頭を API のパスにして、SSE の受け口が invalidatePath で読み直させられるようにする。
// 読み直すときは、前に読んだところ (cursor) の続きだけを読む。
export const eventsQuery = (queryClient: QueryClient, keep: number, project?: string) => {
  const queryKey = ['get', '/api/v1/events', { keep, project }] as const;
  return queryOptions({
    queryKey,
    queryFn: ({ signal }) => {
      const before = queryClient.getQueryData<LatestEvents>(queryKey);
      const from = before?.complete ? before : { events: [], cursor: 0, complete: false };
      return readOn(keep, project, from, signal);
    },
  });
};
