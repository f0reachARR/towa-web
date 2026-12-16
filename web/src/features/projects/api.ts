import type { QueryClient } from '@tanstack/react-query';

import { type Schemas, api, invalidatePath } from '@/shared/api/client';

export const projectsQuery = () => api.queryOptions('get', '/api/v1/projects');

// 一覧は id と name だけなので、default_profile はこちらで読む。
export const projectQuery = (project: string) =>
  api.queryOptions('get', '/api/v1/projects/{project}', { params: { path: { project } } });

export const membersQuery = (project: string) =>
  api.queryOptions('get', '/api/v1/projects/{project}/members', {
    params: { path: { project } },
  });

// default_profile の候補。egress の一覧は運用者しか読めない。
export const profilesQuery = () =>
  api.queryOptions('get', '/api/v1/egress/{kind}', { params: { path: { kind: 'profiles' } } });

// セッションのトークンの whoami (運用者か)。
export const sessionQuery = () => api.queryOptions('get', '/api/session');

// 運用者の主体で、トークンにも operator の scope があるときだけ運用者の操作が通る。
export const isOperator = (who: Schemas['WhoAmI'] | undefined) =>
  !!who?.operator && who.scopes.includes('operator');

export function refetchProjects(queryClient: QueryClient): void {
  void invalidatePath(queryClient, '/api/v1/projects');
  void invalidatePath(queryClient, '/api/v1/projects/{project}');
  void invalidatePath(queryClient, '/api/v1/projects/{project}/members');
}
