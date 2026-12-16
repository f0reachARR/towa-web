import { describe, expect, it } from 'vitest';

import { describeDestination, errorInfo } from './errors';

describe('errorInfo', () => {
  it('reads kanata issues from EGRESS_INVALID', () => {
    const info = errorInfo({
      error: {
        kind: 'EGRESS_INVALID',
        message: "kanata's validation refused the egress configuration",
        issues: [
          { code: 'unknown-reference', message: 'no ruleset named "nope"', resource: 'profiles.x' },
          'odd',
        ],
        node: 'n1',
      },
    });
    expect(info.kind).toBe('EGRESS_INVALID');
    expect(info.node).toBe('n1');
    expect(info.issues).toEqual([
      {
        code: 'unknown-reference',
        message: 'no ruleset named "nope"',
        resource: 'profiles.x',
        rule: undefined,
        related_rule: undefined,
        clients: undefined,
      },
    ]);
    expect(info.message).toContain('(EGRESS_INVALID)');
  });

  it('reads the added destinations from REACH_GROWTH', () => {
    const info = errorInfo({
      error: {
        kind: 'REACH_GROWTH',
        message: 'secrets would reach more destinations',
        reach_growth: [
          {
            client: 'mch_1',
            secret: 'crd_1',
            added: [
              { via: 'inject', rule: 'web/inject/0', hosts: ['a.example.com'], ports: [443] },
            ],
          },
        ],
      },
    });
    expect(info.reachGrowth).toHaveLength(1);
    expect(info.reachGrowth[0].added[0].hosts).toEqual(['a.example.com']);
  });

  it('copes with errors that are not towa bodies', () => {
    expect(errorInfo(new Error('boom'))).toMatchObject({
      message: 'boom',
      issues: [],
      reachGrowth: [],
    });
  });
});

describe('describeDestination', () => {
  it('puts hosts, ports, methods and paths on one line', () => {
    expect(
      describeDestination({
        hosts: ['api.example.com'],
        ports: [443],
        methods: ['GET'],
        paths: ['/v1/**'],
        plaintext: true,
      }),
    ).toBe('api.example.com:443 GET /v1/** (also plain HTTP)');
  });
});
