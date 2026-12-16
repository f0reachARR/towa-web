import { api } from '@/shared/api/client';

export const projectsQuery = () => api.queryOptions('get', '/api/v1/projects');

export const membersQuery = (project: string) =>
  api.queryOptions('get', '/api/v1/projects/{project}/members', {
    params: { path: { project } },
  });
