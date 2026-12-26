// Given files, what else is involved? Three independent signals: code links, Git history, other repos.
import path from 'node:path';
import { isTest } from './repo.mjs';

const GENERIC = /(^|\/)(package\.json|pom\.xml|build\.gradle(\.kts)?|CHANGELOG[^/]*|README[^/]*)$/i;

// Weights, set on older history and then tested on newer history.
export const W = { recent: 800, user: 0.45, uses: 0.2, kin: 0.3, pair: 0.6, alike: 0.5, hop: 0.12 };

const tokens = (f) => new Set((path.posix.basename(f).replace(/\.[^/]*$/, '').replace(/([a-z0-9])([A-Z])/g, '$1 $2').toLowerCase().match(/[a-z0-9]{3,}/g) || []));
const likeness = (a, b) => { let n = 0; for (const x of a) if (b.has(x)) n++; return n / (a.size + b.size - n || 1); };

export function cochange(hist, files) {
  const want = new Set(files), n = Math.max(hist.commits.length, 300);
  const freq = new Map(), per = new Map(files.map((f) => [f, { total: 0, count: 0, with: new Map() }]));
  hist.commits.forEach((c, age) => {
    for (const f of c) freq.set(f, (freq.get(f) || 0) + 1);
    if (c.length < 2 || c.length > 40) return;
    const w = (0.3 + 0.7 * Math.exp(-age / W.recent)) / Math.log2(c.length + 1);
    for (const f of c) if (want.has(f)) { const p = per.get(f); p.total += w; p.count++; for (const g of c) if (g !== f) { const x = p.with.get(g) || [0, 0]; x[0] += w; x[1]++; p.with.set(g, x); } }
  });
  const out = new Map();
  for (const [f, p] of per) for (const [g, [w, k]] of p.with) {
    if (want.has(g)) continue;
    const base = (freq.get(g) || 0) / n;                       // files that change all the time say little
    const score = (w / (p.total + 0.6)) * (1 - Math.min(0.9, base * 6));
    const o = out.get(g);
    if (!o || score > o.score) out.set(g, { score, times: k, of: p.count, from: f });
  }
  return out;
}

const stem = (f) => path.posix.basename(f).replace(/\.(component|service|module|directive|pipe|spec|test)?\.?[^.]*$/i, '').replace(/(Test|Tests|IT|Impl|Controller|Service|Repository|Resource)$/, '');

export function impact(ix, hist, files) {
  const inset = new Set(files), items = new Map();
  const known = new Set(ix.all);
  const put = (f, score, why, kind) => {
    if (inset.has(f) || !known.has(f)) return;
    const o = items.get(f) || { file: f, score: 0, why: [], kinds: new Set() };
    o.score = 1 - (1 - o.score) * (1 - Math.min(0.95, score)); if (o.why.length < 2 && !o.why.includes(why)) o.why.push(why); o.kinds.add(kind); items.set(f, o);
  };
  for (const f of files) {
    const users = [...(ix.usedBy.get(f) || [])], uses = [...(ix.uses.get(f) || [])];
    const wide = Math.log2(users.length + 2), tk = tokens(f);
    for (const u of users) put(u, (W.user + W.alike * likeness(tk, tokens(u))) / wide, `uses ${path.posix.basename(f)}`, 'user');
    for (const u of uses) { const pop = (ix.usedBy.get(u) || { size: 0 }).size; put(u, (W.uses + W.alike * likeness(tk, tokens(u))) / Math.log2(pop + 2), `used by ${path.posix.basename(f)}`, 'uses'); }
    for (const s of ix.files[f]?.supers || []) for (const u of uses) if ((ix.files[u]?.decl || []).includes(s)) put(u, W.kin, `${path.posix.basename(f)} implements it`, 'user');
    for (const u of users) if ((ix.files[u]?.supers || []).some((s) => (ix.files[f]?.decl || []).includes(s))) put(u, W.kin, `implements ${path.posix.basename(f)}`, 'user');
    // Two steps away: a controller and its repository meet in the service. Only counts when the names are alike.
    if (W.hop) { const near = new Set([...users, ...uses].filter((n) => (ix.usedBy.get(n)?.size || 0) < 40)); for (const n of near) for (const m of [...(ix.usedBy.get(n) || []), ...(ix.uses.get(n) || [])]) if (m !== f && !near.has(m)) { const l = likeness(tk, tokens(m)); if (l > 0.3) put(m, W.hop * l, `linked through ${path.posix.basename(n)}`, 'near'); } }
    const s = stem(f), dir = path.posix.dirname(f);
    if (s.length > 3) for (const g of ix.all) {
      if (g === f || stem(g) !== s) continue;
      put(g, path.posix.dirname(g) === dir ? W.pair : isTest(g) || isTest(f) ? 0.45 : 0.1, 'same name', isTest(g) ? 'test' : 'pair');
    }
  }
  for (const [g, c] of cochange(hist, files)) if (c.times >= 2 || c.score > 0.25) put(g, c.score * (GENERIC.test(g) ? 0.3 : 1) * (c.times >= 3 ? 1 : 0.7), `changed together ${c.times} of ${c.of} times`, 'history');
  for (const o of items.values()) if (isTest(o.file)) o.kinds.add('test');
  return [...items.values()].sort((a, b) => b.score - a.score || (a.file < b.file ? -1 : 1));
}

// Folds sets such as 13 translation files into one line.
export function fold(items, min = 4) {
  const g = new Map();
  for (const i of items) { const k = `${path.posix.dirname(i.file)}/*${path.posix.extname(i.file)}`; (g.get(k) || g.set(k, []).get(k)).push(i); }
  const done = new Set(), out = [];
  for (const i of items) {
    const k = `${path.posix.dirname(i.file)}/*${path.posix.extname(i.file)}`, set = g.get(k);
    const same = set.filter((x) => x.why[0] === i.why[0] && x.kinds.has('history'));
    if (same.length >= min && same.includes(i)) { if (!done.has(k + i.why[0])) { done.add(k + i.why[0]); out.push({ ...i, file: `${k} (${same.length} files)`, members: same.map((x) => x.file) }); } } else out.push(i);
  }
  return out;
}

export function relatedTests(ix, files) {
  const out = new Map();
  for (const f of files) {
    if (isTest(f) && ix.files[f]) out.set(f, 3);
    const s = stem(f);
    for (const t of ix.usedBy.get(f) || []) if (isTest(t)) out.set(t, Math.max(out.get(t) || 0, stem(t) === s ? 3 : 1));
    for (const t of ix.all) if (isTest(t) && s.length > 3 && stem(t) === s) out.set(t, 3);
  }
  return [...out].sort((a, b) => b[1] - a[1]).map(([f, w]) => ({ file: f, strong: w === 3 }));
}
