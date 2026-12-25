import { createPublicKey, verify } from 'node:crypto';
import { join } from 'node:path';
import { readFileSync } from 'node:fs';
import { isDeepStrictEqual } from 'node:util';
import {
  byVersion, checkSchema, cli, decode, directory, ensure, MAX_CATALOG, MAX_VERSIONS,
  parseJSON, readBounded, sha256,
} from './common.mjs';
import { checkSlug, readPackage } from './validate.mjs';

export function signedMessage(sequence, catalogSha256) {
  return Buffer.from('locus-hub-v1\n' + sequence + '\n' + catalogSha256, 'ascii');
}

export function assetParts({ id, version, digest }) {
  return ['packages', ...id.split('/'), version, digest];
}

export function preferred(versions) {
  return versions.find(r => r.status === 'active')
    ?? versions.find(r => r.status === 'deprecated')
    ?? versions[0];
}

export function* releases(catalog) {
  for (const { history, ...current } of catalog.items) {
    yield current;
    yield* history;
  }
}

export function checkCatalog(catalog) {
  checkSchema('catalog', catalog);
  const ids = new Map();
  let count = 0;
  for (const item of catalog.items) {
    ensure(!ids.has(item.id), 'Duplicate catalog ID');
    ids.set(item.id, item.status);
    count += item.history.length + 1;
    ensure(count <= MAX_VERSIONS, 'Too many retained versions');
    const all = [item, ...item.history].sort((a, b) => byVersion(b, a));
    ensure(preferred(all).version === item.version, 'Current version must be the latest available release');
    ensure(item.history.every((r, i, rows) => r.id === item.id
      && r.firstPublished === item.firstPublished && (i === 0 || byVersion(rows[i - 1], r) > 0)),
      'History must preserve identity, first publication and descending version order');
  }
  const owners = new Map(), submissions = new Set(), coords = new Set(), sources = new Map();
  for (const r of releases(catalog)) {
    const [author, slug] = r.id.split('/');
    checkSlug(author);
    checkSlug(slug);
    ensure(r.author.github === author, 'Mismatched author namespace for ' + r.id);
    ensure(!owners.has(author) || owners.get(author) === r.ownerId, 'Changed numeric owner of @' + author);
    owners.set(author, r.ownerId);
    const coord = r.id + '@' + r.version;
    ensure(!coords.has(coord), 'Duplicate version ' + coord);
    coords.add(coord);
    ensure(!submissions.has(r.submissionId), 'Duplicate submissionId for ' + coord);
    submissions.add(r.submissionId);
    ensure(!sources.has(r.sourceSha256) || sources.get(r.sourceSha256) === r.id,
      coord + ' duplicates source from ' + sources.get(r.sourceSha256));
    sources.set(r.sourceSha256, r.id);
    ensure(r.replacement === null || (r.replacement !== r.id && ids.get(r.replacement) === 'active'),
      'Choose an active replacement from another ID for ' + coord);
    ensure(r.status === 'active' || !r.featured, 'Only active releases can be featured');
  }
}

export function verifyAsset(out, release) {
  let path = out;
  for (const part of assetParts(release)) path = directory(join(path, part));
  const pkg = readPackage(path);
  const { ownerId, featured, status, replacement, firstPublished, digest, history, ...manifest } = release;
  ensure(pkg.digest === digest && isDeepStrictEqual(pkg.manifest, manifest),
    'Changed package or mismatched catalog for ' + release.id + '@' + release.version);
  return pkg;
}

// publicKey is a trusted local Ed25519 PEM, KeyObject or DER key options.
// A key fetched from the same server as the manifest cannot establish trust.
export function verifyPointer(bytes, publicKey, minimumSequence = 1) {
  ensure(bytes.length <= 2048, 'Signed pointer exceeds size limit');
  const head = parseJSON(decode(bytes), 'latest.json');
  checkSchema('latest', head);
  const key = publicKey?.type === 'public' ? publicKey : createPublicKey(publicKey);
  const { sequence, catalogSha256: hash, signature } = head;
  const decoded = Buffer.from(signature, 'base64');
  ensure(key.asymmetricKeyType === 'ed25519' && decoded.toString('base64') === signature &&
    verify(null, signedMessage(sequence, hash), key, decoded), 'Invalid Ed25519 signature');
  ensure(sequence >= minimumSequence, 'Signed catalog rollback detected');
  return head;
}

export function verifiedCatalog(bytes, head) {
  ensure(bytes.length <= MAX_CATALOG && sha256(bytes) === head.catalogSha256, 'Catalog checksum mismatch');
  // Only a signed, hash-matched artifact of our publisher reaches this point.
  const catalog = JSON.parse(decode(bytes));
  ensure(catalog?.sequence === head.sequence, 'Catalog sequence mismatch');
  checkCatalog(catalog);
  return catalog;
}

export function verifyRelease(out, publicKey, { assets = true, minimumSequence = 1 } = {}) {
  const pointer = readBounded(join(directory(out), 'latest.json'), 2048);
  const head = verifyPointer(pointer, publicKey, minimumSequence);
  const path = join(directory(join(out, 'catalogs')), head.catalogSha256 + '.json');
  const catalog = verifiedCatalog(readBounded(path, MAX_CATALOG), head);
  if (assets) for (const r of releases(catalog)) verifyAsset(out, r);
  return catalog;
}

cli(import.meta, ['out', 'public-key', 'minimum-sequence'], [], args => {
  ensure(args.out && args['public-key'], 'Supply --out DIRECTORY --public-key FILE');
  const { sequence, items } = verifyRelease(args.out, readFileSync(args['public-key']),
    { minimumSequence: Number(args['minimum-sequence'] ?? 1) });
  console.log('Verified catalog ' + sequence + ' with ' + items.length + ' IDs and all retained assets');
});
