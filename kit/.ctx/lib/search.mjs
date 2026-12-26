// Turns the words of a ticket into likely files. Pointers only: the agent still reads the code.
import path from 'node:path';
import { git, read, isTest, esc } from './repo.mjs';

const STOP = new Set(`a about above add added after all allow also an and any are as at be because been before being but by can cannot change changed click could create currently description did do does doing done each edit error expected feature field file fix for form from get has have how if in into is issue it its just last let like list make may more must need new no not now of on one only open or other our out page please problem remove result same save screen see select set should show shown so some steps still such than that the their them then there these they this those to try two type under up update use used user users using value values view want was way we were what when where which while who will with without work working wrong would you your`.split(' '));
export const words = (s) => (s.replace(/([a-z0-9])([A-Z])/g, '$1 $2').toLowerCase().match(/[a-z][a-z0-9]{2,}/g) || []);
const root = (w) => w.replace(/(ies)$/, 'y').replace(/(sses)$/, 'ss').replace(/([^s])s$/, '$1').replace(/(ing|ed)$/, '');

export function terms(rootDir) {
  const out = [];
  for (const l of read(rootDir, '.ctx/terms.md').split('\n')) {
    const c = l.split('|').map((x) => x.trim()); if (c.length < 4 || /^-+$/.test(c[1]) || /^word/i.test(c[1])) continue;
    out.push({ words: c[1].split(/[,/]/).map((x) => x.trim().toLowerCase()).filter(Boolean), meaning: c[2], code: [...c[3].matchAll(/`([^`]+)`/g)].map((m) => m[1]) });
  }
  return out;
}

export function find(ix, text, limit = 12) {
  const low = text.toLowerCase(), score = new Map(), why = new Map();
  const add = (f, s, w) => { score.set(f, (score.get(f) || 0) + s); const a = why.get(f) || []; if (!a.includes(w)) a.push(w); why.set(f, a); };
  // Names written in the ticket: classes, files, endpoints.
  const names = [...new Set([...text.matchAll(/\b[A-Z][a-z0-9]+(?:[A-Z][A-Za-z0-9]*)+\b|\b[\w-]+(?:\.[\w-]+)+\b|\b[a-z]+(?:[A-Z][a-z0-9]+)+\b/g)].map((m) => m[0]))];
  const hitTerms = [];
  for (const t of terms(ix.root)) if (t.words.some((w) => new RegExp(`\\b${esc(w)}`, 'i').test(low))) { hitTerms.push(t); names.push(...t.code); }
  for (const n of names) for (const [f, e] of Object.entries(ix.files)) if ((e.decl || []).includes(n) || path.posix.basename(f) === n) add(f, 12, `names ${n}`);
  // Rare words in the path or in declared names.
  const count = new Map(); for (const w of words(text)) if (!STOP.has(w)) { const r = root(w); if (r.length > 2) count.set(r, (count.get(r) || 0) + 1); }
  const docs = [], df = new Map();
  for (const f of ix.all) {
    if (/\.(md|txt|adoc)$/i.test(f)) continue;
    const t = new Set(words(f).map(root)), d = new Set((ix.files[f]?.decl || []).flatMap(words).map(root)), b = new Set(words(path.posix.basename(f)).map(root));
    const h = [...count.keys()].filter((w) => t.has(w) || d.has(w)); if (!h.length) continue;
    docs.push([f, h, b]); for (const w of h) df.set(w, (df.get(w) || 0) + 1);
  }
  const N = ix.all.length;
  for (const [f, h, b] of docs) { let s = 0; for (const w of h) s += Math.log(N / df.get(w)) * (b.has(w) ? 1.6 : 0.8); add(f, s * (h.length / Math.sqrt(count.size || 1)), h.slice(0, 5).join(' ')); }
  // Screen text: an English label in the ticket leads to its key, and the key to the screens that show it.
  for (const tf of ix.all.filter((f) => /(i18n|translations?|locales?|lang)\/.*\ben\b[^/]*\.json$/i.test(f)).slice(0, 3)) {
    let j; try { j = JSON.parse(read(ix.root, tf)); } catch { continue; }
    const hits = []; const walk = (o, k) => { for (const [a, v] of Object.entries(o)) typeof v === 'string' ? v.length > 7 && v.length < 90 && low.includes(v.toLowerCase()) && hits.push([k ? `${k}.${a}` : a, v]) : v && typeof v === 'object' && walk(v, k ? `${k}.${a}` : a); };
    walk(j, '');
    for (const [k, v] of hits.sort((a, b) => b[1].length - a[1].length).slice(0, 8)) {
      const fs2 = git(ix.root, ['grep', '-lF', '--untracked', k, '--', '*.html', '*.ts', '*.tsx', '*.jsx', '*.vue', '*.js']).split('\n').filter(Boolean);
      if (fs2.length < 25) for (const f of fs2) add(f, 9 / Math.log2(fs2.length + 1), `shows "${v}"`);
    }
  }
  // Quoted text and codes in the ticket, searched in the files.
  for (const q of [...text.matchAll(/["'`]([^"'`\n]{5,80})["'`]|\b([a-z]+(?:[._-][a-z0-9]+){2,})\b/g)].map((m) => m[1] || m[2]).slice(0, 8)) {
    const fs2 = git(ix.root, ['grep', '-lF', '--untracked', q]).split('\n').filter(Boolean); if (fs2.length < 25) for (const f of fs2) add(f, 10 / Math.log2(fs2.length + 1), `contains "${q.slice(0, 40)}"`);
  }
  const out = [...score].map(([file, s]) => ({ file, score: s * (isTest(file) ? 0.5 : /\.(json|xml|scss|css|properties)$/.test(file) ? 0.5 : 1), why: why.get(file) }));
  out.sort((a, b) => b.score - a.score || (a.file < b.file ? -1 : 1));
  const top = out[0]?.score || 0;
  return { terms: hitTerms, hits: out.filter((o) => o.score > top * 0.25).slice(0, limit), weak: top < 6 };
}

export function components(ix, q) {
  const want = words(q).map(root), out = [];
  for (const [f, e] of Object.entries(ix.files)) for (const c of e.comps || []) {
    const w = words(c).concat(words(f)).map(root); const n = want.filter((x) => w.includes(x)).length;
    if (!want.length || n) out.push({ name: c, file: f, used: [...(ix.usedBy.get(f) || [])].filter((u) => !isTest(u)).length, n });
  }
  return out.sort((a, b) => b.n - a.n || b.used - a.used);
}
