import { screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { http, server } from '@/test/msw';
import { renderWithProviders } from '@/test/render';

import type { Login } from './api';
import { LoginProgress } from './Logins';

const started: Login = {
  id: 'lgn_1',
  app: 'github',
  state: 'pending',
  owner: 'prn_1',
  project: null,
  credential: null,
  description: '',
  user_code: 'ABCD-1234',
  verification_uri: 'https://github.com/login/device',
  expires_ms: Date.now() + 600_000,
  error: null,
  created_ms: 0,
  finished_ms: null,
};

describe('LoginProgress', () => {
  it('shows the code and a link that opens in a new tab', async () => {
    server.use(http.get('/api/v1/logins/{id}', ({ response }) => response(200).json(started)));
    renderWithProviders(<LoginProgress started={started} onDismiss={() => {}} />);
    expect(await screen.findByText('ABCD-1234')).toBeInTheDocument();
    const link = screen.getByRole('link', { name: 'https://github.com/login/device' });
    expect(link).toHaveAttribute('target', '_blank');
    expect(link).toHaveAttribute('rel', 'noopener noreferrer');
  });

  it('shows the outcome once the login leaves pending', async () => {
    server.use(
      http.get('/api/v1/logins/{id}', ({ response }) =>
        response(200).json({
          ...started,
          state: 'completed',
          user_code: null,
          verification_uri: null,
          credential: 'crd_9',
        }),
      ),
    );
    renderWithProviders(<LoginProgress started={started} onDismiss={() => {}} />);
    expect(await screen.findByText('crd_9')).toBeInTheDocument();
    expect(screen.queryByText('ABCD-1234')).not.toBeInTheDocument();
  });

  it('does not link a verification uri that is not http(s)', async () => {
    const bad = { ...started, verification_uri: 'javascript:alert(1)' };
    server.use(http.get('/api/v1/logins/{id}', ({ response }) => response(200).json(bad)));
    renderWithProviders(<LoginProgress started={bad} onDismiss={() => {}} />);
    expect(await screen.findByText('javascript:alert(1)')).toBeInTheDocument();
    expect(screen.queryByRole('link')).not.toBeInTheDocument();
  });
});
