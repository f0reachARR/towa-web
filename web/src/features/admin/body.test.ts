import { describe, expect, it } from 'vitest';

import type { Schemas } from '@/shared/api/client';

import {
  canMakeOperator,
  isHost,
  isNotFound,
  operatorState,
  toPutOauthAppBody,
  validHost,
  validPrincipalName,
  validSlot,
} from './body';

const session: Schemas['WhoAmI'] = {
  token: 'tok_1',
  authority: 'prn_1',
  holder: 'prn_1',
  operator: true,
  scopes: ['machines:read', 'operator'],
  projects: null,
  expires_ms: null,
};

describe('operatorState', () => {
  it('needs both the operator principal and the operator scope', () => {
    expect(operatorState(session)).toBe('operator');
    expect(operatorState({ ...session, scopes: ['machines:read'] })).toBe('no-scope');
    expect(operatorState({ ...session, operator: false })).toBe('not-operator');
  });
});

describe('canMakeOperator', () => {
  it('needs a token with no project limit and no expiry', () => {
    expect(canMakeOperator(session)).toBe(true);
    expect(canMakeOperator({ ...session, projects: ['prj_1'] })).toBe(false);
    expect(canMakeOperator({ ...session, expires_ms: 1 })).toBe(false);
  });
});

describe('toPutOauthAppBody', () => {
  it('sends null for empty URLs and leaves out an empty field', () => {
    expect(
      toPutOauthAppBody({
        name: 'gh',
        client_id: ' Iv1.abc ',
        device_authorization_url: '',
        token_url: '',
        slot: 'github.token',
        field: '',
      }),
    ).toEqual({
      client_id: 'Iv1.abc',
      device_authorization_url: null,
      token_url: null,
      slot: 'github.token',
    });
  });
});

describe('validation', () => {
  it('follows towa for principal names and registry hosts', () => {
    expect(validPrincipalName('bob@example.com')).toBeNull();
    expect(validPrincipalName('prn_x')).not.toBeNull();
    expect(validPrincipalName('')).not.toBeNull();
    expect(validHost('Registry.Example:5000')).toBeNull();
    expect(validHost('ghcr.io')).toBeNull();
    expect(validHost('https://ghcr.io')).not.toBeNull();
  });

  it('reads NOT_FOUND from an error body', () => {
    expect(isNotFound({ error: { kind: 'NOT_FOUND', message: 'x' } })).toBe(true);
    expect(isNotFound({ error: { kind: 'INTERNAL', message: 'x' } })).toBe(false);
    expect(isNotFound(null)).toBe(false);
  });
});

describe('isHost', () => {
  it('matches towa reference::is_host', () => {
    expect(isHost('registry.example:5000')).toBe(true);
    expect(isHost('-bad.example')).toBe(false);
    expect(isHost('a..b')).toBe(false);
    expect(isHost('ghcr.io:')).toBe(false);
    expect(validSlot('github.token')).toBeNull();
    expect(validSlot('github.')).not.toBeNull();
  });
});
