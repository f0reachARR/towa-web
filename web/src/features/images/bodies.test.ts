import { describe, expect, it } from 'vitest';

import { MiB } from '@/shared/lib/bytes';

import { type TemplateValues, gibToBytes, toImportBody, toTemplateBody } from './bodies';

describe('toImportBody', () => {
  it('sends only the fields set, trimmed', () => {
    expect(
      toImportBody({ reference: ' docker.io/library/alpine:3 ', name: '', user: ' ' }),
    ).toEqual({ reference: 'docker.io/library/alpine:3' });
    expect(toImportBody({ reference: 'r', name: 'alp', user: 'root' })).toEqual({
      reference: 'r',
      name: 'alp',
      user: 'root',
    });
  });
});

describe('gibToBytes', () => {
  it('rounds to whole MiB as towa requires', () => {
    expect(gibToBytes(0.33) % MiB).toBe(0);
    expect(gibToBytes(0.5)).toBe(512 * MiB);
  });
});

describe('toTemplateBody', () => {
  const base: TemplateValues = {
    name: 'small',
    source: 'image',
    image: 'img_1',
    image_tag: 'stable',
    runtime_class: ' gvisor ',
    network: 'none',
    vcpus: 1,
    memory_gib: 0.5,
    disk_gib: 2,
  };

  it('points at the image only', () => {
    expect(toTemplateBody(base)).toEqual({
      name: 'small',
      runtime_class: 'gvisor',
      network: 'none',
      image: 'img_1',
      resources: { vcpus: 1, memory_bytes: 512 * MiB, disk_bytes: 2048 * MiB },
    });
  });

  it('points at the tag only', () => {
    const body = toTemplateBody({ ...base, source: 'tag' });
    expect(body.image_tag).toBe('stable');
    expect(body).not.toHaveProperty('image');
  });
});
