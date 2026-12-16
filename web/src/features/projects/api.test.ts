import { describe, expect, it } from 'vitest';

import type { Schemas } from '@/shared/api/client';

import { isOperator } from './api';
import { toProjectChange } from './ProjectSettingsPage';

describe('toProjectChange', () => {
  it('always sends default_profile, null for none', () => {
    expect(toProjectChange('')).toEqual({ default_profile: null });
    expect(toProjectChange('  ')).toEqual({ default_profile: null });
    expect(toProjectChange(' web ')).toEqual({ default_profile: 'web' });
  });
});

const who = (operator: boolean, scopes: Schemas['Scope'][]) =>
  ({ operator, scopes }) as Schemas['WhoAmI'];

describe('isOperator', () => {
  it('needs an operator principal and the operator scope', () => {
    expect(isOperator(undefined)).toBe(false);
    expect(isOperator(who(true, ['machines:read']))).toBe(false);
    expect(isOperator(who(false, ['operator']))).toBe(false);
    expect(isOperator(who(true, ['operator']))).toBe(true);
  });
});
