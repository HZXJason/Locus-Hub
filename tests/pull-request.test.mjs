import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { chmodSync, mkdirSync, existsSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { devNull } from 'node:os';
import { generateKeyPairSync } from 'node:crypto';
import { issueStatement } from '../tools/import-review.mjs';
import { checkPR } from '../tools/check-pr.mjs';
import { makeFiles, stage, temp } from './helpers.mjs';

test('read PR data from Git without checking out a candidate or executing its tools', t => {
  const root = temp(t);
  const git = (...args) => execFileSync('git', [
    '-c', 'user.name=Fixture', '-c', 'user.email=test@example.invalid',
    '-c', 'core.autocrlf=false', '-c', 'core.hooksPath=' + devNull,
    ...args,
  ], { cwd: root, encoding: 'utf8', env: {
    ...process.env, GIT_CONFIG_GLOBAL: devNull, GIT_CONFIG_NOSYSTEM: '1',
  } }).trim();

  git('init', '--quiet', '-b', 'main');
  const original = makeFiles();
  const { path } = stage(root, original);
  git('add', 'indicators');
  git('commit', '-q', '-m', 'Disposable synthetic base');
  const base = git('rev-parse', 'HEAD');
  function candidate(files, extras = () => {}) {
    stage(root, files);
    extras();
    git('add', '.');
    const head = git('commit-tree', git('write-tree'), '-p', base, '-m', 'Disposable review');
    const foreign = join(root, 'unexpected.mjs');
    if (existsSync(foreign)) rmSync(foreign);
    chmodSync(join(path, 'indicator.locus'), 0o644);
    stage(root, original);
    return { root, base, head, actor: 'TeSter', ownerId: '123' };
  }
  const files = makeFiles({ version: '1.1.0' });
  const docsOnly = candidate(original, () => writeFileSync(join(root, 'unexpected.mjs'), 'throw Error("never execute")'));
  assert.throws(() => checkPR(docsOnly), /only files/);
  assert.deepEqual(checkPR({ ...docsOnly, allowNoIndicators: true }), []);
  const mixed = candidate(files, () => writeFileSync(join(root, 'unexpected.mjs'), 'throw Error("never execute")'));
  assert.throws(() => checkPR({ ...mixed, allowNoIndicators: true }), /only files/);
  const valid = candidate(files);
  const [approval] = checkPR(valid);
  assert.equal(approval.owner, 'tester');
  const repository = 'sample/catalog', importerId = '234';
  const keys = generateKeyPairSync('ed25519');
  const privateKey = keys.privateKey.export({ type: 'pkcs8', format: 'pem' });
  const publicKey = keys.publicKey.export({ type: 'spki', format: 'pem' });
  const sign = entries => issueStatement({ ledger: { entries }, head: valid.head, importerId, repository, privateKey });
  const body = sign([approval]);
  const delegated = { ...valid, actor: 'custodian', ownerId: importerId };
  const via = patch => checkPR({ ...delegated, channel: { body, publicKey, importerId, repository, ...patch } });
  assert.equal(via({})[0].ownerId, '123');
  assert.throws(() => checkPR(delegated), /only files/);
  assert.throws(() => via({ body: body.slice(0, -5) }), /Invalid signed/);
  assert.throws(() => via({ repository: 'other/repo' }), /different/);
  assert.throws(() => via({ importerId: '456' }), /only files/);
  assert.throws(() => via({ body: sign([{ ...approval, digest: '0'.repeat(64) }]) }), /signed approval/);
  assert.throws(() => checkPR({ ...delegated, head: base, channel: { body, publicKey, importerId, repository } }), /different/);
  assert.throws(() => checkPR({ ...valid, actor: 'another' }), /only files/);
  assert.throws(() => checkPR(candidate(makeFiles())), /Bump/);
  assert.throws(() => checkPR(candidate(files, () => {
    writeFileSync(join(root, 'unexpected.mjs'), 'throw new Error("never execute")');
  })), /only files/);
  if (process.platform !== 'win32') {
    assert.throws(() => checkPR(candidate(files, () => {
      chmodSync(join(path, 'indicator.locus'), 0o755);
    })), /non-executable/);
  }
  const policy = candidate(original, () => {
    mkdirSync(join(root, '.github', 'workflows'), { recursive: true });
    writeFileSync(join(root, '.github', 'workflows', 'example.yml'), 'name: demo');
  });
  assert.throws(() => checkPR({ ...policy, allowNoIndicators: true }), /repository owner/);
  assert.deepEqual(checkPR({ ...policy, ownerId: '39218402', allowNoIndicators: true }), []);
  assert.equal(git('rev-parse', 'HEAD'), base);
});
