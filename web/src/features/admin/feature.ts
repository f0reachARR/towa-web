import { IconShieldCog } from '@tabler/icons-react';

import type { Feature } from '@/shared/feature';

import {
  refetchOauthApps,
  refetchPrincipals,
  refetchRegistries,
  refetchSourceClients,
} from './api';

export const adminFeature: Feature = {
  name: 'admin',
  nav: [{ to: '/admin', label: 'Admin', order: 100, icon: IconShieldCog }],
  events: {
    'principal.': (_, { queryClient }) => refetchPrincipals(queryClient),
    'oauth_app.': (_, { queryClient }) => refetchOauthApps(queryClient),
    'source_client.': (_, { queryClient }) => refetchSourceClients(queryClient),
    'registry.': (_, { queryClient }) => refetchRegistries(queryClient),
    resync: (_, { queryClient }) => {
      refetchPrincipals(queryClient);
      refetchOauthApps(queryClient);
      refetchSourceClients(queryClient);
      refetchRegistries(queryClient);
    },
  },
};
