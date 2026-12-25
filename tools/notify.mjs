// Runs only in a separately enabled, post-publication repository dispatch.
// The public PR review workflow never imports credentials or sends comments.
import { cli, decode, ensure, MAX_CATALOG } from './common.mjs';
import { validatePackage } from './validate.mjs';
import { verifiedCatalog, verifyPointer } from './verify.mjs';

function httpsBase(base) {
  const url = new URL(base);
  ensure(url.protocol === 'https:' && !url.search && !url.hash && !url.username && !url.password,
    'Configure a fixed HTTPS base');
  return url.href.replace(/\/$/, '');
}

export function confirmation({ release, pr, files, web, comments }) {
  ensure(release?.status === 'active', 'Announce only the active reviewed release');
  ensure(pr.merged === true && pr.base?.ref === 'main' &&
    pr.user?.login?.toLowerCase() === release.author.github &&
    String(pr.user?.id) === release.ownerId, 'Merged PR author does not match reviewed GitHub identity');
  const pkg = validatePackage(files);
  ensure(pkg.digest === release.digest && pkg.manifest.submissionId === release.submissionId,
    'Merged package differs from the signed release');
  const marker = '<!-- locus-hub:' + release.digest + ' -->';
  if (comments.some(c => c.user?.login === 'github-actions[bot]' && c.body?.includes(marker))) return null;
  const link = httpsBase(web) + '/hub/' + release.id + '/';
  return [
    'Thanks @' + release.author.github + '! Locus Hub has published [' + release.id + ' ' + release.version + '](' + link + ').',
    'To install, open **Indicators → Community** and search for \u0060' + release.id + '\u0060.',
    '你的指标已收录。打开 **技术指标 → 社区**，搜索 \u0060' + release.id + '\u0060 即可安装。',
    'Share / 分享 ' + link,
    marker,
  ].join('\n\n');
}

async function request(url, max, options = {}) {
  const response = await fetch(url, { ...options, redirect: 'error', signal: AbortSignal.timeout(20_000) });
  ensure(response.ok, 'Notification endpoint HTTP ' + response.status);
  const chunks = [];
  let size = 0;
  for await (const chunk of response.body) {
    size += chunk.length;
    ensure(size <= max, 'Notification response exceeds size limit');
    chunks.push(chunk);
  }
  return Buffer.concat(chunks);
}

async function dispatch(env) {
  ensure(env.HUB_NOTIFICATIONS === 'enabled' && env.GITHUB_ACTIONS === 'true' &&
    env.GITHUB_EVENT_NAME === 'repository_dispatch' && env.GITHUB_REF === 'refs/heads/main',
    'Post-publication notification workflow is disabled');
  ensure(/^[1-9]\d{0,10}$/.test(env.HUB_PR) && /^[1-9]\d{0,15}$/.test(env.HUB_SEQUENCE) &&
    /^[a-f0-9]{64}$/.test(env.HUB_DIGEST) && /^[\w.-]+\/[\w.-]+$/.test(env.GITHUB_REPOSITORY) &&
    env.GITHUB_TOKEN, 'Invalid notification coordinates');
  const base = httpsBase(env.HUB_BASE);
  const head = verifyPointer(await request(base + '/latest.json', 2048), env.HUB_PUBLIC_KEY, Number(env.HUB_SEQUENCE));
  const catalog = verifiedCatalog(await request(base + '/catalogs/' + head.catalogSha256 + '.json', MAX_CATALOG), head);
  const release = catalog.items.find(item => item.digest === env.HUB_DIGEST && item.status === 'active');
  ensure(release, 'Release is absent, superseded or withdrawn');
  // Authorization is confined to the fixed GitHub API origin. No redirects.
  async function api(path, body) {
    const res = await request('https://api.github.com/repos/' + env.GITHUB_REPOSITORY + path, 8 * 1024 * 1024, {
      headers: { authorization: 'Bearer ' + env.GITHUB_TOKEN, 'content-type': 'application/json' },
      ...(body ? { method: 'POST', body: JSON.stringify(body) } : {}),
    });
    return JSON.parse(decode(res));
  }
  const pull = '/pulls/' + env.HUB_PR;
  const pr = await api(pull);
  const commit = pr.merge_commit_sha;
  ensure(pr.merged && /^[0-9a-f]{40}$/.test(commit), 'Expected a merged PR');
  const prefix = 'indicators/' + release.id + '/';
  const changed = await api(pull + '/files?per_page=100');
  ensure(changed.some(f => f.filename === prefix + 'manifest.json'), 'The PR did not change this indicator');
  const files = {};
  const names = ['manifest.json', 'indicator.locus', 'tests.json', 'README.md', 'CHANGELOG.md'];
  if (release.previewSha256) names.push('preview.png');
  for (const name of names) {
    const data = await api('/contents/' + prefix + name + '?ref=' + commit);
    ensure(data.type === 'file' && data.encoding === 'base64', 'Expected a merged regular file');
    const bytes = Buffer.from(data.content, 'base64');
    files[name] = name === 'preview.png' ? bytes.toString('base64') : decode(bytes);
  }
  const path = '/issues/' + env.HUB_PR + '/comments';
  const comments = [];
  for (let page = 1; ; page++) {
    ensure(page <= 10, 'Large conversation needs manual deduplication');
    const list = await api(path + '?per_page=100&page=' + page);
    comments.push(...list);
    if (list.length < 100) break;
  }
  const body = confirmation({ release, pr, files, web: env.HUB_WEB, comments });
  if (body) await api(path, { body });
}

cli(import.meta, [], [], () => dispatch(process.env).catch(error => {
  console.error('Acceptance notification failed — ' + error.message.slice(0, 200));
  process.exitCode = 1;
}));
