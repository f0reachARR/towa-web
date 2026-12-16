import { IconShieldLock } from '@tabler/icons-react';

import { invalidatePath } from '@/shared/api/client';
import type { Feature } from '@/shared/feature';

const refetch: NonNullable<Feature['events']>[string] = (_, { queryClient }) => {
  void invalidatePath(queryClient, '/api/v1/egress/{kind}');
  void invalidatePath(queryClient, '/api/v1/credentials');
};

export const egressFeature: Feature = {
  name: 'egress',
  nav: [{ to: '/egress', label: 'Egress', icon: IconShieldLock }],
  events: { 'egress.': refetch, 'credential.': refetch, resync: refetch },
};
