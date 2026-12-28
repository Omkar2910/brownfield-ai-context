// The notes of one piece of work, so that it goes on in a new chat without asking the same things again. Kept in .git/ctx on this computer, never committed.
import fs from 'node:fs';
import path from 'node:path';
import { changedFiles, git, readJson, stateDir } from './repo.mjs';

const slug = (s) => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 60) || 'work', dir = (root) => path.join(stateDir(root), 'tasks');
const branch = (root) => git(root, ['branch', '--show-current']).trim();
export const list = (root) => { try { return fs.readdirSync(dir(root)).filter((f) => f.endsWith('.json')).map((f) => ({ f, ...readJson(path.join(dir(root), f), {}) })).sort((a, b) => (a.last < b.last ? 1 : -1)); } catch { return []; } };
const save = (root, t) => { const { f, ...x } = t; fs.mkdirSync(dir(root), { recursive: true }); fs.writeFileSync(path.join(dir(root), f), JSON.stringify({ ...x, last: new Date().toISOString() }, null, 1)); };
// The same request again is the same work: what was agreed stays.
export function begin(root, request, base, lines) {
  const title = request.trim().split('\n')[0].slice(0, 120), f = `${slug(title)}.json`, old = readJson(path.join(dir(root), f), null);
  save(root, { f, title, request: request.trim().slice(0, 20000), base: old?.base || base, branch: branch(root), notes: old?.notes || [], context: lines, done: false });
  for (const t of list(root).slice(20)) fs.rmSync(path.join(dir(root), t.f), { force: true });
  return old?.notes?.length || 0;
}
export const current = (root, query) => { const l = list(root); if (query) return l.find((t) => t.title.toLowerCase().includes(query.toLowerCase())); const b = branch(root); return l.find((t) => !t.done && t.branch === b) || l.find((t) => !t.done); };
export function note(root, text) { const t = current(root); if (!t) throw new Error('No open work. Begin with: start'); t.notes.push({ at: new Date().toISOString(), text: text.trim().slice(0, 2000) }); save(root, t); return t; }
export function close(root) { const t = current(root); if (t) save(root, { ...t, done: true }); }
export function resume(root, query) {
  const t = current(root, query); if (!t) { const l = list(root); return [query ? `No work with "${query}" in its title.` : 'No open work on this computer.', ...(l.length ? ['', 'Earlier:', ...l.slice(0, 8).map((x) => `- ${x.title} (${x.last.slice(0, 10)}${x.done ? ', finished' : ''})`)] : [])]; }
  const ch = [...changedFiles(root, t.base).keys()], b = branch(root);
  return [`# Go on with: ${t.title}`, '', t.request, '', '## Agreed and done so far', ...(t.notes.length ? t.notes.map((n) => `- ${n.at.slice(0, 16).replace('T', ' ')}  ${n.text}`) : ['- nothing was noted']), '', '## Files changed since the start', ...(ch.length ? ch.slice(0, 40).map((f) => `- ${f}`) : ['- none']), ...(b !== t.branch ? ['', `It was begun on branch ${t.branch || '(none)'}. This is ${b || '(none)'}.`] : []), '', '## What the lookup said at the start', ...t.context.slice(0, 60), '', 'Do not ask again what is agreed above. Look at the changed files, then go on with the next open step. The code can have changed: run "start" again when this is older than a day or two.'];
}
