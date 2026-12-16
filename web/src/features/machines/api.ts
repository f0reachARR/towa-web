import type { QueryClient } from '@tanstack/react-query';

import { type Schemas, api, invalidatePath } from '@/shared/api/client';

export type Machine = Schemas['Machine'];

export const machinesQuery = (project: string) =>
  api.queryOptions('get', '/api/v1/projects/{project}/machines', {
    params: { path: { project } },
  });

export const machineQuery = (id: string) =>
  api.queryOptions('get', '/api/v1/machines/{id}', { params: { path: { id } } });

export const templatesQuery = (project: string) =>
  api.queryOptions('get', '/api/v1/projects/{project}/templates', {
    params: { path: { project } },
  });

export const leasesQuery = (id: string) =>
  api.queryOptions('get', '/api/v1/machines/{id}/leases', { params: { path: { id } } });

// commit のタグの候補。
export const imageTagsQuery = (project: string) =>
  api.queryOptions('get', '/api/v1/projects/{project}/image-tags', {
    params: { path: { project } },
  });

export function refetchMachines(queryClient: QueryClient): void {
  void invalidatePath(queryClient, '/api/v1/projects/{project}/machines');
  void invalidatePath(queryClient, '/api/v1/machines/{id}');
  void invalidatePath(queryClient, '/api/v1/machines/{id}/leases');
}
