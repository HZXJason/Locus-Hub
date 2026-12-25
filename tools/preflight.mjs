// Audit the release candidate before any public push. This is an allowlist
// and a set of heuristics. A human still reviews provenance and Git history.
import { execFileSync } from 'node:child_process';
import { readdirSync } from 'node:fs';
import { join } from 'node:path';
import { cli, decode, directory, ensure, readBounded } from './common.mjs';
import { packages } from './validate.mjs';

const roots = new Set([
  '.gitignore', '.gitattributes', 'package.json', 'package-lock.json', 'LICENSE', 'catalog-v1.pub',
  'AGENTS.md', 'README.md', 'README.zh-CN.md', 'CONTRIBUTING.md', 'CONTRIBUTING.zh-CN.md',
  'CODE_OF_CONDUCT.md', 'PROTOCOL.md', 'MAINTAINERS.md', 'SECURITY.md',
]);
const structure = [
  /^\.github\/(?:PULL_REQUEST_TEMPLATE\.md|(?:ISSUE_TEMPLATE|workflows)\/[a-z0-9_-]+\.yml)$/,
  /^examples\/[a-z0-9_-]+\.md$/i,
  /^schemas\/[a-z0-9_-]+\.schema\.json$/,
  /^(?:tools|tests)\/[a-z0-9_.-]+\.mjs$/,
  /^indicators\/[a-z][a-z0-9-]{0,38}\/[a-z][a-z0-9-]{0,38}\/(?:manifest\.json|tests\.json|CHANGELOG\.md|README\.md|indicator\.locus|preview\.png)$/,
];

function pathAllowed(name) {
  ensure(roots.has(name) || structure.some(re => re.test(name)), 'Unexpected release file ' + JSON.stringify(name));
}

function scanText(text, path) {
  const suspicious = [
    /\b\d{8,12}:[A-Za-z0-9_-]{35}|[?&](?:access_token|api_key|key|signature)=[A-Za-z0-9_-]{12,}/i,
    /-----BEGIN (?:[A-Z0-9]+ )*PRIVATE KEY-----/,
    /\b(?:gh[pousr]_|github_pat_|sk-|xox[baprs]-)[A-Za-z0-9_-]{16,}/,
    /\b(?:AKIA|ASIA)[A-Z0-9]{16}\b/,
    /\b(?:api[_-]?key|secret|password|authorization)\s*[:=]\s*["'][\w+-]{16,}["']/i,
    /(?:\/Users\/|\/home\/|\/private\/var\/|[A-Za-z]:\\Users\\)[^/\s\\]+[\\/]/i,
    /https?:\/\/[^/\s]+:[^/\s]+@/,
  ];
  ensure(!text.includes('\0') && !suspicious.some(re => re.test(text)),
    'Inspect possible credentials, binary data or a local path in ' + path);
}

export function preflight(root = '.', tracked = false) {
  const seen = new Set();
  function walk(relative) {
    const dir = directory(join(root, relative));
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
      if (!relative && ['.git', 'node_modules'].includes(entry.name)) continue;
      const name = relative ? relative + '/' + entry.name : entry.name;
      if (entry.isDirectory()) {
        ensure(name.split('/').length <= 3, 'Unexpected nested directory');
        walk(name);
        continue;
      }
      pathAllowed(name);
      const bytes = readBounded(join(root, name), 512 * 1024, true);
      if (!name.endsWith('.png')) scanText(decode(bytes), name);
      seen.add(name);
    }
  }
  walk('');
  for (const path of roots) ensure(seen.has(path), 'Missing required public document or metadata ' + path);
  if (tracked) {
    const raw = execFileSync('git', ['ls-files', '--cached', '-z'], { cwd: root, maxBuffer: 16 * 1024 * 1024 });
    const files = decode(raw).split('\0').filter(Boolean);
    for (const file of files) {
      pathAllowed(file);
      ensure(seen.has(file), 'Review missing tracked file ' + file);
    }
    ensure(seen.size === files.length, 'Review remaining untracked or ignored files');
  }
  let count = 0;
  for (const _ of packages(root)) count++;
  return { files: seen.size, packages: count };
}

cli(import.meta, ['root'], ['tracked'], ({ root, tracked }) => {
  console.log(JSON.stringify(preflight(root, tracked)));
});
