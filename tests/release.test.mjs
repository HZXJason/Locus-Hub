import test from 'node:test';
import assert from 'node:assert/strict';
import { generateKeyPairSync } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { assetParts, verifyRelease } from '../tools/verify.mjs';
import { makeFiles, proof, setup, stage } from './helpers.mjs';

test('deterministic signed catalog binds reviewed files, offers an offline bilingual receipt', t => {
  const { run, out, dir, first, publicKey } = setup(t);
  const receipts = join(dir, 'outbox.json');
  const expected = run(1, [proof(first)], {
    receipts, 'web-url': 'http://127.0.0.1:3333/', 'repo-url': 'https://github.com/owner/example',
  });
  const other = join(dir, 'dist-second');
  run(1, [proof(first)], { out: other });
  assert.deepEqual(readFileSync(join(out, 'latest.json')), readFileSync(join(other, 'latest.json')));
  assert.deepEqual(verifyRelease(out, publicKey), expected);
  const confirmation = JSON.parse(readFileSync(receipts)).entries[0];
  assert.equal(confirmation.share, 'http://127.0.0.1:3333/hub/tester/close/');
  assert.equal(confirmation.submissionId, first.manifest.submissionId);
  assert.match(confirmation.installZh, /社区/);
  assert.match(confirmation.install, /Community/);
});

test('new versions need exact engine output, human review and GitHub principal', t => {
  const { run, out, first, root, publicKey } = setup(t);
  assert.throws(() => run(1, []), /approval/);
  assert.throws(() => run(1, [proof(first, { owner: 'other' })]), /identity/);
  assert.throws(() => run(1, [proof(first, { engineDigest: '0'.repeat(64) })]), /differs/);
  assert.throws(() => run(1, [proof(first), proof(first)]), /Duplicate approval/);
  assert.ok(!existsSync(join(out, 'latest.json')));
  run(1);
  const second = stage(root, makeFiles({ id: 'tester/different' }, 'Readout:C+1;\n'));
  assert.throws(() => run(2, [proof(second, { ownerId: '99999' })]), /numeric owner/);
  assert.ok(!existsSync(join(out, 'packages', second.manifest.id)));
  assert.equal(verifyRelease(out, publicKey).sequence, 1);
});

test('immutable versions, ordered releases, retained history and withdrawal via higher sequence', t => {
  const { run, out, first, root, publicKey } = setup(t);
  const before = run(1);
  stage(root, makeFiles({}, 'Readout:O;\n'));
  assert.throws(() => run(2, []), /Immutable/);
  const old = stage(root, makeFiles({ version: '0.9.0' }));
  assert.throws(() => run(2, [proof(old)]), /increase/);
  const second = stage(root, makeFiles({ version: '1.1.0' }, 'Readout:O;\n'));
  const updated = run(2, [proof(second, { featured: true })]);
  assert.equal(updated.items[0].version, '1.1.0');
  assert.equal(updated.items[0].history[0].digest, first.digest);
  assert.equal(updated.items[0].firstPublished, before.items[0].firstPublished);
  assert.throws(() => run(2), /higher sequence/);
  assert.throws(() => run(3, [proof(second, { status: 'delisted', featured: true })]), /featured/);
  const rolled = run(3, [proof(second, { status: 'revoked' })]);
  assert.equal(rolled.items[0].version, first.manifest.version);
  assert.equal(rolled.items[0].history[0].status, 'revoked');
  assert.throws(() => run(4, [proof(second)]), /permanent/);
  rmSync(first.path, { recursive: true });
  const withdrawn = run(4, [proof(first, { status: 'delisted' })]);
  assert.deepEqual(verifyRelease(out, publicKey), withdrawn);
  assert.ok(existsSync(join(out, ...assetParts(rolled.items[0]), 'indicator.locus')));
  assert.equal(withdrawn.items.length, 1);
  assert.equal(withdrawn.items[0].history[0].status, 'delisted');
  assert.throws(() => verifyRelease(out, publicKey, { minimumSequence: 5 }), /rollback/);
});

test('replay of an old pointer cannot bypass the numbered release reservation', t => {
  const { out, run, first, publicKey } = setup(t);
  run(1);
  const old = readFileSync(join(out, 'latest.json'));
  run(2, [proof(first, { featured: true })]);
  writeFileSync(join(out, 'latest.json'), old);
  assert.throws(() => run(3), /interrupted/);
  assert.throws(() => run(2), /immutable/);
  run(2, [proof(first, { featured: true })]);
  assert.equal(verifyRelease(out, publicKey).sequence, 2);
});

test('tampered catalog, signer, pointer and assets fail verification without partial release', t => {
  const { out, run, publicKey } = setup(t);
  const { items: [item] } = run(1);
  assert.throws(() => verifyRelease(out, generateKeyPairSync('ed25519').publicKey), /signature/);
  const ptr = join(out, 'latest.json'), raw = readFileSync(ptr), head = JSON.parse(raw);
  writeFileSync(ptr, JSON.stringify({ ...head, sequence: 9 }));
  assert.throws(() => verifyRelease(out, publicKey), /signature/);
  writeFileSync(ptr, raw);
  const file = join(out, 'catalogs', head.catalogSha256 + '.json');
  const saved = readFileSync(file);
  writeFileSync(file, '[]');
  assert.throws(() => verifyRelease(out, publicKey), /checksum/);
  writeFileSync(file, saved);
  writeFileSync(join(out, ...assetParts(item), 'indicator.locus'), 'Readout:0;\n');
  assert.throws(() => verifyRelease(out, publicKey), /sourceSha256/);
  assert.throws(() => run(2), /sourceSha256/);
  assert.equal(verifyRelease(out, publicKey, { assets: false }).sequence, 1);
  assert.deepEqual(readFileSync(ptr), raw);
});

test('interrupted writes preserve prior pointer and refuse to overwrite stale immutable bytes', t => {
  const { out, run, root, publicKey } = setup(t);
  run(1);
  const next = stage(root, makeFiles({ version: '1.0.1' }));
  const path = join(out, ...assetParts({ ...next.manifest, digest: next.digest }));
  mkdirSync(path, { recursive: true });
  const partial = join(path, 'README.md');
  writeFileSync(partial, 'modified');
  assert.throws(() => run(2, [proof(next)]), /immutable/);
  assert.equal(verifyRelease(out, publicKey).sequence, 1);
  rmSync(partial);
  run(2, [proof(next)]);
  assert.equal(verifyRelease(out, publicKey).items[0].version, '1.0.1');
});
