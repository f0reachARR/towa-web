import { describe, expect, it } from 'vitest';

import { egressStatus, validEndpoint } from './status';

const e = { version: 2, applied_version: 2, error: null, latest_version: 2 };

describe('egressStatus', () => {
  it('compares the three versions', () => {
    expect(egressStatus(null).label).toBe('no report');
    expect(egressStatus(e).label).toBe('in sync');
    expect(egressStatus({ ...e, latest_version: 3 }).label).toBe('behind');
    expect(egressStatus({ ...e, applied_version: 1 }).label).toBe('applying');
    expect(egressStatus({ ...e, applied_version: 1, error: 'bad' })).toEqual({
      label: 'failed',
      color: 'red',
      detail: 'bad',
    });
  });
});

describe('validEndpoint', () => {
  it('takes http and https URLs', () => {
    expect(validEndpoint('http://10.0.0.2:7440')).toBeNull();
    expect(validEndpoint('10.0.0.2:7440')).not.toBeNull();
  });
});
