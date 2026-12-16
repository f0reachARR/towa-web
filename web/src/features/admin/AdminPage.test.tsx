import { screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import type { Schemas } from '@/shared/api/client';
import { http, server } from '@/test/msw';
import { renderWithProviders } from '@/test/render';

import { AdminPage } from './AdminPage';

const session: Schemas['WhoAmI'] = {
  token: 'tok_1',
  authority: 'prn_1',
  holder: 'prn_1',
  operator: true,
  scopes: ['machines:read'],
  projects: null,
  expires_ms: null,
};

describe('AdminPage', () => {
  it('says the token lacks the operator scope', async () => {
    server.use(http.get('/api/session', ({ response }) => response(200).json(session)));
    renderWithProviders(<AdminPage />);
    expect(await screen.findByText('The token lacks the operator scope')).toBeInTheDocument();
  });

  it('says only operators may use it', async () => {
    server.use(
      http.get('/api/session', ({ response }) =>
        response(200).json({ ...session, operator: false }),
      ),
    );
    renderWithProviders(<AdminPage />);
    expect(await screen.findByText('For operators')).toBeInTheDocument();
  });
});
