// One command for a folder with several repositories, for teams without a pipeline: writes the pages of each again and puts them into the product context folder.
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { git, loadConfig } from './repo.mjs';
import { create } from './shared.mjs';
import { workspace, hasNote } from './workspace.mjs';

const has = (d) => fs.existsSync(path.join(d, '.ctx/ctx.mjs'));
export function refresh({ into, fresh, any } = {}) {
  const here = git(process.cwd(), ['rev-parse', '--show-toplevel']).trim() || process.cwd(), up = has(here) ? path.dirname(here) : here, dirs = fs.readdirSync(up, { withFileTypes: true }).filter((e) => e.isDirectory()).map((e) => path.join(up, e.name)), out = [];
  const first = has(here) ? loadConfig(here).product.name : '', repos = dirs.filter(has).filter((d) => { try { const n = loadConfig(d).product.name; return !first || !n || n === first; } catch { return true; } }); if (!repos.length) throw new Error(`No repository with the kit in ${up}.`);
  const names = repos.map((d) => { try { return loadConfig(d).product; } catch { return {}; } }), name = names.map((p) => p.name).find(Boolean), given = into || fresh, set = repos.map((d, i) => names[i].folder && path.resolve(d, names[i].folder)).find((x) => x && fs.existsSync(x));
  let dir = given ? path.resolve(given) : set || dirs.find((d) => fs.existsSync(path.join(d, 'product.md')) && fs.existsSync(path.join(d, 'catalog'))); if (fresh) { create(dir, name); out.push(`Product context: ${dir}`); }
  let bad = 0; const skipped = [];
  for (const d of repos) {
    const n = path.basename(d); let cfg; try { cfg = loadConfig(d); } catch (e) { out.push(`${n}: ${e.message}`); bad++; continue; }
    // Only a clean copy of the main branch goes into the product context: others should not see unfinished work.
    const branch = git(d, ['rev-parse', '--abbrev-ref', 'HEAD']).trim(), main = cfg.baseBranch ? [cfg.baseBranch] : [git(d, ['rev-parse', '--abbrev-ref', 'origin/HEAD']).trim().replace(/^origin\//, ''), 'main', 'master', 'develop'], dirty = git(d, ['status', '--porcelain', '--', '.', `:(exclude)${cfg.catalog.folder}`, ':(exclude).ctx']).trim(), ok = dir && (any || (main.includes(branch) && !dirty));
    const r = spawnSync(process.execPath, ['.ctx/ctx.mjs', 'catalog', ...(ok ? ['--into', dir] : [])], { cwd: d, encoding: 'utf8' }); if (r.status) { out.push(`${n}: ${(r.stderr || r.stdout).trim().split('\n')[0]}`); bad++; continue; }
    const w = r.stdout.split('\n').find((l) => /^Written|^The catalogue was/.test(l)) || ''; out.push(`${n}: ${w.replace(/^Written in \S+: /, 'updated ').replace('The catalogue was already up to date.', 'pages were up to date')}${ok ? '; copied into the product context' : ''}`);
    if (dir && !ok) skipped.push(`${n} (${dirty ? 'changes that are not committed' : `on branch ${branch}`})`);
    if (dir && !cfg.product.folder && !cfg.product.repo) { const f = path.join(d, '.ctx/config.json'), j = JSON.parse(fs.readFileSync(f, 'utf8')); (j.product ||= {}).folder = path.relative(d, dir).split(path.sep).join('/'); fs.writeFileSync(f, `${JSON.stringify(j, null, 2)}\n`); }
  }
  if (skipped.length) out.push(`Not copied into the product context: ${skipped.join(', ')}. The older copy stays. Copy them from the main branch, or add --any-branch.`);
  if (dir) { const c = path.join(dir, 'catalog'), apps = repos.map((d) => { try { return loadConfig(d).application.name || path.basename(d); } catch { return ''; } }), others = fs.existsSync(c) ? fs.readdirSync(c).filter((a) => !apps.includes(a)) : []; if (others.length) out.push(`In the product context, but not open here: ${others.join(', ')}. Their copies were not updated. Is one of them gone? Then delete its folder there.`); out.push(`Now commit: the pages in each repository, and ${path.relative(process.cwd(), dir) || dir}.`); } else out.push('No product context folder. The repositories read each other directly while they lie next to each other. For people who open only one: refresh --new ../product-context');
  if (hasNote(up)) out.push(...workspace(up).filter((l) => !/up to date/.test(l))); else if (repos.length > 1) out.push('Do you open this folder as one workspace in your AI tool? Then run once: workspace');
  return { out, bad };
}
