import assert from 'node:assert/strict';
import test from 'node:test';
import { approve } from '../tools/approve.mjs';
import { issueStatement } from '../tools/import-review.mjs';
import { makeFiles, setup, stage } from './helpers.mjs';

test('independent decisions join the exact staged bytes to every passed engine check', t => {
  const { root, first } = setup(t);
  const second = stage(root, makeFiles({ id: 'artist/close' }, 'Readout:O;\n'));
  const entries = [first, second].map(({ manifest: m, digest }, i) => ({
    id: m.id, version: m.version, digest, owner: m.author.github, ownerId: String(i + 1),
    reviewer: 'test', approved: true, rightsChecked: true, reference: 'fixture',
    verifiedVia: 'local_fixture', featured: false,
  }));
  const reports = entries.map(({ id, version, digest }) => ({
    schema: 1, id, version, digest, engineDigest: digest, passed: true, checks: 1,
    fixture: 'wave-v1', prefixes: [64, 96, 128, 255], confirmedBars: 256,
    usage: { operations: 1, stateBytes: 400, warmup: 0 },
  }));
  const data = { root, decisions: { schema: 1, entries }, reports, fixtures: true };
  const ledger = approve(data);
  assert.deepEqual(ledger.entries.map(e => e.ownerId), ['1', '2']);
  assert.throws(() => approve({ ...data, fixtures: false }), /mix/);
  assert.throws(() => issueStatement({ ledger, head: 'a'.repeat(40), importerId: '123', repository: 'a/b' }),
    /verified decisions/);
  for (const patch of [{ passed: false }, { checks: 0 }, { confirmedBars: 255 }, { prefixes: [64] },
    { usage: { ...reports[0].usage, operations: 513 } }, { extra: 'unreviewed' }]) {
    assert.throws(() => approve({ ...data, reports: [reports[0], { ...reports[1], ...patch }] }), /engine-report/);
  }
  for (const patch of [{ engineDigest: '0'.repeat(64) }, { version: '9.0.0' }]) {
    assert.throws(() => approve({ ...data, reports: [reports[0], { ...reports[1], ...patch }] }), /Re-run/);
  }
  for (const field of [{ approved: false }, { rightsChecked: false }, { owner: 'fake' }, { ownerId: 'abc' }]) {
    assert.throws(() => approve({ ...data, decisions: { schema: 1, entries: [entries[0], { ...entries[1], ...field }] } }));
  }
  stage(root, makeFiles({ id: 'artist/close' }, 'Readout:H;\n'));
  assert.throws(() => approve(data), /mismatches/);
});
