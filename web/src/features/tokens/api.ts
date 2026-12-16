import type { QueryClient } from '@tanstack/react-query';

import { type Schemas, api, invalidatePath } from '@/shared/api/client';

export type Token = Schemas['Token'];

// 呼び出し元のトークンとその子孫 (取り消したものも)。順序は木を深さ優先にたどった順なので並べ替えない。
export const tokensQuery = () => api.queryOptions('get', '/api/v1/tokens');

// セッションのトークン (ID、スコープ、範囲)。auth と同じ鍵なので cache を分け合う。
export const sessionQuery = () => api.queryOptions('get', '/api/session');

export const projectsQuery = () => api.queryOptions('get', '/api/v1/projects');

export function refetchTokens(queryClient: QueryClient): void {
  void invalidatePath(queryClient, '/api/v1/tokens');
}
