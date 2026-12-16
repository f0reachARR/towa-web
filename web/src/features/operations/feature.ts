import { IconListCheck } from '@tabler/icons-react';

import { invalidatePath } from '@/shared/api/client';
import type { Feature } from '@/shared/feature';

const refetch: NonNullable<Feature['events']>[string] = (_, { queryClient }) =>
  void invalidatePath(queryClient, '/api/v1/projects/{project}/operations');

export const operationsFeature: Feature = {
  name: 'operations',
  nav: [
    {
      to: '/projects/$project/operations',
      label: 'Operations',
      order: 30,
      icon: IconListCheck,
      needsProject: true,
    },
  ],
  // Operation は Image の取り込み、commit、削除が作る。
  events: { 'image.': refetch, resync: refetch },
};
