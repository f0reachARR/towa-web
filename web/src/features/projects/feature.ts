import { IconFolders, IconSettings } from '@tabler/icons-react';

import type { Feature } from '@/shared/feature';

import { refetchProjects } from './api';

export const projectsFeature: Feature = {
  name: 'projects',
  nav: [
    { to: '/projects', label: 'Projects', order: 50, icon: IconFolders },
    {
      to: '/projects/$project/settings',
      label: 'Project settings',
      order: 55,
      icon: IconSettings,
      needsProject: true,
    },
  ],
  events: {
    'project.': (_, { queryClient }) => refetchProjects(queryClient),
    resync: (_, { queryClient }) => refetchProjects(queryClient),
  },
};
