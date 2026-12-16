import type { QueryClient } from '@tanstack/react-query';

import { api, invalidatePath } from '@/shared/api/client';

export const imagesQuery = (project: string) =>
  api.queryOptions('get', '/api/v1/projects/{project}/images', { params: { path: { project } } });

export const templatesQuery = (project: string) =>
  api.queryOptions('get', '/api/v1/projects/{project}/templates', {
    params: { path: { project } },
  });

export const tagsQuery = (project: string) =>
  api.queryOptions('get', '/api/v1/projects/{project}/image-tags', {
    params: { path: { project } },
  });

export function refetchImages(queryClient: QueryClient): void {
  void invalidatePath(queryClient, '/api/v1/projects/{project}/images');
  void invalidatePath(queryClient, '/api/v1/projects/{project}/templates');
  void invalidatePath(queryClient, '/api/v1/projects/{project}/image-tags');
}
