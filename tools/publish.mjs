import { createPrivateKey, createPublicKey, randomUUID, sign } from 'node:crypto';
import {
  existsSync, mkdirSync, readFileSync, readdirSync, renameSync, rmSync, writeFileSync,
} from 'node:fs';
import { join, resolve, sep } from 'node:path';
import {
  byVersion, checkSchema, cli, decode, directory, ensure, MAX_CATALOG, parseJSON,
  readBounded, sha256,
} from './common.mjs';
import { bytesOf, packages, readPackage } from './validate.mjs';
import { assetParts, checkCatalog, preferred, releases, signedMessage, verifyRelease } from './verify.mjs';

const coord = r => r.id + '@' + r.version;
const encode = value => Buffer.from(JSON.stringify(value) + '\n', 'utf8');

function makeDirectory(base, parts) {
  let path = base;
  for (const part of parts) {
    path = join(path, part);
    if (!existsSync(path)) mkdirSync(path);
    directory(path);
  }
  return path;
}

function writeAtomic(path, bytes, immutable = true) {
  if (immutable && existsSync(path)) {
    ensure(readBounded(path, bytes.length).equals(bytes), 'Refusing to replace immutable content at ' + path);
    return;
  }
  const tmp = path + '.' + randomUUID() + '.tmp';
  try {
    writeFileSync(tmp, bytes, { flag: 'wx', flush: true });
    renameSync(tmp, path);
  } finally {
    rmSync(tmp, { force: true });
  }
}

function approve(release, proof) {
  const key = coord(release);
  ensure(proof, key + ' needs an independent engine pass and reviewer approval');
  ensure(proof.digest === release.digest && proof.engineDigest === release.digest,
    'Package differs from engine run or human review for ' + key);
  ensure(proof.owner === release.author.github && proof.ownerId === release.ownerId,
    'GitHub identity mismatch for ' + key);
  ensure(release.status !== 'revoked' || proof.status === 'revoked',
    'Revocation is permanent. Publish a corrected version with a new digest');
  return { ...release, featured: proof.featured, status: proof.status, replacement: proof.replacement };
}

function website(base, name) {
  if (!base) return '';
  const url = new URL(base);
  ensure((url.protocol === 'https:' || (url.protocol === 'http:' && ['localhost', '127.0.0.1'].includes(url.hostname)))
    && !url.username && !url.password && !url.search && !url.hash, 'Invalid ' + name);
  return url.href.replace(/\/$/, '');
}

// Notification outbox is private operator output, separate from the public
// release. It contains no bearer credentials and never sends a network request.
export function receipts(catalog, webUrl, repoUrl) {
  const web = website(webUrl, 'web-url'), repo = website(repoUrl, 'repo-url');
  const entries = Array.from(releases(catalog), r => {
    const share = '/hub/' + r.id + '/';
    return {
      id: r.id, version: r.version, author: r.author.github, ownerId: r.ownerId,
      submissionId: r.submissionId, status: r.status, digest: r.digest,
      share: web + share, repository: repo ? repo + '/tree/main/indicators/' + r.id : null,
      install: 'Open Indicators → Community and search for ' + r.id,
      installZh: '打开技术指标 → 社区，搜索 ' + r.id,
    };
  });
  return { schema: 1, sequence: catalog.sequence, entries };
}

