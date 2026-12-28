// The product context: one Git repository with the catalogues of all applications. Nobody clones it by hand.
// Reading: a copy inside .git/ctx, fetched with the Git sign-in the person already has. Writing: only the pipeline.
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { stateDir, readJson, writeJson, loadConfig, git } from './repo.mjs';
import { readApps, productPage } from './product.mjs';
import { WRITTEN } from './pages.mjs';
import { connections, CONNECT } from './connect.mjs';
import { cutAll, wholeIn, save as savePages } from './parts.mjs';

const run = (cwd, args, ms = 25_000) => { const r = spawnSync('git', args, { cwd, encoding: 'utf8', timeout: ms, env: { ...process.env, GIT_TERMINAL_PROMPT: '0', GCM_INTERACTIVE: 'never' } }); return { ok: r.status === 0, out: `${r.stdout || ''}${r.stderr || ''}`.trim() || (r.error ? String(r.error.message) : '') }; };
const ago = (t) => { const h = (Date.now() - t) / 36e5; return h < 1 ? 'less than an hour' : h < 48 ? `${Math.round(h)} hours` : `${Math.round(h / 24)} days`; };

// Repositories of the same product that lie next to this one. Their pages are read directly, so nothing has to be published or merged first.
export function neighbours(root, cfg) {
  const up = path.dirname(root), out = {};
  for (const e of fs.readdirSync(up, { withFileTypes: true })) {
    const d = path.join(up, e.name); if (!e.isDirectory() || d === root || !fs.existsSync(path.join(d, '.ctx/config.json')) || !fs.existsSync(path.join(d, '.ctx/ctx.mjs'))) continue;
    try { const c = loadConfig(d), a = cfg.product, b = c.product; if (a.name && b.name && a.name !== b.name) continue; const name = c.application.name || e.name, f = path.join(d, c.catalog.folder); if (name !== cfg.application.name && fs.existsSync(path.join(f, 'application.md'))) out[name] = { root: d, folder: f }; } catch { /* settings that cannot be read */ }
  }
  return out;
}
export function product(root, cfg, o = {}) { const live = neighbours(root, cfg), p = stored(root, cfg, o); return { ...p, live, note: p.dir || !Object.keys(live).length ? p.note : '' }; }
function stored(root, cfg, { force = false } = {}) {
  const p = cfg.product, local = p.folder && path.resolve(root, p.folder);
  if (local && fs.existsSync(path.join(local, 'product.md'))) return { dir: local, note: '' };
  if (!p.repo) return { dir: null, note: '' };
  const dir = path.join(stateDir(root), 'product'), mark = path.join(stateDir(root), 'product.json'), st = readJson(mark, {}) || {}, have = fs.existsSync(path.join(dir, '.git')) && st.repo === p.repo;
  if (have && !force && Date.now() - st.at < (p.refreshHours ?? 4) * 36e5) return { dir, note: '' };
  if (have && !force && Date.now() - (st.tried || 0) < 6e5) return { dir, note: `The product context could not be refreshed. This copy is ${ago(st.at)} old.` };
  let r;
  if (have) { r = run(dir, ['fetch', '-q', '--depth', '1', 'origin', p.branch || 'HEAD']); if (r.ok) r = run(dir, ['reset', '-q', '--hard', 'FETCH_HEAD']); }
  else { fs.rmSync(dir, { recursive: true, force: true }); r = run(root, ['clone', '-q', '--depth', '1', ...(p.branch ? ['-b', p.branch] : []), p.repo, dir], 60_000); }
  if (r.ok && !fs.existsSync(path.join(dir, 'product.md'))) return { dir: null, note: 'The product context is still empty. It fills when the pipelines of the applications run.' };
  if (r.ok) { writeJson(mark, { repo: p.repo, at: Date.now() }); return { dir, note: '', fresh: true }; }
  const why = r.out.split('\n').pop().slice(0, 160); if (have) { writeJson(mark, { ...st, tried: Date.now() }); return { dir, note: `The product context could not be refreshed (${why}). This copy is ${ago(st.at)} old.` }; }
  return { dir: null, note: `The product context could not be read (${why}). Links to other applications are not known. Check that you can open ${p.repo.replace(/\/\/[^@/]+@/, '//')}.` };
}

const save = (d, f, s) => { fs.mkdirSync(path.dirname(path.join(d, f)), { recursive: true }); fs.writeFileSync(path.join(d, f), s); };
export const productMd = (dir) => wholeIn(dir, 'product.md');

