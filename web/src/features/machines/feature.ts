import { IconServer } from '@tabler/icons-react';

import type { Feature } from '@/shared/feature';

import { refetchMachines } from './api';

export const machinesFeature: Feature = {
  name: 'machines',
  nav: [
    {
      to: '/projects/$project/machines',
      label: 'Machines',
      order: 10,
      icon: IconServer,
      needsProject: true,
    },
  ],
  events: {
    'machine.': (_, { queryClient }) => refetchMachines(queryClient),
    'lease.': (_, { queryClient }) => refetchMachines(queryClient),
    resync: (_, { queryClient }) => refetchMachines(queryClient),
  },
};
