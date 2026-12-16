import { describe, expect, it } from 'vitest';

import type { Schemas } from '@/shared/api/client';
import { http, server } from '@/test/msw';

import { readOn } from './api';

const event = (seq: number): Schemas['Event'] => ({
  seq,
  time_ms: seq,
  project: null,
  kind: 'machine.created',
  subject: `mch_${seq}`,
  data: {},
  authority: null,
  holder: null,
  token: null,
});

// 1 から 2500 までのログを、towa と同じく after の続きを 1000 件ずつ返す偽の API。
function serveLog(total: number, seen: number[]) {
  server.use(
    http.get('/api/v1/events', ({ query, response }) => {
      const after = Number(query.get('after') ?? 0);
      seen.push(after);
      const events = [];
      for (let s = after + 1; s <= Math.min(total, after + 1000); s += 1) events.push(event(s));
      return response(200).json({ events, cursor: events.at(-1)?.seq ?? after });
    }),
  );
}

describe('readOn', () => {
  it('pages to the end and keeps the newest', async () => {
    const seen: number[] = [];
    serveLog(2500, seen);
    const got = await readOn(3, undefined, { events: [], cursor: 0, complete: false });
    expect(got.events.map((e) => e.seq)).toEqual([2498, 2499, 2500]);
    expect(got).toMatchObject({ cursor: 2500, complete: true });
    expect(seen).toEqual([0, 1000, 2000]);
  });

  it('reads on from the cursor only', async () => {
    const seen: number[] = [];
    serveLog(2502, seen);
    const got = await readOn(3, undefined, {
      events: [event(2498), event(2499), event(2500)],
      cursor: 2500,
      complete: true,
    });
    expect(got.events.map((e) => e.seq)).toEqual([2500, 2501, 2502]);
    expect(seen).toEqual([2500]);
  });
});
