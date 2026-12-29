// A page that is too long for one reading is saved as a short page and several parts: data.md, data/tables-1.md and so on.
// In memory a page is always whole. Only this file knows about the parts.
import fs from 'node:fs';
import path from 'node:path';

export const LIMIT = 20_000;
const WRITTEN = '<!-- written: ', LIST = 'More of this page', MARK = '<!-- A part of', bytes = (s) => Buffer.byteLength(s);
const slug = (s) => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 40);
// Windows does not allow a few names for files.
const fileOf = (t) => (/^(con|prn|aux|nul|com\d|lpt\d)$/i.test(t) ? `${t}_table` : t.replace(/[^\w.-]+/g, '_').slice(0, 80));
const MINE = /(?:^#### .+\n+)?<!-- written: [\s\S]*?<!-- \/written -->\n*/gm, isRow = (l) => l.startsWith('| ');

// Pieces that can stand alone: a block with its own heading, a diagram, or the rows of a table under their head.
function pieces(body, room) {
  const out = [];
  for (const all of body.split(/^(?=### )/m)) {
    // In a table too long for one file, what people wrote goes with the first piece.
    const mine = bytes(all) > room ? (all.match(MINE) || []).join('') : '', block = mine ? all.replace(MINE, '') : all, first = out.length;
    if (bytes(block) <= room) { out.push({ s: block.trimEnd(), name: (block.match(/^### (.+)/) || [])[1] || '' }); continue; }
    const top = (block.match(/^### .+\n\n/) || [''])[0];
    for (const p of block.slice(top.length).split(/\n\n+(?=\| |```|[A-Z])/)) {
      const l = p.trimEnd().split('\n'), at = l.findIndex(isRow);
      if (at < 0 || bytes(p) <= room) { out.push({ s: `${top}${p.trimEnd()}`, name: at < 0 ? '' : l[at + 2]?.slice(2).split(' | ')[0] || '' }); continue; }
      const head = l.slice(at, at + 2).join('\n'); let rows = [], size = 0; const flush = () => { if (rows.length) out.push({ s: `${top}${head}\n${rows.join('\n')}`, name: rows[0].slice(2).split(' | ')[0], last: rows.at(-1).slice(2).split(' | ')[0] }); rows = []; size = 0; };
      if (at) out.push({ s: l.slice(0, at).join('\n'), name: '' });
      for (const r of l.slice(at + 2)) { if (size + bytes(r) > room) flush(); rows.push(r); size += bytes(r) + 1; } flush();
    }
    if (mine) out[first].s = `${top}${mine}${out[first].s.replace(top, '')}`;
  }
  return out.filter((x) => x.s);
}

// One page as the files it is saved in.
export function cut(name, src, limit = LIMIT) {
  // A table is asked for by its name, so each has a file with this name. The other sections are cut by size. What people wrote stays in the page itself.
  const single = name === 'data.md' ? '## Tables\n' : '\0'; if (!src || (bytes(src) <= limit && !src.includes(`\n${single}`))) return { [name]: src };
  const dir = name.replace(/\.md$/, ''), all = src.split(/^(?=## )/m), head = all.shift(), title = (head.match(/^# (.+)/m) || [, name])[1], room = limit - 1500, out = {}, list = [], used = new Set();
  const order = all.map((s, i) => [bytes(s), i]).sort((a, b) => b[0] - a[0]); let left = bytes(src); const away = new Set(); all.forEach((x, i) => { if (x.startsWith(single)) { away.add(i); left -= bytes(x); } }); for (const [n, i] of order) { if (away.has(i) || all[i].includes(WRITTEN)) continue; if (left <= limit - 2500) break; away.add(i); left -= n; }
  all.forEach((s, i) => {
    if (!away.has(i)) return; const h = s.match(/^## (.+)\n/)[1], groups = []; let g = null;
    for (const p of pieces(s.slice(s.indexOf('\n') + 1).trim(), room)) { if (!g || s.startsWith(single) || g.n + bytes(p.s) > room) groups.push(g = { n: 0, l: [], names: [] }); g.l.push(p.s); g.n += bytes(p.s) + 2; if (p.name) g.names.push(p.name); if (p.last) g.names.push(p.last); }
    if (s.startsWith(single)) {
      const n = new Map(); for (const x of groups) { const t = x.names[0] || 'table', f0 = fileOf(t), k = (n.get(f0) || 0) + 1; n.set(f0, k); x.f = `${dir}/${f0}${k > 1 ? `-${k}` : ''}.md`; out[x.f] = `${MARK} ${name}, made by "ctx catalog" from the code. Only the text between "written" and "/written" stays -->\n# ${title}: table ${t}${k > 1 ? `, part ${k}` : ''}\n\n## ${h}\n\n${x.l.join('\n\n')}\n`; }
      if (groups.length > 120) list.push(`| ${h} | \`${dir}/<table>.md\` | ${groups.length} files, one for each table |`); else for (const x of groups) list.push(`| ${h} | \`${x.f}\` | ${x.names[0]} |`); return;
    }
    let base = slug(h); while (used.has(base)) base += '-b'; used.add(base);
    groups.forEach((x, k) => { const f = `${dir}/${base}${groups.length > 1 ? `-${k + 1}` : ''}.md`; out[f] = `${MARK} ${name}, made by "ctx catalog" from the code. Only the text between "written" and "/written" stays -->\n# ${title}: ${h}${groups.length > 1 ? `, part ${k + 1} of ${groups.length}` : ''}\n\n## ${h}\n\n${x.l.join('\n\n')}\n`; list.push(`| ${[h, `\`${f}\``, x.names.length ? `${x.names[0].slice(0, 80)}${x.names.length > 1 ? ` to ${x.names.at(-1).slice(0, 80)}` : ''}` : ''].join(' | ')} |`); });
  });
  return { [name]: `${head}${all.filter((_, i) => !away.has(i)).map((s) => `${s.trimEnd()}\n\n`).join('')}## ${LIST}\n\nThese parts are in files of their own. Open only the one you need.\n\n| Section | File | From, to |\n|---|---|---|\n${list.join('\n')}\n`, ...out };
}
export const cutAll = (pages, limit) => Object.assign({}, ...Object.entries(pages).map(([f, s]) => cut(f, s, limit)));

// The whole page again. get reads one file, list gives the parts of a folder.
export function whole(name, get, list) {
  const s = get(name); if (!s.includes(`\n## ${LIST}\n`)) return s; const dir = name.replace(/\.md$/, '');
  return [s.slice(0, s.indexOf(`\n## ${LIST}\n`)).trimEnd(), ...list(dir).sort((a, b) => a.localeCompare(b, 'en', { numeric: true })).map((f) => get(`${dir}/${f}`)).filter((x) => x.startsWith(MARK)).map((x) => x.slice(x.indexOf('\n## ') + 1).trimEnd())].join('\n\n') + '\n';
}
export const wholeIn = (folder, name) => whole(name, (f) => { try { return fs.readFileSync(path.join(folder, f), 'utf8'); } catch { return ''; } }, (d) => partsIn(folder, d));
export function partsIn(folder, d) { try { return fs.readdirSync(path.join(folder, d)).filter((f) => f.endsWith('.md')); } catch { return []; } }
export const isPart = (folder, f) => { try { return fs.readFileSync(path.join(folder, f), 'utf8').startsWith(MARK); } catch { return false; } };
// Saves pages in their files and takes out parts that are no longer needed. Files that this program did not make stay.
export function save(folder, pages) {
  const files = cutAll(pages), changed = [];
  for (const [f, s] of Object.entries(files)) { const p = path.join(folder, f), old = fs.existsSync(p) ? fs.readFileSync(p, 'utf8') : null; if (old === s) continue; if (old !== null && f.includes('/') && !old.startsWith(MARK)) throw new Error(`${f} was written by a person, and this program needs the same name for a part of ${f.split('/')[0]}.md. Give your file another name.`); fs.mkdirSync(path.dirname(p), { recursive: true }); fs.writeFileSync(p, s); changed.push(f); }
  for (const n of Object.keys(pages)) { const d = n.replace(/\.md$/, ''); for (const f of partsIn(folder, d)) if (!files[`${d}/${f}`] && isPart(folder, `${d}/${f}`)) { fs.rmSync(path.join(folder, d, f)); changed.push(`${d}/${f} (removed)`); } try { fs.rmdirSync(path.join(folder, d)); } catch { /* not empty, or not there */ } }
  return changed;
}
