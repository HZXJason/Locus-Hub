import { createHash } from 'node:crypto';
import { closeSync, constants, fstatSync, lstatSync, openSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import Ajv from 'ajv/dist/2020.js';

export const sha256 = bytes => createHash('sha256').update(bytes).digest('hex');
export const SLUG = /^[a-z][a-z0-9-]{0,38}$/;
export const MAX_CATALOG = 48 * 1024 * 1024;
export const MAX_VERSIONS = 25_000;
export const FILES = new Map([
  ['manifest.json', 32 * 1024],
  ['indicator.locus', 32 * 1024],
  ['README.md', 32 * 1024],
  ['CHANGELOG.md', 32 * 1024],
  ['tests.json', 32 * 1024],
  ['preview.png', 512 * 1024],
]);
export const byVersion = (a, b) => {
  const x = a.version.split('.').map(Number);
  const y = b.version.split('.').map(Number);
  return x[0] - y[0] || x[1] - y[1] || x[2] - y[2];
};
export function ensure(ok, message) {
  if (!ok) throw new Error(message);
}

export function directory(path) {
  ensure(lstatSync(path).isDirectory(), 'Expected a real directory (no symlinks)');
  return path;
}

export function readBounded(path, limit, forbidExec = false) {
  const stat = lstatSync(path);
  ensure(stat.isFile() && stat.nlink === 1, 'Only regular files, no symlinks or hard links');
  ensure(!forbidExec || (stat.mode & 0o111) === 0, 'Remove executable file permissions');
  ensure(stat.size <= limit, 'File exceeds ' + limit + ' bytes');
  const fd = openSync(path, constants.O_RDONLY | (constants.O_NOFOLLOW ?? 0));
  try {
    const opened = fstatSync(fd);
    ensure(opened.ino === stat.ino && opened.dev === stat.dev && opened.size === stat.size, 'File changed while reading');
    const data = readFileSync(fd);
    ensure(data.length === stat.size, 'File changed while reading');
    return data;
  } finally {
    closeSync(fd);
  }
}

export function decode(bytes) {
  try {
    return new TextDecoder('utf-8', { fatal: true, ignoreBOM: true }).decode(bytes);
  } catch {
    throw new Error('Use valid UTF-8');
  }
}

// JSON.parse normally drops duplicate keys, including escaped variants. Never
// sign a file whose interpretation could vary between JSON implementations.
export function parseJSON(text, name) {
  let value;
  try {
    value = JSON.parse(text);
  } catch {
    throw new Error(name + ' must be valid JSON without BOM');
  }
  const keys = [];
  for (const match of text.matchAll(/"(?:[^"\\]|\\.)*"|[{}\[\]]/g)) {
    const token = match[0];
    if (token === '{' || token === '[') {
      keys.push(new Set());
      ensure(keys.length <= 16, name + ' exceeds the JSON depth limit');
    } else if (token === '}' || token === ']') {
      keys.pop();
    } else {
      let next = match.index + token.length;
      while (/\s/.test(text[next])) next++;
      if (text[next] === ':') {
        const key = JSON.parse(token);
        ensure(!keys.at(-1).has(key), name + ' contains a duplicate field');
        keys.at(-1).add(key);
      }
    }
  }
  return value;
}

const ajv = new Ajv({ strict: true, ownProperties: true });
const validators = new Map();
for (const id of ['manifest', 'tests', 'catalog', 'latest', 'reviews', 'approvals', 'engine-report']) {
  const path = new URL('../schemas/' + id + '.schema.json', import.meta.url);
  validators.set(id, ajv.compile(JSON.parse(readFileSync(path, 'utf8'))));
}
export function checkSchema(id, value) {
  const validate = validators.get(id);
  if (validate(value)) return;
  const e = validate.errors[0];
  const info = e.params.allowedValues ?? e.params.allowedValue ?? e.params.unevaluatedProperty;
  const detail = info === undefined ? '' : ' ' + JSON.stringify(info).slice(0, 120);
  throw new Error(id + '.json' + e.instancePath + ' ' + e.message + detail);
}

export function cli(meta, strings, flags, main) {
  if (!process.argv[1] || fileURLToPath(meta.url) !== resolve(process.argv[1])) return;
  try {
    const options = {};
    for (const name of strings) options[name] = { type: 'string' };
    for (const name of flags) options[name] = { type: 'boolean' };
    main(parseArgs({ options }).values);
  } catch (error) {
    const message = String(error.message).replace(/[\r\n]/g, ' ').slice(0, 600);
    console.error('Hub check failed — ' + message);
    process.exitCode = 1;
  }
}
