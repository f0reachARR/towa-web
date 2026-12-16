import type { QueryClient } from '@tanstack/react-query';

import { type Schemas, api, invalidatePath } from '@/shared/api/client';

export type Kind = Schemas['EgressResourceKind'];
export type Credential = Schemas['Credential'];
export type Login = Schemas['Login'];

export const resourcesQuery = (kind: Kind) =>
  api.queryOptions('get', '/api/v1/egress/{kind}', { params: { path: { kind } } });

export const credentialsQuery = () => api.queryOptions('get', '/api/v1/credentials');

export const oauthAppsQuery = () => api.queryOptions('get', '/api/v1/oauth-apps');

export const projectsQuery = () => api.queryOptions('get', '/api/v1/projects');

export const loginQuery = (id: string) =>
  api.queryOptions('get', '/api/v1/logins/{id}', { params: { path: { id } } });

export function refetchEgress(queryClient: QueryClient): void {
  void invalidatePath(queryClient, '/api/v1/egress/{kind}');
  void invalidatePath(queryClient, '/api/v1/credentials');
  void invalidatePath(queryClient, '/api/v1/oauth-apps');
  void invalidatePath(queryClient, '/api/v1/logins/{id}');
}
