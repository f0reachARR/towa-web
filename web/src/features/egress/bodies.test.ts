import { describe, expect, it } from 'vitest';

import {
  type CredentialValues,
  NAME,
  allSlots,
  parseResourceBody,
  safeHttpUrl,
  slotFields,
  templateText,
  toCredentialBody,
  toLoginBody,
} from './bodies';

const base: CredentialValues = {
  mode: 'held',
  slot: ' github.token ',
  description: '',
  owner: '',
  project: '',
  source: '',
  ref: '',
  shape: 'value',
  value: 's3cret',
  fields: [{ name: 'access_token', value: 'a' }],
};

describe('toCredentialBody', () => {
  it('sends a held value with only the fields set', () => {
    expect(toCredentialBody(base)).toEqual({ slot: 'github.token', value: 's3cret' });
  });

  it('sends fields instead of a value for a slot with fields', () => {
    const body = toCredentialBody({
      ...base,
      shape: 'fields',
      project: 'prj_1',
      description: ' team ',
      fields: [
        { name: 'access_token', value: 'a' },
        { name: ' refresh_token ', value: 'r' },
        { name: '', value: 'ignored' },
      ],
    });
    expect(body).toEqual({
      slot: 'github.token',
      project: 'prj_1',
      description: 'team',
      fields: { access_token: 'a', refresh_token: 'r' },
    });
  });

  it('sends a ref with owner, source and ref and no value', () => {
    expect(
      toCredentialBody({ ...base, mode: 'ref', owner: 'bob', source: 'env', ref: 'GH_TOKEN' }),
    ).toEqual({ slot: 'github.token', owner: 'bob', source: 'env', ref: 'GH_TOKEN' });
  });
});

describe('parseResourceBody', () => {
  it('accepts a JSON object', () => {
    expect(parseResourceBody('{"type":"env"}')).toEqual({ body: { type: 'env' } });
  });

  it('refuses what is not an object', () => {
    expect(parseResourceBody('[1]').error).toBeDefined();
    expect(parseResourceBody('null').error).toBeDefined();
    expect(parseResourceBody('{').error).toBe('Not valid JSON');
  });

  it('gives templates that parse as objects', () => {
    for (const kind of ['profiles', 'rulesets', 'secret-sources'] as const) {
      expect(parseResourceBody(templateText(kind)).body).toBeDefined();
    }
  });
});

describe('slots', () => {
  const rulesets = [
    {
      name: 'claude',
      body: {
        slots: {
          session: { fields: { access_token: {}, refresh_token: {} } },
          key: { placeholder: 'k_{id}' },
        },
      },
    },
    { name: 'broken', body: null },
  ];

  it('lists every slot', () => {
    expect(allSlots(rulesets)).toEqual(['claude.session', 'claude.key']);
  });

  it('reads the fields of a slot', () => {
    expect(slotFields(rulesets, 'claude.session')).toEqual(['access_token', 'refresh_token']);
    expect(slotFields(rulesets, 'claude.key')).toBeUndefined();
    expect(slotFields(rulesets, 'nope.x')).toBeUndefined();
    expect(slotFields(rulesets, 'claude')).toBeUndefined();
  });
});

describe('toLoginBody', () => {
  it('shares a new credential with a project', () => {
    expect(
      toLoginBody({
        app: 'gh',
        mode: 'new',
        project: 'prj_1',
        credential: 'crd_x',
        description: '',
      }),
    ).toEqual({ app: 'gh', project: 'prj_1' });
  });

  it('redoes a credential without a project', () => {
    expect(
      toLoginBody({
        app: 'gh',
        mode: 'redo',
        project: 'prj_1',
        credential: 'crd_x',
        description: ' d ',
      }),
    ).toEqual({ app: 'gh', credential: 'crd_x', description: 'd' });
  });
});

describe('safeHttpUrl', () => {
  it('links only http and https', () => {
    expect(safeHttpUrl('https://github.com/login/device')).toBe('https://github.com/login/device');
    expect(safeHttpUrl('javascript:alert(1)')).toBeUndefined();
    expect(safeHttpUrl('not a url')).toBeUndefined();
    expect(safeHttpUrl(null)).toBeUndefined();
  });
});

describe('NAME', () => {
  it('follows towa names', () => {
    expect(NAME.test('a2-web')).toBe(true);
    expect(NAME.test('-a')).toBe(false);
    expect(NAME.test('a_b')).toBe(false);
    expect(NAME.test('A')).toBe(false);
  });
});
