import { IconKey } from '@tabler/icons-react';

import type { Feature } from '@/shared/feature';

import { refetchTokens } from './api';

export const tokensFeature: Feature = {
  name: 'tokens',
  nav: [{ to: '/tokens', label: 'Tokens', order: 80, icon: IconKey }],
  events: {
    'token.': (_, { queryClient }) => refetchTokens(queryClient),
    resync: (_, { queryClient }) => refetchTokens(queryClient),
  },
};
