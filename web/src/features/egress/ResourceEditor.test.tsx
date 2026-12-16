import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';

import { http, server } from '@/test/msw';
import { renderWithProviders } from '@/test/render';

import { ResourceEditor } from './ResourceEditor';

describe('ResourceEditor', () => {
  it('shows the reach growth and resends the same body with confirm_reach_growth', async () => {
    const confirms: (string | null)[] = [];
    const bodies: unknown[] = [];
    server.use(
      http.put('/api/v1/egress/{kind}/{name}', async ({ request, query, response }) => {
        confirms.push(query.get('confirm_reach_growth'));
        const body = await request.json();
        bodies.push(body);
        if (query.get('confirm_reach_growth') !== 'true') {
          return response(409).json({
            error: {
              kind: 'REACH_GROWTH',
              message: 'secrets would reach more destinations',
              reach_growth: [
                {
                  client: 'mch_1',
                  secret: 'crd_1',
                  added: [{ via: 'inject', hosts: ['new.example.com'], ports: [443] }],
                },
              ],
            },
          });
        }
        return response(200).json({ name: 'web', body: {}, updated_ms: 1, version: 2 });
      }),
    );
    const onClose = vi.fn<() => void>();
    renderWithProviders(
      <ResourceEditor
        kind="rulesets"
        existing={{ name: 'web', body: { allow: [] }, updated_ms: 0 }}
        onClose={onClose}
      />,
    );
    await userEvent.click(await screen.findByRole('button', { name: 'Save' }));
    expect(await screen.findByText('new.example.com:443')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Write anyway' }));
    await waitFor(() => expect(onClose).toHaveBeenCalled());
    expect(confirms).toEqual([null, 'true']);
    expect(bodies[1]).toEqual(bodies[0]);
  });

  it('lists kanata issues and refuses a bad name before sending', async () => {
    server.use(
      http.put('/api/v1/egress/{kind}/{name}', ({ response }) =>
        response(400).json({
          error: {
            kind: 'EGRESS_INVALID',
            message: "kanata's validation refused the egress configuration",
            issues: [{ code: 'unknown-reference', message: 'no ruleset named "nope"' }],
          },
        }),
      ),
    );
    renderWithProviders(<ResourceEditor kind="profiles" onClose={() => {}} />);
    const name = await screen.findByLabelText('Name');
    await userEvent.type(name, 'Bad_Name');
    await userEvent.click(screen.getByRole('button', { name: 'Save' }));
    expect(await screen.findByText(/1 to 63 of a-z/)).toBeInTheDocument();
    await userEvent.clear(name);
    await userEvent.type(name, 'a2-x');
    await userEvent.click(screen.getByRole('button', { name: 'Save' }));
    expect(await screen.findByText('no ruleset named "nope"')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Write anyway' })).not.toBeInTheDocument();
  });
});
