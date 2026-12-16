import type { QueryClient } from '@tanstack/react-query';

import { api, invalidatePath } from '@/shared/api/client';

// セッションのトークン。auth と同じ鍵なので cache を分け合う。
export const sessionQuery = () => api.queryOptions('get', '/api/session');

export const principalQuery = (id: string) =>
  api.queryOptions('get', '/api/v1/principals/{id}', { params: { path: { id } } });

export const oauthAppsQuery = () => api.queryOptions('get', '/api/v1/oauth-apps');

export const sourceClientQuery = (source: string) =>
  api.queryOptions('get', '/api/v1/source-clients/{source}', { params: { path: { source } } });

export const registriesQuery = () => api.queryOptions('get', '/api/v1/registries');

export function refetchPrincipals(queryClient: QueryClient): void {
  void invalidatePath(queryClient, '/api/v1/principals/{id}');
}

export function refetchOauthApps(queryClient: QueryClient): void {
  void invalidatePath(queryClient, '/api/v1/oauth-apps');
  void invalidatePath(queryClient, '/api/v1/oauth-apps/{name}');
}

export function refetchSourceClients(queryClient: QueryClient): void {
  void invalidatePath(queryClient, '/api/v1/source-clients/{source}');
}

export function refetchRegistries(queryClient: QueryClient): void {
  void invalidatePath(queryClient, '/api/v1/registries');
}
