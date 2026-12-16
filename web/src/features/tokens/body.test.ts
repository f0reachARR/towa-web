import { describe, expect, it } from 'vitest';

import { type TokenValues, toCreateTokenBody } from './body';

const base: TokenValues = {
  scopes: ['machines:read'],
  projects: [],
  expires: '',
  unit: 'days',
  holder: '',
  description: '',
};

describe('toCreateTokenBody', () => {
  it('sends only the scopes when nothing else is set', () => {
    expect(toCreateTokenBody(base)).toEqual({ scopes: ['machines:read'] });
  });

  it('turns the expiry into seconds and keeps the set fields', () => {
    expect(
      toCreateTokenBody({
        ...base,
        projects: ['prj_1'],
        expires: 2,
        unit: 'hours',
        holder: ' prn_x ',
        description: 'ci',
      }),
    ).toEqual({
      scopes: ['machines:read'],
      projects: ['prj_1'],
      expires_in_secs: 7200,
      holder: 'prn_x',
      description: 'ci',
    });
    expect(toCreateTokenBody({ ...base, expires: 30 }).expires_in_secs).toBe(30 * 86400);
  });
});
