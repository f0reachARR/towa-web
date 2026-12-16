import type { QueryClient } from '@tanstack/react-query';

import { type Schemas, api, invalidatePath } from '@/shared/api/client';

export type MachineEgress = Schemas['MachineEgress'];
export type Grant = Schemas['EgressGrant'];

export const machineEgressQuery = (id: string) =>
  api.queryOptions('get', '/api/v1/machines/{id}/egress', { params: { path: { id } } });

export const credentialsQuery = () => api.queryOptions('get', '/api/v1/credentials');

// profile と ruleset の一覧は運用者だけが読める。候補に使うだけ。
export const resourceNamesQuery = (kind: 'profiles' | 'rulesets') =>
  api.queryOptions('get', '/api/v1/egress/{kind}', { params: { path: { kind } } });

export function refetchMachineEgress(queryClient: QueryClient): void {
  void invalidatePath(queryClient, '/api/v1/machines/{id}/egress');
}

// 欄を変えたら、マシン (Machine の egress) も読み直す。
export function refetchAfterWrite(queryClient: QueryClient): void {
  refetchMachineEgress(queryClient);
  void invalidatePath(queryClient, '/api/v1/machines/{id}');
}
