import { IconWebhook } from '@tabler/icons-react';

import type { Feature } from '@/shared/feature';

import { refetchWebhooks } from './api';

export const webhooksFeature: Feature = {
  name: 'webhooks',
  nav: [
    {
      to: '/projects/$project/webhooks',
      label: 'Webhooks',
      order: 60,
      icon: IconWebhook,
      needsProject: true,
    },
  ],
  events: {
    'webhook.': (_, { queryClient }) => refetchWebhooks(queryClient),
    resync: (_, { queryClient }) => refetchWebhooks(queryClient),
  },
};
