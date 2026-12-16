// 書式の値から towa への要求の本文を作る。空の欄は送らない (towa の既定に任せる)。
import type { Schemas } from '@/shared/api/client';
import { MiB } from '@/shared/lib/bytes';

export const NAME = /^[a-z0-9][a-z0-9-]{0,62}$/;
export const NAME_ERROR = '1 to 63 of a-z, 0-9 and -, not starting with -';

// towa は大きさを MiB の倍数でしか受けないので、GiB の小数を MiB に丸める。
export const gibToBytes = (gib: number) => Math.round(gib * 1024) * MiB;

export interface ImportValues {
  reference: string;
  name: string;
  user: string;
}

export function toImportBody(v: ImportValues): Schemas['ImageImport'] {
  const body: Schemas['ImageImport'] = { reference: v.reference.trim() };
  if (v.name) body.name = v.name;
  if (v.user.trim()) body.user = v.user.trim();
  return body;
}

export interface TemplateValues {
  name: string;
  // Image か タグのどちらから作るか。
  source: 'image' | 'tag';
  image: string;
  image_tag: string;
  runtime_class: string;
  network: Schemas['MachineNetwork'];
  vcpus: number;
  memory_gib: number;
  disk_gib: number;
}

export function toTemplateBody(v: TemplateValues): Schemas['TemplateCreate'] {
  const body: Schemas['TemplateCreate'] = {
    name: v.name,
    runtime_class: v.runtime_class.trim(),
    network: v.network,
    resources: {
      vcpus: v.vcpus,
      memory_bytes: gibToBytes(v.memory_gib),
      disk_bytes: gibToBytes(v.disk_gib),
    },
  };
  if (v.source === 'image') body.image = v.image;
  else body.image_tag = v.image_tag;
  return body;
}
