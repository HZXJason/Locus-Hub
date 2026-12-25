import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { cli, decode, ensure, parseJSON, readBounded } from './common.mjs';
import { bytesOf, validatePackage } from './validate.mjs';

// Import an editor export into a fresh directory. This intentionally has no
// update-in-place mode and does not confer ownership or publication rights.
export function unpack(bytes, out) {
  ensure(bytes.length <= 1536 * 1024, 'Export exceeds the package limit');
  const bundle = parseJSON(decode(bytes), 'submission');
  ensure(bundle && Object.hasOwn(bundle, 'files') && Object.keys(bundle).length === 1,
    'Use an editor export containing only files');
  const { manifest, files, digest } = validatePackage(bundle.files);
  mkdirSync(out, { mode: 0o700 });
  const path = join(out, 'indicators', ...manifest.id.split('/'));
  mkdirSync(path, { recursive: true });
  for (const [name, value] of Object.entries(files)) {
    writeFileSync(join(path, name), bytesOf(name, value), { flag: 'wx' });
  }
  return { id: manifest.id, version: manifest.version, digest };
}

cli(import.meta, ['file', 'out'], [], args => {
  ensure(args.file && args.out, 'Supply --file EXPORT.json --out NEW_DIRECTORY');
  console.log(JSON.stringify(unpack(readBounded(args.file, 1536 * 1024), args.out)));
});
