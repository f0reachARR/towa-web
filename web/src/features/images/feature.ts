import { IconStack2 } from '@tabler/icons-react';

import type { Feature } from '@/shared/feature';

import { refetchImages } from './api';

export const imagesFeature: Feature = {
  name: 'images',
  nav: [{ to: '/projects/$project/images', label: 'Images', icon: IconStack2, needsProject: true }],
  events: {
    'image.': (_, { queryClient }) => refetchImages(queryClient),
    'template.': (_, { queryClient }) => refetchImages(queryClient),
    resync: (_, { queryClient }) => refetchImages(queryClient),
  },
};
