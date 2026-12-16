// API の型を作る (`pnpm api`)。towa の docs/openapi.yaml のパスを `/api` の下に移し、towa-web
// (BFF) が自分で答えるパス (bff.yaml) を足して openapi.json に書き、そこから型を作る。
// towa のチェックアウトの場所は TOWA_REPO で変えられる (既定は隣の ../towa)。
import { execFileSync } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

import { parse } from 'yaml';

const web = join(dirname(fileURLToPath(import.meta.url)), '..');
const towa = process.env.TOWA_REPO ?? join(web, '..', '..', 'towa');
const spec = parse(readFileSync(join(towa, 'docs', 'openapi.yaml'), 'utf8'));
const bff = parse(readFileSync(join(web, 'bff.yaml'), 'utf8'));

const paths = {};
for (const [path, item] of Object.entries(spec.paths)) {
  paths[`/api${path}`] = item;
}
for (const [path, item] of Object.entries(bff.paths)) {
  if (paths[path]) throw new Error(`${path} is in both towa's spec and bff.yaml`);
  paths[path] = item;
}
for (const [name, schema] of Object.entries(bff.components?.schemas ?? {})) {
  if (spec.components.schemas[name]) throw new Error(`schema ${name} is in both specs`);
  spec.components.schemas[name] = schema;
}
// ブラウザは cookie で BFF を呼ぶ。towa の Bearer の指定は外す。
delete spec.security;
delete spec.servers;
const out = { ...spec, paths };
writeFileSync(join(web, 'openapi.json'), `${JSON.stringify(out, null, 2)}\n`);
execFileSync(
  join(web, 'node_modules', '.bin', 'openapi-typescript'),
  ['openapi.json', '-o', 'src/shared/api/schema.ts', '--enum-values'],
  { cwd: web, stdio: 'inherit' },
);
