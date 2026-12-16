import type { QueryClient } from '@tanstack/react-query';

import { api, invalidatePath } from '@/shared/api/client';

export const webhooksQuery = (project: string) =>
  api.queryOptions('get', '/api/v1/projects/{project}/webhooks', {
    params: { path: { project } },
  });

export function refetchWebhooks(queryClient: QueryClient): void {
  void invalidatePath(queryClient, '/api/v1/projects/{project}/webhooks');
  void invalidatePath(queryClient, '/api/v1/webhooks/{id}');
}
