// 画面に入れる機能。機能を足すときは、ここに一行足す (ナビゲーションと出来事の受け口は、各機能が
// 申告したものから組む)。ルートは src/routes にファイルを足す。
import { egressFeature } from '@/features/egress';
import { eventsFeature } from '@/features/events';
import { imagesFeature } from '@/features/images';
import { machinesFeature } from '@/features/machines';
import { nodesFeature } from '@/features/nodes';
import { operationsFeature } from '@/features/operations';
import { projectsFeature } from '@/features/projects';
import type { Feature, NavItem } from '@/shared/feature';

export const features: Feature[] = [
  projectsFeature,
  machinesFeature,
  imagesFeature,
  operationsFeature,
  eventsFeature,
  egressFeature,
  nodesFeature,
];

export const navItems: NavItem[] = features.flatMap((feature) => feature.nav ?? []);
