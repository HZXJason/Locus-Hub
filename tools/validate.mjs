import { readdirSync } from 'node:fs';
import { join } from 'node:path';
import {
  checkSchema, cli, decode, directory, ensure, FILES, MAX_VERSIONS, parseJSON,
  readBounded, sha256, SLUG,
} from './common.mjs';
import { checkPreview } from './preview.mjs';

export function checkSlug(name) {
  ensure(SLUG.test(name) && !/^(?:con|prn|aux|nul|com[1-9]|lpt[1-9])$/.test(name),
    'Use a portable lowercase author/slug beginning with a letter, at most 39 letters, digits or hyphens each');
}

// Restrict call-name checks to code. Privacy, link and markup checks still
// inspect the entire input. The independent engine makes the syntax decision.
function codeOnly(text) {
  const parts = [];
  for (let i = 0; i < text.length;) {
    const c = text[i], next = text[i + 1];
    if (c === '"' || c === "'") {
      i++;
      while (i < text.length && text[i] !== '\n' && text[i] !== c) {
        if (text[i] === '\\') i++;
        i++;
      }
      ensure(text[i] === c, 'Unterminated formula string');
      i++;
    } else if (c === '{' || (c === '/' && next === '*')) {
      const close = c === '{' ? '}' : '*/';
      const end = text.indexOf(close, i + (c === '{' ? 1 : 2));
      ensure(end >= 0, 'Unterminated formula comment');
      i = end + close.length;
    } else if ((c === '/' && next === '/') ||
      (c === '#' && !/^#(?:[\da-f]{3}|[\da-f]{6}|[\da-f]{8})(?![\w])/i.test(text.slice(i, i + 10)))) {
      const end = text.indexOf('\n', i);
      i = end < 0 ? text.length : end;
    } else {
      parts.push(c);
      i++;
      continue;
    }
    parts.push(' ');
  }
  return parts.join('');
}

function plain(text, name, source = false) {
  ensure(text.isWellFormed() && !/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f-\u009f\u200b-\u200f\u202a-\u202e\u2066-\u2069\ufeff]/u.test(text),
    name + ' contains an invisible control, BOM or invalid Unicode');
  const value = text.normalize('NFKC');
  ensure(!/(?:\b\d{8,12}:[A-Za-z0-9_-]{35}|[?&](?:access_token|api_key|key|token|secret|signature)=\S+|\b(?:gh[pousr]_|github_pat_|sk-|AKIA|ASIA|xox[baprs]-)[A-Za-z0-9_-]{12,}|-----BEGIN [\w ]*PRIVATE KEY|(?:api[ _-]?(?:key|secret)|secret|token|pass(?:word|phrase)|access[ _-]?(?:key|token)|webhook|authorization)\s*["']?\s*[:=]|\bbearer\s+[\w.-]{8,})/i.test(value),
    name + ' may contain credentials or a webhook. Remove it and rotate exposed secrets');
  ensure(!/(?:[\w.+-]{1,80}@[\w.-]{1,160}\.[a-z]{2,}|\b[a-z]:[\\/]|(?:^|[\s"'(=])(?:~[\\/]|\/(?:users|home|private|var|etc|tmp|root|mnt|opt|volumes)\/)|(?:^|[^\w.])\+?\d{11,15}\b)/im.test(value),
    name + ' may contain private contact information or a local path');
  ensure(!/(?:\b(?:[a-z][a-z0-9+.-]{0,15}:\/\/|www\.|t\.me\/|discord\.gg\/|bit\.ly\/|data:|javascript:|vbscript:|mailto:)|(?:邀请码|返佣|推广码|荐股群)|\b(?:affiliate|referral)\s*(?:code|link))/i.test(value),
    name + ' contains a link or promotion. Cite the original only in sourceUrl');
  if (!source) {
    ensure(!/(?:<\s*[!/?a-z][^>\n]*>|\]\s*[\[(]|^\s*\[[^\]\n]+\]\s*:|!\[|&#(?:x[0-9a-f]+|\d+);)/im.test(value),
      name + ' must use plain Markdown without HTML, entities, embeds or link targets');
  } else {
    ensure(!/(?:<\s*\/?\s*(?:html|script|iframe|style|img|svg|object)\b|^\s*#!|@locus-libraries|^\s*\/\/\s*@version\s*=)/im.test(value)
      && !/(?:\b(?:javascript|python|powershell|import)\b|\b(?:eval|exec|require|request|strategy|library|fetch|alertcondition)\s*[(.]|\bmode\s+pine)/i.test(codeOnly(value)),
      'indicator.locus must be standalone Locus series without imports, Pine, events, scripts or network requests');
  }
}

function inspectStrings(value, context) {
  if (typeof value === 'string') plain(value, context);
  else if (value && typeof value === 'object') {
    for (const [key, child] of Object.entries(value)) inspectStrings(child, context + '.' + key);
  }
}

function metadata(manifest, tests) {
  const { id, author, updated, sourceUrl, origin, submissionId, sourceSha256, previewSha256, ...text } = manifest;
  const [login, slug] = id.split('/');
  checkSlug(login);
  checkSlug(slug);
  ensure(login === author.github && author.homepage === 'https://github.com/' + login, 'Match id, GitHub login and canonical GitHub homepage');
  ensure(!login.endsWith('-') && !login.includes('--'), 'Use a valid GitHub login');
  ensure(Number.isFinite(Date.parse(updated)) && new Date(updated).toISOString().startsWith(updated), 'Use a real UTC date YYYY-MM-DD');
  ensure(origin !== 'derivative' || sourceUrl, 'Derivative work requires an authorized original sourceUrl');
  if (sourceUrl) {
    let url;
    try { url = new URL(sourceUrl); } catch { throw new Error('Use a plain HTTPS sourceUrl'); }
    plain(url.pathname, 'sourceUrl');
    ensure(url.href === sourceUrl || url.href === sourceUrl + '/', 'Use a canonical source URL');
    ensure(/^(?:[a-z0-9-]+\.)+[a-z]{2,63}$/.test(url.hostname)
      && !/(?:^|\.)(?:local|internal|localhost|t\.me|bit\.ly|discord\.gg)$/.test(url.hostname)
      && !/\/(?:referral|affiliate|invite)(?:\/|$)/i.test(url.pathname),
      'Use a public HTTPS original URL without referral, query, credentials or private hosts');
  }
  plain(author.name, 'author.name');
  inspectStrings(text, 'manifest');
  ensure(text.tags.every(t => t.trim() === t && t.length), 'Remove empty tags and surrounding spaces');
  for (const group of ['params', 'outputs']) {
    ensure(new Set(text[group].map(p => p.key)).size === text[group].length, 'Duplicate ' + group + ' key');
    ensure(text[group].every(p => !['__proto__', 'prototype', 'constructor'].includes(p.key)), 'Reserved series key');
  }
  ensure(text.outputs.some(o => o.plotType !== 'HIDDEN'), 'Add a visible output');
  const checked = new Set();
  for (const check of tests.checks) {
    ensure(text.outputs.some(o => o.key === check.output), 'tests.json must reference exact output keys');
    const token = JSON.stringify([check.output, check.bar]);
    ensure(!checked.has(token), 'Duplicate numeric check for the same output and bar');
    checked.add(token);
  }
}

// Binary PNG travels as canonical base64. Everything else retains exact UTF-8 bytes.
export function bytesOf(name, value) {
  ensure(FILES.has(name), 'Unexpected file or path. Only the six package filenames are allowed');
  const max = FILES.get(name);
  ensure(typeof value === 'string' && value.length <= Math.ceil(max / 3) * 4 && value.trim().length,
    name + ' must be a nonempty string within the size limit');
  const binary = name === 'preview.png';
  const bytes = Buffer.from(value, binary ? 'base64' : 'utf8');
  ensure(bytes.length <= max, name + ' exceeds ' + max + ' bytes');
  ensure(value === bytes.toString(binary ? 'base64' : 'utf8'), name + ' has a noncanonical encoding');
  return bytes;
}

export function validatePackage(files) {
  ensure(files && [null, Object.prototype].includes(Object.getPrototypeOf(files)), 'Provide a map of filenames to strings');
  const names = Object.keys(files).sort();
  ensure(names.length === 5 || names.length === 6, 'Provide five required package files and optional preview.png');
  for (const key of FILES.keys()) {
    ensure(key === 'preview.png' || Object.hasOwn(files, key), 'Missing ' + key);
  }
  const hashes = names.map(name => {
    const bytes = bytesOf(name, files[name]);
    if (name === 'preview.png') checkPreview(bytes);
    else {
      ensure(!files[name].includes('\r') && !files[name].includes('\ufeff'), name + ' must use LF and no BOM');
      if (name.endsWith('.md') || name.endsWith('.locus')) plain(files[name], name, name.endsWith('.locus'));
    }
    return [name, sha256(bytes)];
  });
  const manifest = parseJSON(files['manifest.json'], 'manifest.json');
  const tests = parseJSON(files['tests.json'], 'tests.json');
  checkSchema('manifest', manifest);
  checkSchema('tests', tests);
  metadata(manifest, tests);
  const hash = new Map(hashes);
  ensure(hash.get('indicator.locus') === manifest.sourceSha256, 'Recalculate sourceSha256 from exact indicator.locus bytes');
  ensure((hash.get('preview.png') ?? null) === manifest.previewSha256, 'Recalculate previewSha256 or use null without preview.png');
  return { manifest, tests, digest: sha256(JSON.stringify(hashes)), files };
}

export function readPackage(path) {
  const files = Object.create(null);
  for (const name of readdirSync(directory(path)).sort()) {
    ensure(FILES.has(name), 'Unexpected file. Use only named package files');

    const bytes = readBounded(join(path, name), FILES.get(name), true);
    files[name] = name === 'preview.png' ? bytes.toString('base64') : decode(bytes);
  }
  return validatePackage(files);
}

export function* packages(root = '.') {
  const base = directory(join(root, 'indicators'));
  const ids = new Set(), submissions = new Set(), sources = new Map();
  for (const author of readdirSync(base).sort()) {
    checkSlug(author);
    const path = directory(join(base, author));
    for (const slug of readdirSync(path).sort()) {
      checkSlug(slug);
      const id = author + '/' + slug;
      let pkg;
      try {
        pkg = readPackage(join(path, slug));
        const { manifest: m } = pkg;
        ensure(id === m.id && !ids.has(m.id), 'Duplicate ID or manifest.id does not match directory');
        ensure(!submissions.has(m.submissionId), 'Reuse of submissionId. Generate a UUID v4 for each new version');
        ensure(!sources.has(m.sourceSha256), 'Duplicate source with ' + sources.get(m.sourceSha256));
        ids.add(id);
        submissions.add(m.submissionId);
        sources.set(m.sourceSha256, id);
        ensure(ids.size <= MAX_VERSIONS, 'Package count exceeds v1 limit');
      } catch (error) {
        throw new Error(id + ' — ' + error.message);
      }
      yield pkg;
    }
  }
}

cli(import.meta, ['root'], ['json'], ({ root, json }) => {
  const report = Array.from(packages(root), ({ manifest: { id, version }, digest }) => ({ id, version, digest }));
  console.log(json ? JSON.stringify(report) : 'Validated ' + report.length + ' packages');
});
