import { api } from '@/shared/api/client';

export const operationsQuery = (project: string) =>
  api.queryOptions('get', '/api/v1/projects/{project}/operations', {
    params: { path: { project } },
  });
