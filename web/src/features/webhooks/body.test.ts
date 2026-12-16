import { describe, expect, it } from 'vitest';

import {
  type Webhook,
  kindSuggestions,
  toCreateWebhookBody,
  toUpdateWebhookBody,
  validUrl,
} from './body';

const hook: Webhook = {
  id: 'whk_1',
  project: 'prj_1',
  url: 'https://example.com/hook',
  kinds: ['machine.*'],
  description: 'ci',
  enabled: true,
  cursor: 0,
  attempts: 0,
  failing_since_ms: null,
  last_error: null,
  next_ms: 0,
  created_ms: 0,
};

const values = {
  url: hook.url,
  kinds: hook.kinds,
  description: hook.description,
  enabled: hook.enabled,
};

describe('toUpdateWebhookBody', () => {
  it('sends nothing when nothing changed', () => {
    expect(toUpdateWebhookBody(hook, values)).toEqual({});
  });

  it('sends only what changed, and [] for every kind', () => {
    expect(toUpdateWebhookBody(hook, { ...values, kinds: [] })).toEqual({ kinds: [] });
    expect(toUpdateWebhookBody(hook, { ...values, enabled: false })).toEqual({ enabled: false });
    expect(
      toUpdateWebhookBody(hook, { ...values, url: ' https://example.org/x ', description: '' }),
    ).toEqual({ url: 'https://example.org/x', description: '' });
  });
});

describe('toCreateWebhookBody', () => {
  it('leaves out empty kinds and description', () => {
    expect(
      toCreateWebhookBody({ url: 'https://a.example', kinds: [], description: ' ', enabled: true }),
    ).toEqual({ url: 'https://a.example' });
  });
});

describe('kindSuggestions', () => {
  it('adds prefixes that match more than one kind', () => {
    const s = kindSuggestions([
      'machine.created',
      'machine.egress_denied',
      'machine.egress_changed',
      'node.created',
    ]);
    expect(s).toContain('machine.*');
    expect(s).toContain('machine.egress_*');
    expect(s).not.toContain('node.*');
    expect(s.slice(-4)).toEqual([
      'machine.created',
      'machine.egress_denied',
      'machine.egress_changed',
      'node.created',
    ]);
  });
});

describe('validUrl', () => {
  it('takes http and https only', () => {
    expect(validUrl('https://a.example/x')).toBeNull();
    expect(validUrl('ftp://a.example')).not.toBeNull();
    expect(validUrl('nope')).not.toBeNull();
  });
});
