import { IconTopologyStar3 } from '@tabler/icons-react';

import { invalidatePath } from '@/shared/api/client';
import type { Feature } from '@/shared/feature';

export const nodesFeature: Feature = {
  name: 'nodes',
  nav: [{ to: '/nodes', label: 'Nodes', icon: IconTopologyStar3 }],
  events: { 'node.': (_, { queryClient }) => void invalidatePath(queryClient, '/api/v1/nodes') },
};
