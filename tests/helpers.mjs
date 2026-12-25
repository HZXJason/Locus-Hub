import { generateKeyPairSync, randomUUID } from 'node:crypto';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { sha256 } from '../tools/common.mjs';
import { bytesOf, validatePackage } from '../tools/validate.mjs';
import { publish } from '../tools/publish.mjs';

export const json = value => JSON.stringify(value, null, 2) + '\n';
export function makeFiles(fields = {}, source = 'Readout : C, #123456;\n', png = null) {
  const login = (fields.id ?? 'tester/close').split('/')[0];
  const manifest = {
    schema: 1, id: 'tester/close', version: '1.0.0', submissionId: randomUUID(),
    name: { en: 'Close', zh: '收盘' }, summary: { en: 'Closing price.', zh: '收盘价。' },
    usage: { en: 'Observe the current close.', zh: '查看当前收盘价。' },
    author: { name: 'Test', github: login, homepage: 'https://github.com/' + login },
    contributors: [], license: 'MIT', origin: 'original', sourceUrl: '', rights: true,
    category: 'trend', tags: ['close', '收盘'], type: 'indicator', placement: 'MAIN',
    minClient: '0.4.5', language: 1, dependencies: [], capabilities: ['series'], params: [],
    outputs: [{ key: 'readout', plotType: 'LINE', defaultColor: '#123456', lineWidth: 1.6 }],
    updated: '2026-01-02', changes: { en: 'First release', zh: '初版' },
    sourceSha256: sha256(source), previewSha256: png ? sha256(png) : null, ...fields,
  };
  return {
    'manifest.json': json(manifest), 'indicator.locus': source,
    'README.md': '# Closing price\n\nA synthetic test.\n',
    'CHANGELOG.md': '# 1.0.0\nInitial release\n',
    'tests.json': json({ fixture: 'wave-v1', checks: [{ output: 'readout', bar: 0, value: 107.78, tolerance: 1e-6 }] }),
    ...(png ? { 'preview.png': png.toString('base64') } : {}),
  };
}

export function stage(root, files = makeFiles()) {
  const pkg = validatePackage(files);
  const path = join(root, 'indicators', pkg.manifest.id);
  mkdirSync(path, { recursive: true });
  for (const [name, value] of Object.entries(files)) writeFileSync(join(path, name), bytesOf(name, value));
  return { ...pkg, path };
}

export function temp(t) {
  const dir = mkdtempSync(join(tmpdir(), 'catalog-test-'));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  return dir;
}

export function proof({ manifest: m, digest }, extra = {}) {
  // Fictional reviewer records are confined to temporary unit tests.
  return {
    id: m.id, version: m.version, digest, engineDigest: digest, reviewer: 'fixture',
    owner: m.author.github, ownerId: '1000', featured: false, status: 'active', replacement: null,
    ...extra,
  };
}

export function setup(t) {
  const dir = temp(t);
  const root = join(dir, 'tree'), out = join(dir, 'dist'), key = join(dir, 'test.key');
  const approvals = join(dir, 'private-ledger.json');
  const { publicKey, privateKey } = generateKeyPairSync('ed25519');
  writeFileSync(key, privateKey.export({ type: 'pkcs8', format: 'pem' }), { mode: 0o600 });
  const first = stage(root);
  const run = (sequence, entries = [proof(first)], opts = {}) => {
    writeFileSync(approvals, json({ schema: 1, entries }));
    return publish({ root, out, key, approvals, sequence, ...opts });
  };
  return { dir, root, out, run, first, publicKey };
}
