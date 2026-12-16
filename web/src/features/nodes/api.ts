import type { QueryClient } from '@tanstack/react-query';

import { type Schemas, api, invalidatePath } from '@/shared/api/client';

export type Node = Schemas['Node'];

export const nodesQuery = () => api.queryOptions('get', '/api/v1/nodes');

// セッションのトークン。auth と同じ鍵なので cache を分け合う。
export const sessionQuery = () => api.queryOptions('get', '/api/session');

export function refetchNodes(queryClient: QueryClient): void {
  void invalidatePath(queryClient, '/api/v1/nodes');
  void invalidatePath(queryClient, '/api/v1/nodes/{id}');
}
