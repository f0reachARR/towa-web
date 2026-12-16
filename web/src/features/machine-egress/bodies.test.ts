import { describe, expect, it } from 'vitest';

import { errorLines, fromFields, parsePorts, toFieldsBody, toGrantBody } from './bodies';

describe('egress fields', () => {
  it('round-trips the fields', () => {
    const f = { profile: 'web', rulesets: ['npm'], credentials: { 'gh.token': 'crd_1' } };
    expect(toFieldsBody(fromFields(f))).toEqual(f);
  });

  it('leaves out empty fields and rows', () => {
    expect(
      toFieldsBody({
        profile: ' ',
        rulesets: ['npm'],
        credentials: [
          { slot: 'gh.token', credential: '' },
          { slot: '', credential: 'crd_2' },
        ],
      }),
    ).toEqual({ rulesets: ['npm'] });
  });

  it('sends null when nothing is set', () => {
    expect(toFieldsBody(fromFields(null))).toBeNull();
  });
});

describe('grants', () => {
  it('parses ports', () => {
    expect(parsePorts('443, 8443 80')).toEqual([443, 8443, 80]);
    expect(parsePorts('')).toEqual([]);
    expect(parsePorts('70000')).toBe('Not a port: 70000');
    expect(parsePorts('8a')).toBe('Not a port: 8a');
  });

  it('builds the body with an expiry from now', () => {
    expect(
      toGrantBody(
        {
          rules: [
            { hosts: ['registry.yarnpkg.com'], ports: '' },
            { hosts: ['a.example.com'], ports: '8443' },
          ],
          expiresIn: 2,
          unit: 'hours',
        },
        1000,
      ),
    ).toEqual({
      allow: [{ hosts: ['registry.yarnpkg.com'] }, { hosts: ['a.example.com'], ports: [8443] }],
      expires_ms: 1000 + 2 * 3_600_000,
    });
  });

  it('leaves the expiry out when empty', () => {
    expect(
      toGrantBody({ rules: [{ hosts: ['x'], ports: '' }], expiresIn: '', unit: 'days' }, 0),
    ).toEqual({ allow: [{ hosts: ['x'] }] });
  });
});

describe('errorLines', () => {
  it('keeps the field of INVALID_SPEC', () => {
    expect(
      errorLines({
        error: { kind: 'INVALID_SPEC', message: 'no ruleset', field: 'egress.rulesets' },
      }),
    ).toEqual({ message: 'no ruleset (INVALID_SPEC)', field: 'egress.rulesets', issues: [] });
  });

  it('lists kanata issues', () => {
    expect(
      errorLines({
        error: {
          kind: 'EGRESS_INVALID',
          message: 'refused',
          issues: [{ code: 'unknown-reference', message: 'no ruleset', resource: 'clients.m' }],
        },
      }),
    ).toEqual({
      message: 'refused (EGRESS_INVALID)',
      issues: ['unknown-reference no ruleset (clients.m)'],
    });
  });
});
