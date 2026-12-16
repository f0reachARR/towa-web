import { IconFolders } from '@tabler/icons-react';

import { invalidatePath } from '@/shared/api/client';
import type { Feature } from '@/shared/feature';

export const projectsFeature: Feature = {
  name: 'projects',
  nav: [{ to: '/projects', label: 'Projects', icon: IconFolders }],
  events: {
    'project.': (_, { queryClient }) => {
      void invalidatePath(queryClient, '/api/v1/projects');
      void invalidatePath(queryClient, '/api/v1/projects/{project}/members');
    },
    resync: (_, { queryClient }) => void invalidatePath(queryClient, '/api/v1/projects'),
  },
};
