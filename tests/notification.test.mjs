import test from 'node:test';
import assert from 'node:assert/strict';
import { confirmation } from '../tools/notify.mjs';
import { setup } from './helpers.mjs';

test('acceptance text requires an identical merged package, numeric identity and active status', t => {
  const { run, first } = setup(t);
  const [release] = run(1).items;
  const pr = { merged: true, base: { ref: 'main' }, user: { login: 'Tester', id: 1000 } };
  const args = { release, pr, files: first.files, web: 'https://example.org', comments: [] };
  const body = confirmation(args);
  assert.match(body, /https:\/\/example\.org\/hub\/tester\/close\//);
  assert.match(body, /技术指标/);
  assert.match(body, /Community/);
  assert.equal(confirmation({ ...args, comments: [{ body, user: { login: 'github-actions[bot]' } }] }), null);
  assert.equal(confirmation({ ...args, comments: [{ body, user: { login: 'stranger' } }] }), body);
  for (const patch of [
    { release: { ...release, status: 'revoked' } },
    { pr: { ...pr, merged: false } },
    { pr: { ...pr, user: { login: 'tester', id: 1001 } } },
    { files: { ...first.files, 'README.md': 'different' } },
    { web: 'http://example.org' },
  ]) assert.throws(() => confirmation({ ...args, ...patch }));
});
