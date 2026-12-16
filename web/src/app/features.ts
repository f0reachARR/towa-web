// 画面に入れる機能。機能を足すときは、ここに一行足す (ナビゲーションと出来事の受け口は、各機能が
// 申告したものから組む)。ルートは src/routes にファイルを足す。
import { adminFeature } from '@/features/admin';
import { egressFeature } from '@/features/egress';
import { eventsFeature } from '@/features/events';
import { imagesFeature } from '@/features/images';
import { machineEgressFeature } from '@/features/machine-egress';
import { machinesFeature } from '@/features/machines';
import { nodesFeature } from '@/features/nodes';
import { operationsFeature } from '@/features/operations';
import { projectsFeature } from '@/features/projects';
import { tokensFeature } from '@/features/tokens';
import { webhooksFeature } from '@/features/webhooks';
import type { Feature, NavItem } from '@/shared/feature';

export const features: Feature[] = [
  projectsFeature,
  machinesFeature,
  imagesFeature,
  operationsFeature,
  eventsFeature,
  egressFeature,
  machineEgressFeature,
  nodesFeature,
  webhooksFeature,
  tokensFeature,
  adminFeature,
];

// 項目の order で並べる (同じなら機能の順)。
export const navItems: NavItem[] = features
  .flatMap((feature) => feature.nav ?? [])
  .map((item, index) => ({ item, key: item.order ?? 1000 + index }))
  .toSorted((a, b) => a.key - b.key)
  .map(({ item }) => item);