// Puts the connections of this application into a product folder and rebuilds product.md from all applications in it.
// source.json says which repository and commit a copy comes from, so an old copy can be seen and two applications with one name are noticed.
export function putInto(dir, cfg, full, root) {
  const pages = cutAll({ [CONNECT]: connections(cfg.application.name, full) });
  const d = path.join(dir, 'catalog', cfg.application.name), f = path.join(d, 'source.json'), was = readJson(f), from = path.basename(git(root, ['remote', 'get-url', 'origin']).trim() || root).replace(/\.git$/, '');
  if (was?.repo && was.repo !== from) throw new Error(`the product context already has an application "${cfg.application.name}" from the repository ${was.repo}. Give this one another application.name in .ctx/config.json`);
  const same = was && fs.readdirSync(d).every((x) => ['source.json', CONNECT, 'connections'].includes(x)) && Object.entries(pages).every(([x, s]) => fs.existsSync(path.join(d, x)) && fs.readFileSync(path.join(d, x), 'utf8') === s), fresh = was && Date.now() - Date.parse(was.date) < 7 * 864e5;
  if (!same || !fresh) { fs.rmSync(d, { recursive: true, force: true }); fs.mkdirSync(d, { recursive: true }); for (const [x, s] of Object.entries(pages)) save(d, x, s); fs.writeFileSync(f, `${JSON.stringify({ repo: from, commit: git(root, ['rev-parse', '--short', 'HEAD']).trim(), date: new Date().toISOString().slice(0, 10) })}\n`); }
  savePages(dir, { 'product.md': productPage(cfg.product.name || 'Product', readApps(path.join(dir, 'catalog')), sources(dir)) });
  return !same;
}
export function sources(dir) { const c = path.join(dir, 'catalog'), o = {}; if (fs.existsSync(c)) for (const a of fs.readdirSync(c)) { const x = readJson(path.join(c, a, 'source.json')); if (x) o[a] = x; } return o; }

// A new product context: a folder with its own Git repository and no code in it.
export function create(dir, name) {
  fs.mkdirSync(dir, { recursive: true }); if (!fs.existsSync(path.join(dir, '.git')) && !git(dir, ['rev-parse', '--show-toplevel']).trim()) git(dir, ['init', '-q', '-b', 'main']);
  const f = path.join(dir, 'README.md'); if (!fs.existsSync(f)) fs.writeFileSync(f, `# ${name || 'Product'}: context of all applications\n\n\`product.md\` and \`catalog/\` are made by the context kit from the repositories of the applications: do not edit them. Run \`node .ctx/ctx.mjs refresh\` in one of the repositories, then commit here.\n\nWhat belongs to no single application is written here by people and their AI tool: ${WRITTEN.map((x) => `\`${x}\``).join(', ')}. The kit reads these pages in every repository.\n`);
  if (!fs.existsSync(path.join(dir, 'product.md'))) fs.writeFileSync(path.join(dir, 'product.md'), `# ${name || 'Product'}: all applications\n`);
}

// For the pipeline, after a merge. Two pipelines can finish at the same moment, so it tries again on the newest version.
export function publish(root, cfg, pages) {
  if (!cfg.product.repo) throw new Error('product.repo in .ctx/config.json is empty.');
  const dir = path.join(stateDir(root), `publish-${process.pid}`), from = (process.env.BUILD_SOURCEVERSION || process.env.GITHUB_SHA || '').slice(0, 9);
  try {
    let r = run(root, ['clone', '-q', '--depth', '20', ...(cfg.product.branch ? ['-b', cfg.product.branch] : []), cfg.product.repo, dir], 120_000); if (!r.ok) throw new Error(`cannot read ${cfg.product.repo}: ${r.out}`);
    for (let i = 0; i < 5; i++) {
      putInto(dir, cfg, pages, root); run(dir, ['add', '-A']); if (run(dir, ['diff', '--cached', '--quiet']).ok) return 'Nothing changed for other applications.';
      r = run(dir, ['-c', 'user.name=ctx pipeline', '-c', 'user.email=ctx@localhost', 'commit', '-qm', `${cfg.application.name}: context${from ? ` from ${from}` : ''}`]); if (!r.ok) throw new Error(r.out);
      r = run(dir, ['push', '-q', 'origin', 'HEAD']); if (r.ok) return `Published the connections of ${cfg.application.name}.`;
      const b = run(dir, ['rev-parse', '--abbrev-ref', 'HEAD']).out, f = run(dir, ['fetch', '-q', 'origin', b]); if (!f.ok) break; run(dir, ['reset', '-q', '--hard', 'FETCH_HEAD']);
    }
    throw new Error(`cannot write to ${cfg.product.repo}: ${r.out}`);
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
}
