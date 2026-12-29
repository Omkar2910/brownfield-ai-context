// The folder above several repositories, opened as one workspace in the AI tool. It needs a few lines of its own, because tools read AGENTS.md there and not in the folders below.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { git, loadConfig, readJson } from './repo.mjs';
import { rows, tbl } from './pages.mjs';

const A = '<!-- ctx:workspace:start -->', B = '<!-- ctx:workspace:end -->', LIST = '.ctx-workspace.json', sha = (s) => crypto.createHash('sha256').update(s).digest('hex').slice(0, 16);
export const kitRepos = (dir) => { try { return fs.readdirSync(dir, { withFileTypes: true }).filter((e) => e.isDirectory() && fs.existsSync(path.join(dir, e.name, '.ctx/ctx.mjs'))).map((e) => path.join(dir, e.name)); } catch { return []; } };
export const hasNote = (dir) => { try { return fs.readFileSync(path.join(dir, 'AGENTS.md'), 'utf8').includes(A); } catch { return false; } };
export const above = (cwd) => { const top = git(cwd, ['rev-parse', '--show-toplevel']).trim(); return top && fs.existsSync(path.join(top, '.ctx/ctx.mjs')) ? path.dirname(top) : cwd; };

export function note(dir) {
  const list = kitRepos(dir).map((d) => {
    let c; try { c = loadConfig(d); } catch { return null; } const n = path.basename(d), f = path.join(d, c.catalog.folder, 'application.md'), inv = fs.existsSync(f) ? rows(n, 'application.md', fs.readFileSync(f, 'utf8')).filter((r) => r.section === 'Inventory') : [], get = (k) => { const v = inv.find((r) => r.cells.Field === k)?.cells.Value || ''; return v === 'not filled in' ? '' : v; };
    return [n, c.application.name || n, get('Type'), get('Purpose').slice(0, 160)];
  }).filter(Boolean), one = list[0]?.[0] || '<repository>';
  return `${A}\n## Repositories in this folder\n\n${tbl(['Folder', 'Application', 'Type', 'What it is for'], list)}\n\n- What the person says is about this software, unless it clearly is not.\n- Start with the skill that fits: \`ctx-story\` to build or change something, \`ctx-bug\` when something is wrong or slow, \`ctx-screen\` for a screen, \`ctx-refactor\` to clean up or upgrade, \`ctx-explain\` for a question, \`ctx-impact\` for what a change would break, \`ctx-architecture\` for the big picture, \`ctx-rules\` for business rules or something to remember, \`ctx-create-context\` to create or refresh the context, \`ctx-detail-pages\` for explanations on its pages.\n- The skills look things up first. Which application is it about? \`node ${one}/.ctx/ctx.mjs find <words>\` searches all of them. Then \`node ${one}/.ctx/ctx.mjs start "<the request>"\`, with the folder of the application concerned. A request with a screen and a service in it needs both.\n- Read the \`AGENTS.md\` of a repository before you change something in it. Each repository has its own branch and its own pull request.\n${B}\n`;
}
// Writes the note and, where the kit is copied as files, the skills. Text that people wrote around it stays.
export function workspace(dir) {
  const repos = kitRepos(dir), out = []; if (!repos.length) throw new Error(`No repository with the kit in ${dir}.`);
  const f = path.join(dir, 'AGENTS.md'), old = fs.existsSync(f) ? fs.readFileSync(f, 'utf8') : '', block = note(dir), next = old.includes(A) ? `${old.slice(0, old.indexOf(A))}${block}${old.slice(old.indexOf(B) + B.length).replace(/^\n/, '')}` : `${old ? `${old.trimEnd()}\n\n` : ''}${block}`;
  if (next !== old) { fs.writeFileSync(f, next); out.push(`${old ? 'changed' : 'added'} ${f}`); }
  const was = readJson(path.join(dir, LIST), {}) || {}, now = {}, from = repos.find((d) => ['.claude/skills/ctx-story', '.github/skills/ctx-story', '.agents/skills/ctx-story'].some((s) => fs.existsSync(path.join(d, s))));
  if (from) for (const x of Object.keys(readJson(path.join(from, '.ctx/manifest.json'), {})?.files || {}).filter((x) => /^\.(claude|github|agents)\/(skills|agents)\//.test(x) && fs.existsSync(path.join(from, x)))) {
    const s = fs.readFileSync(path.join(from, x), 'utf8'), to = path.join(dir, x), cur = fs.existsSync(to) ? fs.readFileSync(to, 'utf8') : null;
    if (cur !== null && cur !== s && sha(cur) !== was[x]) { out.push(`kept    ${to} (edited here)`); continue; } now[x] = sha(s); if (cur === s) continue; fs.mkdirSync(path.dirname(to), { recursive: true }); fs.writeFileSync(to, s); out.push(`${cur === null ? 'added  ' : 'updated'} ${to}`);
  }
  for (const x of Object.keys(was)) if (!now[x]) { const to = path.join(dir, x); if (fs.existsSync(to) && sha(fs.readFileSync(to, 'utf8')) === was[x]) { fs.rmSync(to); out.push(`removed ${to}`); } }
  if (Object.keys(now).length) fs.writeFileSync(path.join(dir, LIST), `${JSON.stringify(now, null, 1)}\n`); else fs.rmSync(path.join(dir, LIST), { force: true });
  const files = out.filter((x) => /^(added  |updated|removed) .*(skills|agents)/.test(x)); return out.length ? [...out.filter((x) => !files.includes(x)), ...(files.length ? [`${files.length} files of the skills and agents added or updated in ${dir}`] : [])] : ['The workspace folder was already up to date.'];
}
