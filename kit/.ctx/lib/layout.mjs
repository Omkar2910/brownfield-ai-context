// How a page is put together. Each page has a reference page in .ctx/pages: which parts it has, in which order, who fills each part and how.
// The program fills its parts again each time. The parts that the AI tool or a person wrote stay, word by word.
import fs from 'node:fs';
import path from 'node:path';
import { read } from './repo.mjs';
import { partsIn, wholeIn } from './parts.mjs';
import { MADE } from './pages.mjs';

export const REFERENCE = '.ctx/pages', FEATURES = 'features';
const START = (t) => `<!-- written: ${t} -->`, END = '<!-- /written -->', BLOCK = /<!-- written: (.+?) -->\n?([\s\S]*?)<!-- \/written -->/g;
const lf = (s) => s.replace(/\r\n/g, '\n'), noFence = (s) => s.replace(/^```[\s\S]*?^```/gm, (m) => m.replace(/[^\n]/g, ''));
export const slug = (s) => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

// The parts of a reference page: a heading, and below it "Filled by: the program" or "Filled by: the AI tool".
export function reference(root, page) {
  return noFence(lf(read(root, `${REFERENCE}/${page}`))).split(/^(?=## )/m).slice(1).map((x) => ({ title: x.match(/^## (.+)/)[1].trim(), ai: /^Filled by:.*\bAI tool\b/im.test(x), program: /^Filled by:.*\bprogram\b/im.test(x) })).filter((x) => x.ai || x.program);
}
const wanted = (root, page) => reference(root, page).filter((x) => x.ai).map((x) => x.title);

// What stands between the marks. A table has its own part inside data.md, so its name belongs to the key.
function blocks(src) {
  const out = new Map(), s = lf(src); let sub = '', tables = false, at = 0;
  for (const m of s.matchAll(BLOCK)) {
    for (const h of s.slice(at, m.index).matchAll(/^(##|###) (.+)$/gm)) if (h[1] === '##') { tables = h[2] === 'Tables'; sub = ''; } else if (tables) sub = h[2];
    at = m.index + m[0].length; const t = m[2].trim(); if (t) out.set(`${sub}\0${m[1]}`, lower(t, sub ? 4 : 2));
  }
  return out;
}
// A heading inside a written part must not end the part: it goes below the heading of the part.
const lower = (t, n) => t.split(/(^```[\s\S]*?^```)/m).map((x, i) => (i % 2 ? x : x.replace(new RegExp(`^#{1,${n}} (?=\\S)`, 'gm'), `${'#'.repeat(n + 1)} `))).join('');
export const hasWritten = (s) => [...lf(s).matchAll(BLOCK)].some((m) => m[2].trim());
const bare = (s) => s.replace(new RegExp(`(?:^#{2,4} (.+)\\n+)?${BLOCK.source}\\n*`, 'gm'), (m, h, t) => (h && h !== t ? `${m.slice(0, m.indexOf('\n'))}\n\n` : ''));
const filled = (level, t, s) => `${level} ${t}\n\n${START(t)}\n${s}\n${END}\n\n`, empty = (t) => `${START(t)}\n${END}\n\n`;

// One page: the program's parts from src, the written ones from what is saved, in the order of the reference page.
function arrange(root, page, src, saved) {
  const parts = reference(root, page), done = blocks(saved), used = new Set(), all = bare(lf(src)).split(/^(?=## )/m), head = all.shift(), out = []; let open = '';
  const made = new Map(all.map((s) => [s.match(/^## (.+)/)[1], `${s.trimEnd()}\n\n`])), top = (t) => done.get(`\0${t}`);
  for (const p of parts) { if (p.ai) { if (top(p.title)) { out.push(filled('##', p.title, top(p.title))); used.add(`\0${p.title}`); } else open += empty(p.title); } else if (made.has(p.title)) { out.push(made.get(p.title)); made.delete(p.title); } }
  out.push(...made.values());
  if (page === 'data.md') { // each table has its own file, and its own written part above the columns
    const ask = wanted(root, 'table.md'), seen = new Set(), i = out.findIndex((s) => s.startsWith('## Tables\n'));
    if (i >= 0) out[i] = out[i].split(/^(?=### )/m).map((s) => { const n = (s.match(/^### (.+)/) || [])[1]; if (!n) return s; seen.add(n); const mine = [...done].filter(([k]) => k.startsWith(`${n}\0`)); mine.forEach(([k]) => used.add(k)); const t = mine.map(([k, v]) => filled('####', k.split('\0')[1], v)).join('') + ask.filter((x) => !done.has(`${n}\0${x}`)).map(empty).join(''); return s.replace(/^### .+\n+/, (h) => `${h.trimEnd()}\n\n${t}`); }).join('');
    for (const [k, v] of done) if (!used.has(k) && k.split('\0')[0]) { used.add(k); out.push(filled('##', `${k.split('\0')[1]}, table ${k.split('\0')[0]} (no longer in the code)`, v)); }
  }
  for (const [k, v] of done) if (!used.has(k)) out.push(filled('##', k.split('\0')[1], v)); // the reference page no longer has this part: nothing that people wrote is thrown away
  return `${head.trimEnd()}\n\n${open}${out.join('')}`.trimEnd() + '\n';
}
export const arranged = (root, cfg, pages) => Object.fromEntries(Object.entries(pages).map(([f, s]) => [f, arrange(root, f, s, wholeIn(path.join(root, cfg.catalog.folder), f))]));

// Every written part that is saved: in which file it stands, and its text. Pages about one feature are written from start to end.
export function written(root, cfg) {
  const dir = path.join(root, cfg.catalog.folder), out = [];
  for (const page of MADE) for (const [f, own] of [[page, true], ...partsIn(dir, page.slice(0, -3)).map((x) => [`${page.slice(0, -3)}/${x}`, false])]) {
    let s; try { s = lf(fs.readFileSync(path.join(dir, f), 'utf8')); } catch { continue; } if (!own && !s.startsWith('<!-- A part of')) continue;
    for (const [k, text] of blocks(s)) out.push({ page: f, title: k.split('\0')[1], sub: k.split('\0')[0], text });
  }
  for (const x of partsIn(dir, FEATURES)) { const s = lf(fs.readFileSync(path.join(dir, FEATURES, x), 'utf8')), name = (s.match(/^# (.+)/m) || [, x])[1]; for (const p of s.split(/^(?=## )/m).slice(1)) { const t = p.slice(p.indexOf('\n') + 1).trim(); if (t) out.push({ page: `${FEATURES}/${x}`, title: p.match(/^## (.+)/)[1], sub: '', name, text: t }); } }
  return out;
}

// For the menu: what each page has, and what nobody has written yet.
export function overview(root, cfg, pages, entries) {
  const have = written(root, cfg), out = [], state = (l) => { const c = l.filter((e) => e.places.some((p) => p.is === 'changed')); return c.length ? `. CODE CHANGED since: ${c.map((e) => e.title || e.id).join(', ')}` : ''; };
  for (const f of MADE) { if (!pages[f]) continue; const ask = wanted(root, f), done = have.filter((x) => x.page === f && !x.sub), miss = ask.filter((t) => !done.some((x) => x.title === t)); if (ask.length) out.push([f, `${ask.length - miss.length} of ${ask.length} written parts`, miss.length ? `missing: ${miss.join(', ')}` : 'complete', state(entries.filter((e) => e.page === f))]); else out.push([f, 'made by the program', 'nothing to write', '']); }
  const t = Object.keys(pages).includes('data.md') ? (pages['data.md'].match(/^### .+$/gm) || []).length : 0, tw = new Set(have.filter((x) => x.sub).map((x) => x.sub)).size; if (t) out.push(['data/<table>.md', `${tw} of ${t} tables explained`, 'explain only the important ones', state(entries.filter((e) => /^data\//.test(e.page)))]);
  const fs_ = [...new Set(have.filter((x) => x.page.startsWith(FEATURES)).map((x) => x.page))]; out.push([`${FEATURES}/<name>.md`, `${fs_.length} feature pages`, fs_.map((x) => x.slice(FEATURES.length + 1, -3)).join(', ') || 'for the few most complex features', state(entries.filter((e) => e.page.startsWith(FEATURES)))]);
  return out;
}
