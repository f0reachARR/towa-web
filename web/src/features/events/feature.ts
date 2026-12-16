import { IconActivity } from '@tabler/icons-react';

import { invalidatePath } from '@/shared/api/client';
import type { Feature } from '@/shared/feature';

const refetch: NonNullable<Feature['events']>[string] = (_, { queryClient }) =>
  void invalidatePath(queryClient, '/api/v1/events');

export const eventsFeature: Feature = {
  name: 'events',
  nav: [{ to: '/events', label: 'Events', order: 40, icon: IconActivity }],
  events: { '': refetch, resync: refetch },
};
