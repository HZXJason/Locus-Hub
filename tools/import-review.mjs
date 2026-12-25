import { createPrivateKey, createPublicKey, sign, verify } from 'node:crypto';
import { decode, ensure, parseJSON } from './common.mjs';

const prefix = 'locus-hub-review-v1:';
const message = token => Buffer.from(prefix + token, 'ascii');
const account = value => typeof value === 'string' && /^[1-9][0-9]{0,19}$/.test(value);

function coordinates({ head, importerId, repository }) {
  ensure(/^[0-9a-f]{40}$/.test(head) && account(importerId) && /^[\w.-]+\/[\w.-]+$/.test(repository),
    'Specify exact repository, maintainer numeric account ID and full commit SHA');
}

// This trust root is separate from the catalog key. A statement grants no
// signing or publication rights. It authorizes one already-reviewed commit.
export function issueStatement({ ledger, head, importerId, repository, privateKey }) {
  coordinates({ head, importerId, repository });
  ensure(!ledger.localFixture && ledger.entries.length >= 1 && ledger.entries.length <= 10,
    'Only verified decisions for 1 to 10 indicators can authorize an import');
  const key = createPrivateKey(privateKey);
  ensure(key.asymmetricKeyType === 'ed25519', 'Use an independent Ed25519 import-review key');
  const entries = ledger.entries.map(({ id, version, digest, owner, ownerId }) => ({
    id, version, digest, owner, ownerId,
  }));
  const token = Buffer.from(JSON.stringify({ schema: 1, head, importerId, repository, entries })).toString('base64url');
  return prefix + token + '.' + sign(null, message(token), key).toString('base64url');
}

export function verifyStatement({ head, importerId, repository, publicKey, body }) {
  coordinates({ head, importerId, repository });
  const lines = String(body).split(/\r?\n/).filter(line => line.startsWith(prefix));
  ensure(lines.length === 1 && lines[0].length <= 8192, 'Add the one-line signed import review to this PR');
  const parts = lines[0].slice(prefix.length).split('.');
  const key = createPublicKey(publicKey);
  ensure(parts.length === 2 && parts.every(x => /^[\w-]+$/.test(x)) && key.asymmetricKeyType === 'ed25519' &&
    verify(null, message(parts[0]), key, Buffer.from(parts[1], 'base64url')), 'Invalid signed import review');
  const result = parseJSON(decode(Buffer.from(parts[0], 'base64url')), 'review statement');
  ensure(result.schema === 1 && result.head === head && result.importerId === importerId &&
    result.repository === repository && Array.isArray(result.entries) && result.entries.length <= 10,
    'Review is for a different commit, reviewer channel or repository');
  const accepted = new Map();
  for (const item of result.entries) {
    ensure(account(item.ownerId) && !accepted.has(item.id), 'Review lacks an unambiguous GitHub owner');
    accepted.set(item.id, item);
  }
  return accepted;
}
