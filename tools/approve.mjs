// Join independently obtained private reviewer decisions to the exact
// candidate bytes and isolated engine reports. Never use PR-supplied evidence.
import { readFileSync, writeFileSync } from 'node:fs';
import { resolve, sep } from 'node:path';
import { checkSchema, cli, decode, ensure, parseJSON, readBounded } from './common.mjs';
import { issueStatement } from './import-review.mjs';
import { packages } from './validate.mjs';

export function approve({ root, decisions, reports, fixtures = false }) {
  checkSchema('reviews', decisions);
  for (const row of reports) checkSchema('engine-report', row);
  const staged = new Map();
  for (const { manifest, tests, digest } of packages(root)) {
    staged.set(manifest.id, { manifest, digest, checks: tests.checks.length });
  }
  const runs = new Map(reports.map(r => [r.id, r]));
  ensure(runs.size === reports.length, 'Duplicate engine reports');
  const entries = decisions.entries.map(d => {
    const { id, version, digest, owner, ownerId, reviewer, featured, verifiedVia } = d;
    ensure((verifiedVia === 'local_fixture') === fixtures, 'Do not mix test and verified identities');
    const pkg = staged.get(id), run = runs.get(id);
    ensure(pkg && owner === pkg.manifest.author.github && digest === pkg.digest && version === pkg.manifest.version,
      'Decision mismatches staged author, version or digest for ' + id);
    ensure(run?.passed === true && run.digest === digest && run.engineDigest === digest &&
      run.version === version && run.checks === pkg.checks,
      'Re-run isolated numeric verification for the exact reviewed package ' + id);
    runs.delete(id);
    return { id, version, digest, owner, ownerId, reviewer, featured, engineDigest: run.engineDigest,
      status: 'active', replacement: null };
  });
  ensure(!runs.size, 'Remove unmatched reports or complete their human review');
  const ledger = { schema: 1, ...(fixtures ? { localFixture: true } : {}), entries };
  checkSchema('approvals', ledger);
  return ledger;
}

cli(import.meta, ['root', 'engine', 'reviews', 'out', 'head', 'importer-id', 'repository', 'import-key', 'statement'],
  ['local-fixture'], args => {
    const { root = '.', engine, reviews, out, head, repository, statement } = args;
    ensure(engine && reviews && out, 'Supply --engine REPORT.ndjson --reviews PRIVATE.json --out NEW_LEDGER.json');
    const importKey = args['import-key'];
    for (const file of [engine, reviews, out, importKey, statement].filter(Boolean)) {
      ensure(!resolve(file).startsWith(resolve(root) + sep), 'Keep review evidence and keys outside the candidate tree');
    }
    const decisions = parseJSON(decode(readBounded(reviews, 16 * 1024 * 1024)), 'review decisions');
    const reports = decode(readBounded(engine, 32 * 1024 * 1024)).trim().split(/\r?\n/)
      .map(line => parseJSON(line, 'engine report'));
    const ledger = approve({ root, decisions, reports, fixtures: Boolean(args['local-fixture']) });
    if (statement || importKey || head || repository || args['importer-id']) {
      ensure(importKey && statement, 'A signed import needs --import-key and --statement');
      const line = issueStatement({ ledger, head, repository, importerId: args['importer-id'],
        privateKey: readFileSync(importKey) });
      writeFileSync(statement, line + '\n', { flag: 'wx' });
    }
    writeFileSync(out, JSON.stringify(ledger, null, 2) + '\n', { flag: 'wx', mode: 0o600 });
    console.log('Bound ' + ledger.entries.length + ' decisions to reviewed engine results');
  });
