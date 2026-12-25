// Read candidate objects from Git as data. Never check out a contributor's
// repository, read its package manager config or import modules from it.
import { execFileSync } from 'node:child_process';
import { verifyStatement } from './import-review.mjs';
import { byVersion, cli, decode, ensure, FILES, readBounded } from './common.mjs';
import { checkSlug, packages, validatePackage } from './validate.mjs';

const oid = /^(?:[0-9a-f]{40}|[0-9a-f]{64})$/;
const safeOid = value => ensure(oid.test(value), 'Expected a full commit ID');

export function checkPR({ root = '.', base, head, actor, ownerId, channel, allowNoIndicators = false }) {
  safeOid(base);
  safeOid(head);
  const git = (...args) => execFileSync('git', ['--no-replace-objects', ...args],
    { cwd: root, maxBuffer: 1024 * 1024, timeout: 15_000 });
  ensure(git('rev-parse', 'HEAD').toString().trim() === base, 'Run from the trusted base commit');
  const changed = decode(git('diff-tree', '--no-commit-id', '--no-renames', '-r', '--name-only', '-z', base, head)).split('\0').filter(Boolean);
  if (changed.some(path => /^\.github(?:\/|$)/i.test(path))) {
    ensure(ownerId === '39218402', 'Only the repository owner can change workflow or repository policy files');
  }
  // Required checks must also finish for documentation and tooling PRs.
  // An empty result is never evidence of review or approval.
  if (allowNoIndicators && changed.length && changed.every(name => name !== 'indicators' && !name.startsWith('indicators/'))) {
    return [];
  }
  actor = String(actor ?? '').toLowerCase();
  // A delegated import is accepted only on its separately configured numeric
  // account and with a valid independent review for this exact head.
  const delegated = channel?.importerId && channel.importerId === ownerId
    ? verifyStatement({ ...channel, head }) : null;
  if (!delegated) checkSlug(actor);
  ensure(/^[1-9][0-9]{0,19}$/.test(ownerId), 'Missing GitHub numeric author ID');
  ensure(changed.length > 0 && changed.length <= 60, 'Submit 1 to 10 indicators per pull request');
  const submitted = new Set();
  for (const path of changed) {
    const [top, owner, slug, name, ...rest] = path.split('/');
    ensure(!rest.length && top === 'indicators' && (delegated || owner === actor) && FILES.has(name),
      'Change only files in indicators/' + actor + '/<slug>/. Rebase on the current default branch');
    checkSlug(owner);
    checkSlug(slug);
    submitted.add(owner + '/' + slug);
    ensure(submitted.size <= 10, 'Submit at most 10 indicators per pull request');
  }

  ensure(!delegated || submitted.size === delegated.size, 'Import must cover exactly the approved packages');
  const previous = new Map(), sources = new Map(), submissions = new Set();
  for (const { manifest: m } of packages(root)) {
    if (submitted.has(m.id)) previous.set(m.id, m);
    sources.set(m.sourceSha256, m.id);
    submissions.add(m.submissionId);
  }
  const report = [];
  for (const id of submitted) {
    const prefix = 'indicators/' + id + '/';
    const tree = decode(git('ls-tree', '-rzl', head, '--', prefix)).split('\0').filter(Boolean);
    ensure(tree.length >= 5 && tree.length <= 6, 'Submit a complete package for ' + id + '. Ask a maintainer to withdraw an item');
    const files = Object.create(null);
    for (const row of tree) {
      const match = row.match(/^100644 blob ([0-9a-f]+) +(\d+)\t([^\r\n]+)$/);
      ensure(match && match[3].startsWith(prefix), 'Only regular, non-executable files allowed for ' + id);
      const [, hash, size, path] = match;
      safeOid(hash);
      const name = path.slice(prefix.length);
      ensure(FILES.has(name) && Number(size) <= FILES.get(name), 'Unexpected or oversized file in ' + id);
      const bytes = git('cat-file', 'blob', hash);
      files[name] = name === 'preview.png' ? bytes.toString('base64') : decode(bytes);
    }
    const { manifest: m, digest } = validatePackage(files);
    ensure(m.id === id, 'Match manifest.id to ' + id);
    const old = previous.get(id);
    ensure(!old || (byVersion(m, old) > 0 && m.updated >= old.updated),
      'Bump the stable version and check the update date for ' + id);
    ensure(!sources.has(m.sourceSha256) || sources.get(m.sourceSha256) === id, 'Duplicate source for ' + id);
    ensure(!submissions.has(m.submissionId), 'Choose a fresh submissionId for ' + id);
    sources.set(m.sourceSha256, id);
    submissions.add(m.submissionId);
    const approval = delegated?.get(id);
    ensure(!delegated || (approval?.digest === digest && approval.version === m.version &&
      approval.owner === m.author.github), 'Importer lacks a signed approval for this exact package');
    report.push({ id, version: m.version, digest, owner: m.author.github,
      ownerId: approval?.ownerId ?? ownerId, head });
  }
  return report;
}

cli(import.meta, ['root', 'base', 'head', 'actor', 'owner-id'], ['allow-no-indicators'], args => {
  const env = process.env;
  const channel = env.GITHUB_EVENT_NAME === 'pull_request_target' && env.HUB_IMPORTER_ID ? {
    importerId: env.HUB_IMPORTER_ID, publicKey: env.HUB_REVIEW_PUBLIC_KEY, repository: env.GITHUB_REPOSITORY,
    body: JSON.parse(decode(readBounded(env.GITHUB_EVENT_PATH, 8 * 1024 * 1024))).pull_request.body,
  } : undefined;
  const report = checkPR({ ...args, ownerId: args['owner-id'], channel, allowNoIndicators: args['allow-no-indicators'] });
  if (!report.length) console.error('No indicator data changed. Review non-package files separately.');
  console.log(JSON.stringify(report, null, 2));
});
