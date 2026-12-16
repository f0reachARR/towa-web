import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';

import { http, server } from '@/test/msw';
import { renderWithProviders } from '@/test/render';

import { CreateCredential } from './CreateCredential';

// 運用者でない呼び手: ruleset と secret source の一覧は 403。
function serveLists() {
  const denied = {
    error: { kind: 'PERMISSION_DENIED' as const, message: 'operator only' },
  };
  server.use(
    http.get('/api/v1/egress/{kind}', ({ response }) => response(403).json(denied)),
    http.get('/api/v1/projects', ({ response }) => response(200).json({ projects: [] })),
  );
}

describe('CreateCredential', () => {
  it('posts a held value with an Idempotency-Key and clears the value after a refusal', async () => {
    serveLists();
    const seen: { key: string | null; body: unknown }[] = [];
    server.use(
      http.post('/api/v1/credentials', async ({ request, response }) => {
        seen.push({ key: request.headers.get('Idempotency-Key'), body: await request.json() });
        return response(403).json({
          error: { kind: 'PERMISSION_DENIED', message: 'no credentials:write' },
        });
      }),
    );
    renderWithProviders(<CreateCredential opened onClose={() => {}} />);
    // Autocomplete はラベルを候補の一覧にも付けるので、input を選ぶ。
    const slot = (await screen.findAllByLabelText('Slot')).find((e) => e.tagName === 'INPUT');
    if (!slot) throw new Error('no slot input');
    await userEvent.type(slot, 'github.token');
    const value = screen.getByLabelText('Value');
    await userEvent.type(value, 's3cret');
    await userEvent.click(screen.getByRole('button', { name: 'Create' }));
    expect(await screen.findByText(/no credentials:write/)).toBeInTheDocument();
    expect(seen).toHaveLength(1);
    expect(seen[0].key).toBeTruthy();
    expect(seen[0].body).toEqual({ slot: 'github.token', value: 's3cret' });
    await waitFor(() => expect(screen.getByLabelText('Value')).toHaveValue(''));
  });
});
