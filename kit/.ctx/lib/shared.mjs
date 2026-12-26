// The product context: one Git repository with the catalogues of all applications. Nobody clones it by hand.
// Reading: a copy inside .git/ctx, fetched with the Git sign-in the person already has. Writing: only the pipeline.
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { stateDir, readJson, writeJson } from './repo.mjs';
import { readApps, productPage } from './product.mjs';

const run = (cwd, args, ms = 25_000) => { const r = spawnSync('git', args, { cwd, encoding: 'utf8', timeout: ms, env: { ...process.env, GIT_TERMINAL_PROMPT: '0', GCM_INTERACTIVE: 'never' } }); return { ok: r.status === 0, out: `${r.stdout || ''}${r.stderr || ''}`.trim() || (r.error ? String(r.error.message) : '') }; };
const ago = (t) => { const h = (Date.now() - t) / 36e5; return h < 1 ? 'less than an hour' : h < 48 ? `${Math.round(h)} hours` : `${Math.round(h / 24)} days`; };

export function product(root, cfg, { force = false } = {}) {
  const p = cfg.product, local = p.folder && path.resolve(root, p.folder);
  if (local && fs.existsSync(path.join(local, 'product.md'))) return { dir: local, note: '' };
  if (!p.repo) return { dir: null, note: 'No product context is set up (product.repo in .ctx/config.json), so links to other applications are not known.' };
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

// Puts this application's pages into a product folder and rebuilds product.md from all applications in it.
export function putInto(dir, cfg, pages) {
  const d = path.join(dir, 'catalog', cfg.application.name); fs.rmSync(d, { recursive: true, force: true }); fs.mkdirSync(d, { recursive: true });
  for (const [f, s] of Object.entries(pages)) fs.writeFileSync(path.join(d, f), s);
  fs.writeFileSync(path.join(dir, 'product.md'), productPage(cfg.product.name || 'Product', readApps(path.join(dir, 'catalog'))));
}

// For the pipeline, after a merge. Two pipelines can finish at the same moment, so it tries again on the newest version.
export function publish(root, cfg, pages) {
  if (!cfg.product.repo) throw new Error('product.repo in .ctx/config.json is empty.');
  const dir = path.join(stateDir(root), `publish-${process.pid}`), from = (process.env.BUILD_SOURCEVERSION || process.env.GITHUB_SHA || '').slice(0, 9);
  try {
    let r = run(root, ['clone', '-q', '--depth', '20', ...(cfg.product.branch ? ['-b', cfg.product.branch] : []), cfg.product.repo, dir], 120_000); if (!r.ok) throw new Error(`cannot read ${cfg.product.repo}: ${r.out}`);
    for (let i = 0; i < 5; i++) {
      putInto(dir, cfg, pages); run(dir, ['add', '-A']); if (run(dir, ['diff', '--cached', '--quiet']).ok) return 'Nothing changed for other applications.';
      r = run(dir, ['-c', 'user.name=ctx pipeline', '-c', 'user.email=ctx@localhost', 'commit', '-qm', `${cfg.application.name}: context${from ? ` from ${from}` : ''}`]); if (!r.ok) throw new Error(r.out);
      r = run(dir, ['push', '-q', 'origin', 'HEAD']); if (r.ok) return `Published ${Object.keys(pages).length} pages of ${cfg.application.name}.`;
      const b = run(dir, ['rev-parse', '--abbrev-ref', 'HEAD']).out, f = run(dir, ['fetch', '-q', 'origin', b]); if (!f.ok) break; run(dir, ['reset', '-q', '--hard', 'FETCH_HEAD']);
    }
    throw new Error(`cannot write to ${cfg.product.repo}: ${r.out}`);
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
}
