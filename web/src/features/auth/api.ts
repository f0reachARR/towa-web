import { api, fetchClient } from '@/shared/api/client';

export const sessionQuery = () => api.queryOptions('get', '/api/session');

export async function signOut(): Promise<void> {
  await fetchClient.DELETE('/api/session');
  window.location.assign('/login');
}
