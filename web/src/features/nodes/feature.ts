import { IconTopologyStar3 } from '@tabler/icons-react';

import type { Feature } from '@/shared/feature';

import { refetchNodes } from './api';

export const nodesFeature: Feature = {
  name: 'nodes',
  nav: [{ to: '/nodes', label: 'Nodes', order: 90, icon: IconTopologyStar3 }],
  events: {
    'node.': (_, { queryClient }) => refetchNodes(queryClient),
    resync: (_, { queryClient }) => refetchNodes(queryClient),
  },
};
