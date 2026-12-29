// The pages that people and their AI tool write beside rules.md: known traps and repairs, words, decisions, and flows.
// The program checks that every place and name in them still exists, and marks rows whose code changed.
import fs from 'node:fs';
import path from 'node:path';
import { read, git, matchAny, globRe, readJson } from './repo.mjs';
import { rows, WRITTEN, RULES } from './pages.mjs';
import { written as parts, slug } from './layout.mjs';
import { placer, moved, writeSaved, SAVED, PLACE } from './rules.mjs';

export const PAGES = WRITTEN.filter((f) => f !== RULES);
const LINE = /[\w@./-]+\.\w+:\d+/, CONFIRMED = /^confirmed (.+) (\d{4}-\d\d-\d\d)$/i, OK = /^(code|confirmed .+ \d{4}-\d\d-\d\d)$/i;
const text = (c) => c['Looks right'] ? `Looks right: ${c['Looks right']}. Really: ${c.Really || ''}` : c.Use ? `${c.For || ''}: use ${c.Use}${c.Not ? `, not ${c.Not}` : ''}` : c.Decision || c.Meaning || c['What happens'] || c.What || '';

// src: read from somewhere else, for example the product context or an earlier commit.
export function load(root, cfg, { folder, check = true } = {}) {
  const dir = folder ?? path.join(root, cfg.catalog.folder), out = { entries: [], bad: [], files: [] }, p = check && placer(root, cfg), known = new Map();
  const exists = (n) => { if (!known.has(n)) known.set(n, !!git(root, ['grep', '-lwF', '--untracked', '-e', n, '--', '.', `:(exclude)${cfg.catalog.folder}`, ':(exclude).ctx/facts', ':(exclude)*.md']).trim()); return known.get(n); };
  for (const f of PAGES) {
    const file = path.join(dir, f); if (!fs.existsSync(file)) continue; const src = fs.readFileSync(file, 'utf8'); out.files.push(f); const say = (m) => out.bad.push({ page: f, msg: m }), status = new Map(), ids = new Set();
    let h = ''; for (const l of src.split('\n')) { const a = l.match(/^## (.+)/); if (a) h = a[1]; const b = l.match(/^\**Status:?\**:?\s*(.+)$/i); if (b && !status.has(h)) status.set(h, b[1].trim()); }
    for (const r of rows('', f, src)) {
      const c = r.cells, flow = f === 'flows.md', own = (!c.Application || c.Application === cfg.application.name) && (f !== 'glossary.md' || !c.Owner || c.Owner === cfg.application.name), id = flow ? `${r.section.split(' ')[0]} step ${c.Step || '?'}` : c.Id || c.Term || ''; if (!id || (flow && !c['What happens'])) { if (!flow) say(`a row has no ${f === 'glossary.md' ? 'Term' : 'Id'}: ${r.line.slice(0, 80)}`); continue; }
      const e = { page: f, id, title: flow ? r.section : '', repair: /repair/i.test(r.section), text: text(c), why: c.Why || '', where: c.Where || c['In the code'] || '', status: (flow ? status.get(r.section) : c.Status) || '', cells: c, line: r.line, places: [], names: [] }; e.by = (e.status.match(CONFIRMED) || [])[1]; e.date = (e.status.match(CONFIRMED) || [])[2]; out.entries.push(e);
      if (!check) continue; if (ids.has(id)) say(`${id} is used twice`); ids.add(id); if (!e.text) say(`${id}: the text is empty`);
      if (!e.repair && !OK.test(e.status)) say(`${id}: status must be "code" or "confirmed <name> <2027-01-31>"${flow ? `. Write it below the heading: Status: code` : ''}`);
      if (e.repair && !e.status) say(`${id}: write the status, for example "open", "planned <ticket>" or "done 2027-01-31"`);
      if (!own || /^done/i.test(e.status)) continue;
      const got = p.places(id, e.where, `${f} ${id}`); e.places = got.places; got.bad.forEach(say);
      for (const w of e.where.replace(PLACE, '').split(/[,;]/).map((x) => x.replace(/`/g, '').trim()).filter((x) => { const o = f === 'glossary.md' && x.match(/^([\w.-]+):\s*\S/); return !o || o[1] === cfg.application.name; }).map((x) => (f === 'glossary.md' ? x.replace(/^[\w.-]+:\s*(?=\S)/, '') : x)).filter((x) => x && !/\s/.test(x) && !LINE.test(x))) { const bare = w.replace(/\(\)$/, ''); e.names.push(bare); const hit = /[*{]/.test(bare) ? p.all.some((x) => globRe(bare).test(x)) : p.all.includes(bare) || p.all.some((x) => x.startsWith(`${bare.replace(/\/$/, '')}/`) || x.endsWith(`/${bare}`)) || bare.split('.').every(exists); if (!hit) say(`${id}: not found in the code: ${w}`); }
    }
  }
  // The parts of the other pages that are written, not counted: what a block is for, one request step by step, a page about one feature.
  if (check && folder === undefined) for (const x of parts(root, cfg)) {
    const id = `${x.page.replace(/\.md$/, '')}/${slug(x.title)}`, where = x.text.replace(/https?:\/\/\S+/g, ''), status = (x.text.match(/^\**Status:?\**:?\s*(.+)$/im) || [])[1]?.trim() || '', got = p.places(id, where, `${x.page} ${id}`), say = (m) => out.bad.push({ page: x.page, msg: `${id}: ${m}` });
    const e = { page: x.page, id, title: x.title, part: true, text: `"${x.title}" describes this${x.name ? `. Feature: ${x.name}` : ''}`, name: x.name || '', why: '', where: `${cfg.catalog.folder}/${x.page}`, status, cells: {}, line: '', lines: x.text.split('\n'), places: got.places, names: [] }; [, e.by, e.date] = status.match(CONFIRMED) || [];
    if (!OK.test(status)) say('end this part with a line "Status: code", or "Status: confirmed <name> <2027-01-31>" after a person said yes'); if (!got.places.length && !got.bad.length && !e.by) say('names no place in the code. Write the file and line behind the statements, such as OrderService.java:88');
    got.bad.forEach((m) => out.bad.push({ page: x.page, msg: m })); out.entries.push(e); if (!out.files.includes(x.page)) out.files.push(x.page);
  }
  return out;
}
export const changed = (w) => w.entries.filter((e) => e.places.some((p) => p.is === 'changed'));
export const unsaved = (w) => w.entries.filter((e) => e.places.some((p) => p.is === 'new'));

// Remembers the code behind each row and lets line numbers follow it. Changed code is only accepted for the rows that are named.
export function save(root, cfg, ids = [], { only = false } = {}) {
  let w = load(root, cfg); const mv = w.entries.filter((e) => e.places.some((p) => p.is === 'moved')), all = readJson(path.join(root, SAVED), {}) || {}, out = Object.fromEntries(Object.entries(all).filter(([k]) => !/\.md /.test(k))), held = [];
  for (const e of mv) { const f = path.join(root, cfg.catalog.folder, e.page); fs.writeFileSync(f, fs.readFileSync(f, 'utf8').split('\n').map((l) => (l === e.line || e.lines?.includes(l.replace(/\r$/, '')) ? moved(l, e.places) : l)).join('\n')); }
  for (const e of w.entries) for (const p of e.places) { const key = `${e.page} ${e.id}`, ok = p.is !== 'changed' || ids.includes(e.id); if (only && p.is === 'new') continue; if (!ok && !held.includes(e.id)) held.push(e.id); (out[key] ||= []).push({ file: p.file, line: p.to || p.line, text: ok ? p.now && (p.is === 'moved' ? p.was : p.now) : p.was }); }
  if (Object.keys(out).length || Object.keys(all).length) writeSaved(root, out); if (mv.length) w = load(root, cfg); return { ...w, held, moved: mv.length };
}

// Rows for these files: named by line, by file, by folder, or by the class in the file.
export const forFiles = (w, files, decl = () => []) => w.entries.filter((e) => e.page !== 'glossary.md' && (e.places.some((p) => files.includes(p.file)) || e.names.some((n) => files.some((f) => f === n || f.endsWith(`/${n}`) || (n.includes('/') && (matchAny(f, [n]) || f.startsWith(`${n.replace(/\/$/, '')}/`))) || decl(f).includes(n.split('.')[0])))));
export const entryLine = (e, app = '') => `- ${app ? `**${app}** ` : ''}${e.title ? `${e.title}, ${e.id.replace(/^\S+ /, '')}` : e.id}: ${e.text}${e.why ? ` Why: ${e.why}` : ''} (${[e.where, e.repair ? `to be repaired, ${e.status}` : e.by ? `confirmed by ${e.by}` : 'not confirmed', e.places.some((p) => p.is === 'changed') ? 'THE CODE CHANGED SINCE, check it' : ''].filter(Boolean).join('; ')})`;
// The names of a glossary row that are in this application.
const here = (e, cfg) => (e.cells.Owner && e.cells.Owner !== cfg.application.name && !e.where.includes(':') ? [] : e.where.replace(/`/g, '').split(/[,;]/).map((y) => y.trim()).filter((y) => !/^[\w.-]+:\s*\S/.test(y) || y.startsWith(`${cfg.application.name}:`)).map((y) => y.replace(/^[\w.-]+:\s*(?=\S)/, '')));
// Meanings of columns and tables, for data.md.
export function meanings(root, cfg) { const m = {}; if (read(root, `${cfg.catalog.folder}/glossary.md`)) for (const e of load(root, cfg, { check: false }).entries) if (e.page === 'glossary.md') for (const x of here(e, cfg)) if (/^\w+(\.\w+)?$/.test(x)) m[x] = `${e.text}${e.by ? '' : ' (not confirmed)'}`; return m; }
export const classes = (root, cfg) => { const m = {}; if (read(root, `${cfg.catalog.folder}/glossary.md`)) for (const e of load(root, cfg, { check: false }).entries) if (e.cells['Data class']) for (const x of here(e, cfg)) m[x] = e.cells['Data class']; return m; };
