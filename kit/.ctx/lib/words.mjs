// The words of each code file, kept between lookups. One line for a file: size and time, path, number of words, then every word with its count.
import fs from 'node:fs';
import path from 'node:path';
import { stateDir, read } from './repo.mjs';

const VERSION = 'ctx-words 2';
// The licence at the top of a file is in every file, and its words lead nowhere.
export function body(s) {
  s = s.replace(/^\s*\/\*[\s\S]*?\*\//, ''); const m = s.match(/^\s*(?:<\?xml[^>]*>\s*)?(<!--[\s\S]*?-->|(?:[ \t]*(?:--|#|\/\/).*\r?\n){3,})/);
  return m && /licen[cs]e|copyright/i.test(m[1]) ? s.slice(m[0].length) : s;
}
// words: the function that splits a text. Gives for each file the number of words and how often the asked ones occur.
export function wordIndex(root, ix, files, words) {
  const cf = path.join(stateDir(root), 'words.txt'), old = new Map(); let src = ''; try { src = fs.readFileSync(cf, 'utf8'); } catch { /* the first time */ }
  if (src.startsWith(`${VERSION}\n`)) for (const l of src.split('\n').slice(1)) { const a = l.indexOf('\t'), b = l.indexOf('\t', a + 1); if (a > 0) old.set(l.slice(a + 1, b), l); }
  let fresh = false; const lines = files.map((f) => {
    const sig = ix.files[f]?.s || (() => { try { const s = fs.statSync(path.join(root, f)); return `${Math.round(s.mtimeMs)}:${s.size}`; } catch { return '-'; } })(), was = old.get(f); if (was?.startsWith(`${sig}\t`)) return was; fresh = true;
    const n = new Map(), t = words(body(read(root, f).slice(0, 120_000))); for (const w of t) n.set(w, (n.get(w) || 0) + 1);
    return `${sig}\t${f}\t${t.length}\t ${[...n].map(([w, c]) => `${w}:${c}`).join(' ')} `;
  });
  if (fresh) try { const t = `${cf}.${process.pid}`; fs.writeFileSync(t, `${VERSION}\n${lines.join('\n')}\n`); fs.renameSync(t, cf); } catch { /* only slower next time */ }
  const len = lines.map((l) => { const b = l.indexOf('\t', l.indexOf('\t') + 1); return Number(l.slice(b + 1, l.indexOf('\t', b + 1))); });
  return { len, count: (i, w) => { const l = lines[i], a = l.indexOf(` ${w}:`); return a < 0 ? 0 : Number(l.slice(a + w.length + 2, l.indexOf(' ', a + 1))); } };
}
