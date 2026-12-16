import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';

import type { Schemas } from '@/shared/api/client';
import { http, server } from '@/test/msw';
import { renderWithProviders } from '@/test/render';

import type { Node } from './api';
import { NodesPage } from './NodesPage';

const operator: Schemas['WhoAmI'] = {
  token: 'tok_1',
  authority: 'prn_1',
  holder: 'prn_1',
  operator: true,
  scopes: ['operator'],
  projects: null,
  expires_ms: null,
};

const node: Node = {
  id: 'nod_1',
  name: 'n1',
  endpoint: 'http://127.0.0.1:7440',
  node_id: 'abc',
  hello: {
    node_id: 'abc',
    version: '0.0.0',
    capabilities: ['egress', 'data.exec.tty'],
    runtime_classes: [{ name: 'gvisor', capabilities: ['suspend'] }],
    data_endpoint: 'http://127.0.0.1:7441',
    capacity: null,
  },
  egress: { version: 2, applied_version: 2, error: null, latest_version: 3 },
  denials: { store: '', after: 0 },
};

describe('NodesPage', () => {
  it('shows a node and opens its hello, egress and denials', async () => {
    server.use(
      http.get('/api/session', ({ response }) => response(200).json(operator)),
      http.get('/api/v1/nodes', ({ response }) => response(200).json({ nodes: [node] })),
    );
    renderWithProviders(<NodesPage />);
    expect(await screen.findByText('egress behind')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Register node' })).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { expanded: false }));
    expect(await screen.findByText('gvisor')).toBeInTheDocument();
    expect(screen.getByText("kanata's denial log not read yet.")).toBeInTheDocument();
  });

  it('explains instead of erroring without the operator scope', async () => {
    server.use(
      http.get('/api/session', ({ response }) =>
        response(200).json({ ...operator, scopes: ['machines:read'] }),
      ),
    );
    renderWithProviders(<NodesPage />);
    expect(await screen.findByText('For operators')).toBeInTheDocument();
  });
});
