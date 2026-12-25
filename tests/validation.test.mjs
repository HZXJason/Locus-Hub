import test from 'node:test';
import assert from 'node:assert/strict';
import { chmodSync, linkSync, mkdirSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { crc32, deflateSync } from 'node:zlib';
import { sha256 } from '../tools/common.mjs';
import { unpack } from '../tools/unpack.mjs';
import { packages, readPackage, validatePackage } from '../tools/validate.mjs';
import { wave } from '../tools/wave.mjs';
import { makeFiles, stage, temp } from './helpers.mjs';

test('canonical package hash covers sorted exact bytes and editor import preserves all files', t => {
  const files = makeFiles();
  const expected = sha256(JSON.stringify(Object.keys(files).sort().map(n => [n, sha256(files[n])])));
  const pkg = validatePackage(Object.fromEntries(Object.entries(files).reverse()));
  assert.equal(pkg.digest, expected);
  assert.notEqual(validatePackage({ ...files, 'README.md': 'x' }).digest, expected);
  const dir = join(temp(t), 'stage');
  const raw = Buffer.from(JSON.stringify({ files }));
  assert.equal(unpack(raw, dir).digest, expected);
  assert.equal([...packages(dir)][0].digest, expected);
  assert.throws(() => unpack(raw, dir), /EEXIST/);
  assert.throws(() => unpack(Buffer.from(JSON.stringify({ files, secret: 'private' })), dir), /only files/);
});

test('manifest refuses editorial fields, stale digests, wrong names and unsupported capabilities', () => {
  for (const patch of [
    { featured: true }, { status: 'active' }, { ownerId: '123' }, { rights: false }, { license: '' },
    { updated: '2026-02-31' }, { origin: 'derivative' }, { dependencies: ['self'] }, { tags: [''] },
    { sourceUrl: 'https://example.invalid/path?ref=abc' }, { sourceUrl: 'https://127.0.0.1/local' },
    { sourceSha256: '0'.repeat(64) }, { previewSha256: '0'.repeat(64) }, { version: '01.1.0' },
    { author: { github: 'someone', name: 'A', homepage: 'https://github.com/someone' } },
    { submissionId: 'static' }, { id: 'tester/../x' }, { id: 'tester/nul' }, { outputs: [] },
    { language: 2 }, { capabilities: ['filesystem'] }, { summary: { en: 'No translation' } },
  ]) assert.throws(() => validatePackage(makeFiles(patch)), 'Allowed ' + JSON.stringify(patch));
  validatePackage(makeFiles({ origin: 'derivative', sourceUrl: 'https://example.org/original' }));
});

test('reject ambiguous JSON, malware-shaped text, unsafe paths and oversized or non-canonical data', () => {
  const files = makeFiles();
  for (const patch of [
    { 'manifest.json': files['manifest.json'].replace('{', '{"sc\\u0068ema":1,') },
    { 'tests.json': files['tests.json'].replace('readout', 'unknown') },
    { 'manifest.json': '['.repeat(20) + ']'.repeat(20) },
    { 'README.md': '\u202econfusable' }, { 'README.md': '<b>bold</b>' },
    { 'README.md': '![remote](image)' }, { 'README.md': 'See https://example.org/' },
    { 'README.md': '123456789' + ':' + 'a'.repeat(35) }, { 'README.md': '?key=' + 'demo' },
    { 'CHANGELOG.md': 'access_token=' + 'demo' }, { 'README.md': 'api_secret = demo' },
    { 'README.md': 'referral code' }, { 'README.md': 'email@example.invalid' },
    { 'README.md': ['', 'home', 'sample', 'file'].join('/') }, { 'CHANGELOG.md': 'a'.repeat(32769) },
    { 'README.md': ['api_key', 'example'].join(' = ') }, { 'tests.json': '\ufeff{}' },
    { 'preview.png': 'not a png' }, { 'README.md': 'abc\r\n' },
    { '../indicator.locus': 'x' }, { 'run.cmd': 'x' }, { 'review.js': 'x' }, { '.env': 'x' },
  ]) assert.throws(() => validatePackage({ ...files, ...patch }));
  for (const source of ['//@version=6\n', 'x:REQUEST("","D",C);', 'import x;', '#!/example', 'eval("x")']) {
    assert.throws(() => validatePackage(makeFiles({}, source)));
  }
});

test('ignore prose in comments without hiding credentials, embedded markup or calls in code', () => {
  for (const comment of [
    '{ key=span }', '{ EMA breakout strategy. Does this require volume? }', '// strategy. Example python import notes',
    '/* REQUEST() example */', '# alertcondition() example',
  ]) validatePackage(makeFiles({}, comment + '\nBand:C;'));
  for (const source of [
    'Band:C;{api_secret=test}', 'Band:C; // https://example.org/', 'Band:C;/* <script> */',
    'Band:REQUEST{comment}("","D",C);', 'Name:INPUT("/*"); Bad:REQUEST(C);',
    '#fff; X:REQUEST(C);', '/* unfinished', '// @version=6\nBand:C;',
  ]) assert.throws(() => validatePackage(makeFiles({}, source)), source);
});

test('directory boundaries, file modes, duplicate sources and identity mismatches', t => {
  const dir = temp(t);
  const { path } = stage(dir);
  const src = join(path, 'indicator.locus');
  const copy = join(dir, 'outside');
  writeFileSync(copy, readFileSync(src));
  chmodSync(src, 0o755);
  assert.throws(() => readPackage(path), /executable/);
  rmSync(src);
  linkSync(copy, src);
  assert.throws(() => readPackage(path), /regular/);
  rmSync(src);
  symlinkSync(copy, src);
  assert.throws(() => readPackage(path), /regular/);
  rmSync(src);
  stage(dir);
  const duplicate = stage(dir, makeFiles({ id: 'tester/second' }));
  assert.throws(() => [...packages(dir)], /Duplicate source/);
  writeFileSync(join(duplicate.path, 'manifest.json'), makeFiles()['manifest.json']);
  assert.throws(() => [...packages(dir)], /directory/);
  rmSync(duplicate.path, { recursive: true });
  mkdirSync(join(dir, 'empty'));
  symlinkSync(join(dir, 'empty'), join(dir, 'indicators', 'another'), 'dir');
  assert.throws(() => [...packages(dir)], /symlinks/);
});

function png({ width = 1, metadata = false, raster = [0, 20, 30, 40] } = {}) {
  function chunk(name, data) {
    const out = Buffer.alloc(12 + data.length);
    out.writeUInt32BE(data.length);
    out.write(name, 4);
    data.copy(out, 8);
    out.writeUInt32BE(crc32(out.subarray(4, -4)), out.length - 4);
    return out;
  }
  const header = Buffer.alloc(13);
  header.writeUInt32BE(width);
  header.writeUInt32BE(1, 4);
  header[8] = 8;
  header[9] = 2;
  return Buffer.concat([
    Buffer.from('89504e470d0a1a0a', 'hex'), chunk('IHDR', header),
    ...(metadata ? [chunk('tEXt', Buffer.from('omit'))] : []),
    chunk('IDAT', deflateSync(Buffer.from(raster))), chunk('IEND', Buffer.alloc(0)),
  ]);
}

test('PNG validates dimensions, metadata, CRCs, raster limits, filters, and trailing bytes', () => {
  const valid = png();
  const files = makeFiles({}, undefined, valid);
  const pkg = validatePackage(files);
  assert.equal(pkg.manifest.previewSha256, sha256(valid));
  const corrupt = Buffer.from(valid);
  corrupt[25] ^= 1;
  for (const bad of [corrupt, png({ width: 2000 }), png({ metadata: true }), png({ raster: [5, 1, 2, 3] }),
    png({ raster: Buffer.alloc(2 ** 20) }), Buffer.concat([valid, Buffer.from('zip')])]) {
    assert.throws(() => validatePackage(makeFiles({}, undefined, bad)));
  }
});

test('wave-v1 contains a deterministic zero-volume plateau aligned to UTC minutes', () => {
  const rows = wave();
  assert.equal(rows.length, 256);
  assert.equal(rows[0].close, 107.78);
  assert.ok(rows.slice(64, 96).every(r => r.high === r.low && r.close === rows[63].close && r.volume === 0));
  assert.equal(rows[255].time - rows[0].time, 255 * 60_000);
});
