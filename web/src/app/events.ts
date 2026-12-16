import { useQueryClient } from '@tanstack/react-query';
import { useEffect, useMemo } from 'react';

import { sessionQuery } from '@/features/auth';

import { type Listeners, type LiveState, useEventStream } from '@/shared/events';
import type { FeatureContext } from '@/shared/feature';

import { features } from './features';

// 各機能が申告した出来事の処理を集め、一本の接続で受ける。
export function useFeatureEvents(): LiveState {
  const queryClient = useQueryClient();
  const listeners = useMemo(() => {
    const context: FeatureContext = { queryClient };
    const collected: Listeners = {};
    for (const feature of features) {
      for (const [prefix, handler] of Object.entries(feature.events ?? {})) {
        (collected[prefix] ??= []).push((data) => handler(data, context));
      }
    }
    return collected;
  }, [queryClient]);
  const state = useEventStream('/api/v1/events/stream', listeners);
  // EventSource は断られた理由 (401) を見せない。切れたらセッションを確かめ、切れていれば
  // API の呼び出しと同じくログインの画面へ戻す (fetchClient の middleware が戻す)。
  useEffect(() => {
    if (state === 'offline') {
      void queryClient.fetchQuery({ ...sessionQuery(), staleTime: 0 }).catch(() => {});
    }
  }, [state, queryClient]);
  return state;
}
