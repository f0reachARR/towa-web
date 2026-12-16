import type { Feature } from '@/shared/feature';

import { refetchMachineEgress } from './api';

const refetch: NonNullable<Feature['events']>[string] = (_, { queryClient }) =>
  refetchMachineEgress(queryClient);

// ナビゲーションには出さない (マシンの画面の欄)。egress の資源や Credential が変わると、効いている
// 形も変わるので読み直す。
export const machineEgressFeature: Feature = {
  name: 'machine-egress',
  events: {
    'machine.egress': refetch,
    'machine.deleted': refetch,
    'egress.resource_': refetch,
    'credential.revoked': refetch,
    resync: refetch,
  },
};