function publishLocked({ root, out, approvals, key, sequence, date, ...options }) {
  const secret = createPrivateKey(readFileSync(key));
  ensure(secret.asymmetricKeyType === 'ed25519', 'Use a dedicated Ed25519 signing key');
  const publicKey = createPublicKey(secret);
  if (options['public-key']) {
    const expected = createPublicKey(readFileSync(options['public-key']));
    ensure(expected.equals(publicKey), 'Signer does not match the pinned public key');
  }
  const pointer = join(out, 'latest.json');
  const previous = existsSync(pointer) ? verifyRelease(out, publicKey) : { sequence: 0, items: [] };
  ensure(sequence > previous.sequence, 'Publish at a higher sequence, including for rollbacks');
  if (date) ensure(/^\d{4}-\d\d-\d\d$/.test(date) && Number.isFinite(Date.parse(date))
    && new Date(date).toISOString().startsWith(date), '--date must be YYYY-MM-DD');

  // A numbered head reserves this sequence. If a process died between the
  // reservation and pointer rename, only the identical signed head may resume.
  const heads = makeDirectory(out, ['releases']);
  for (const name of readdirSync(heads)) {
    if (!/^\d+\.json$/.test(name)) continue;
    const n = Number(name.slice(0, -5));
    ensure(n <= previous.sequence || n === sequence, 'Restore the last valid head or resume the interrupted sequence ' + n);
    if (n === previous.sequence) {
      ensure(readBounded(pointer, 2048).equals(readBounded(join(heads, name), 2048)), 'Head differs from reserved sequence');
    }
  }

  const ledger = parseJSON(decode(readBounded(approvals, 16 * 1024 * 1024)), 'approvals');
  checkSchema('approvals', ledger);
  ensure(Boolean(ledger.localFixture) === Boolean(options['local-fixture']),
    'Use --local-fixture only with an isolated fixture ledger and disposable signing key');
  const attestations = new Map(ledger.entries.map(r => [coord(r), r]));
  ensure(ledger.entries.length === attestations.size, 'Duplicate approval for a release');
  const versions = new Map();
  for (let r of releases(previous)) {
    if (attestations.has(coord(r))) {
      r = approve(r, attestations.get(coord(r)));
      attestations.delete(coord(r));
    }
    if (!versions.has(r.id)) versions.set(r.id, []);
    versions.get(r.id).push(r);
  }
  const staged = [];
  for (const { manifest, digest } of packages(root)) {
    const { id, version } = manifest;
    const list = versions.get(id) ?? [];
    const existing = list.find(r => r.version === version);
    if (existing) {
      ensure(existing.digest === digest, 'Immutable version changed. Increment the version of ' + id);
      continue;
    }
    ensure(list.every(r => byVersion(manifest, r) > 0), 'Version must increase for ' + id);
    ensure(list.every(r => manifest.updated >= r.updated), 'Update date went backwards for ' + id);
    const proof = attestations.get(coord(manifest));
    const release = approve({
      ...manifest, digest, ownerId: proof?.ownerId,
      firstPublished: list[0]?.firstPublished ?? date ?? manifest.updated,
    }, proof);
    attestations.delete(coord(manifest));
    list.push(release);
    versions.set(id, list);

    staged.push(release);
  }
  ensure(!attestations.size, 'Approval does not match a staged package or existing release');
  const items = Array.from(versions.keys()).sort().map(id => {
    const list = versions.get(id).sort((a, b) => byVersion(b, a));
    const current = preferred(list);
    return { ...current, history: list.filter(r => r !== current) };
  });
  const catalog = { schema: 1, sequence, items };
  checkCatalog(catalog);
  const bytes = encode(catalog);
  ensure(bytes.length <= MAX_CATALOG, 'Catalog exceeds the v1 distribution limit');
  const hash = sha256(bytes);
  const catalogDir = makeDirectory(out, ['catalogs']);
  const outbox = options.receipts && receipts(catalog, options['web-url'], options['repo-url']);
  // Validate the complete owner map and all approvals before copying any new bytes.
  for (const release of staged) {
    const base = directory(join(root, 'indicators'));
    const author = directory(join(base, release.author.github));
    const { files, digest } = readPackage(join(author, release.id.split('/')[1]));
    ensure(digest === release.digest, 'Package changed after approval for ' + coord(release));
    const path = makeDirectory(out, assetParts(release));
    for (const [name, data] of Object.entries(files)) writeAtomic(join(path, name), bytesOf(name, data));
    ensure(readdirSync(path).length === Object.keys(files).length, 'Unexpected file in immutable package ' + coord(release));
  }
  writeAtomic(join(catalogDir, hash + '.json'), bytes);
  const signature = sign(null, signedMessage(sequence, hash), secret).toString('base64');
  const head = encode({ schema: 1, sequence, catalogSha256: hash, signature });
  writeAtomic(join(heads, sequence + '.json'), head);
  writeAtomic(pointer, head, false);
  if (outbox) writeAtomic(options.receipts, encode(outbox), false);
  return catalog;
}

export function publish({ root = '.', out, key, approvals, sequence, ...options }) {
  ensure(out && key && approvals && sequence, 'Supply --out DIRECTORY --approvals FILE --key FILE --sequence N');
  sequence = Number(sequence);
  ensure(Number.isSafeInteger(sequence) && sequence > 0, 'Use a positive integer sequence');
  const inside = (base, file) => resolve(file) === resolve(base) || resolve(file).startsWith(resolve(base) + sep);
  for (const file of [key, approvals, options.receipts].filter(Boolean)) {
    ensure(!inside(out, file) && !inside(join(root, 'indicators'), file),
      'Keep keys, approvals and private receipts outside indicators and distribution');
  }
  ensure(!inside(join(root, 'indicators'), out), 'Use a separate distribution directory');
  if (options.receipts) {
    ensure(![key, approvals, options['public-key']].filter(Boolean).some(p => resolve(p) === resolve(options.receipts)),
      'Choose a separate receipt file');
  }
  mkdirSync(out, { recursive: true });
  const lock = join(directory(out), '.publishing');
  mkdirSync(lock);
  try {
    return publishLocked({ root, out, approvals, key, sequence, ...options });
  } finally {
    rmSync(lock, { recursive: true, force: true });
  }
}

cli(import.meta, ['root', 'out', 'approvals', 'key', 'public-key', 'sequence', 'date', 'receipts', 'web-url', 'repo-url'], ['local-fixture'], args => {
  const result = publish(args);
  console.log('Published local catalog ' + result.sequence + ' with ' + result.items.length + ' IDs');
});
