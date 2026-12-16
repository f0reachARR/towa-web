import { screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import type { Schemas } from '@/shared/api/client';
import { http, server } from '@/test/msw';
import { renderWithProviders } from '@/test/render';

import type { Token } from './api';
import { TokensPage } from './TokensPage';

const session: Schemas['WhoAmI'] = {
  token: 'tok_own',
  authority: 'prn_1',
  holder: 'prn_1',
  operator: false,
  scopes: ['machines:read', 'tokens:write'],
  projects: null,
  expires_ms: null,
};

const token = (id: string, revoked = false): Token => ({
  id,
  holder: 'prn_1',
  scopes: ['machines:read'],
  projects: null,
  expires_ms: null,
  revoked,
  description: id,
  created_ms: 0,
});

describe('TokensPage', () => {
  it('marks the session token and leaves no revoke on revoked ones', async () => {
    server.use(
      http.get('/api/session', ({ response }) => response(200).json(session)),
      http.get('/api/v1/tokens', ({ response }) =>
        response(200).json({ tokens: [token('tok_own'), token('tok_old', true)] }),
      ),
    );
    renderWithProviders(<TokensPage />);
    expect(await screen.findByText('this session')).toBeInTheDocument();
    expect(screen.getByText('revoked')).toBeInTheDocument();
    expect(screen.getAllByRole('button', { name: 'Revoke' })).toHaveLength(1);
  });
});
