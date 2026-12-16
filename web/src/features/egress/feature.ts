import { IconShieldLock } from '@tabler/icons-react';

import type { Feature } from '@/shared/feature';

import { refetchEgress } from './api';

// credential.login_* もここに来る (始めたログインの状態を読み直す)。
const refetch: NonNullable<Feature['events']>[string] = (_, { queryClient }) =>
  refetchEgress(queryClient);

export const egressFeature: Feature = {
  name: 'egress',
  nav: [{ to: '/egress', label: 'Egress', order: 70, icon: IconShieldLock }],
  events: { 'egress.': refetch, 'credential.': refetch, 'oauth_app.': refetch, resync: refetch },
};
