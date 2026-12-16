import { screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import type { Schemas } from '@/shared/api/client';
import { http, server } from '@/test/msw';
import { renderWithProviders } from '@/test/render';

import { MachineEgressSection } from './MachineEgressSection';

const machine = (network: 'none' | 'egress') =>
  ({ id: 'mch_1', network, desired_state: 'running' }) as Schemas['Machine'];

describe('MachineEgressSection', () => {
  it('renders nothing for a machine without egress', async () => {
    renderWithProviders(
      <>
        <span>before</span>
        <MachineEgressSection machine={machine('none')} />
      </>,
    );
    await screen.findByText('before');
    expect(screen.queryByText('Egress')).not.toBeInTheDocument();
  });

  it('shows the fields and the grants', async () => {
    server.use(
      http.get('/api/v1/machines/{id}/egress', ({ response }) =>
        response(200).json({
          network: 'egress',
          egress: { profile: 'web-dev', rulesets: ['npm'], credentials: { 'gh.token': 'crd_1' } },
          grants: [
            {
              id: 'grt_1',
              machine: 'mch_1',
              allow: [{ hosts: ['registry.yarnpkg.com'], ports: [443] }],
              expires_ms: null,
              revoked: false,
              created_ms: 0,
              applied: false,
              expired: false,
            },
          ],
          effective: { profile: 'web-dev', rulesets: [], secrets: {} },
          version: 3,
        }),
      ),
    );
    renderWithProviders(<MachineEgressSection machine={machine('egress')} />);
    expect(await screen.findByText('web-dev')).toBeInTheDocument();
    expect(screen.getByText('gh.token')).toBeInTheDocument();
    expect(screen.getByText('registry.yarnpkg.com:443')).toBeInTheDocument();
    expect(screen.getByText('not applied yet')).toBeInTheDocument();
    expect(screen.getByText('with the machine')).toBeInTheDocument();
  });
});
