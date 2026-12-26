// The map: what this repo serves and what it calls. Joined across repos to answer "who uses this?"
import fs from 'node:fs';
import path from 'node:path';
import { git, isTest, readJson } from './repo.mjs';

export function repoMap(root, cfg, ix) {
  const m = { v: 1, name: cfg.map.name || path.basename(git(root, ['config', '--get', 'remote.origin.url']).trim().replace(/\.git$/, '')) || path.basename(root), commit: git(root, ['rev-parse', '--short', 'HEAD']).trim(), prefixes: cfg.map.prefixes || [], serves: [], calls: [], tables: [], topics: [], notRead: 0 };
  for (const [f, e] of Object.entries(ix.files)) {
    if (isTest(f)) continue;
    for (const [v, p, l] of e.serves || []) m.serves.push([v, p, `${f}:${l}`]);
    for (const [v, p, l] of e.calls || []) m.calls.push([v, p, `${f}:${l}`]);
    for (const [t, k] of e.tables || []) m.tables.push([t, k, f]);
    for (const [d, t] of e.topics || []) m.topics.push([d, t, f]);
    m.notRead += e.unknown || 0;
  }
  const own = new Set(m.tables.filter((t) => t[1] !== 'query').map((t) => t[0]));
  m.tables = m.tables.filter((t) => t[1] !== 'query' || own.has(t[0]) || !own.size);
  for (const k of ['serves', 'calls', 'tables', 'topics']) m[k].sort((a, b) => (a.join() < b.join() ? -1 : 1));
  return m;
}

const seg = (p) => p.split('/').filter(Boolean);
const same = (a, b) => a === b || a === '{}' || b === '{}';
function strip(p, prefixes) { for (const x of prefixes) { const q = `/${x.replace(/^\/|\/$/g, '').toLowerCase()}`; if (p === q || p.startsWith(`${q}/`)) return p.slice(q.length) || '/'; } return p; }
// 0 = no match. Exact text counts more than a match on a variable part.
export function pathMatch(call, serve, prefixes = []) {
  let a = seg(strip(call, prefixes)), b = seg(strip(serve, prefixes));
  // One side often leaves out /api or /v1, because a proxy or a base address adds it.
  const lead = (x, n) => { let k = 0; while (k < n && /^(api|rest|v\d+)$/.test(x[k] || '')) k++; return x.slice(k); };
  if (a.length > b.length) a = lead(a, a.length - b.length); else if (b.length > a.length && a[0] !== '…') b = lead(b, b.length - a.length);
  if (a[0] === '…') { a = a.slice(1); if (b.length <= a.length || !a.some((x) => x !== '{}')) return 0; b = b.slice(-a.length); }
  if (a.length !== b.length || !a.length) return 0;
  let s = 1, fixed = 0;
  for (let i = 0; i < a.length; i++) { if (!same(a[i], b[i])) return 0; if (a[i] === b[i]) { s += 2; if (a[i] !== '{}') fixed++; } else s += 0.5; }
  return fixed ? s : 0;
}

export function loadMaps(root, cfg, own) {
  const maps = own ? [own] : [];
  const org = cfg.map.org ? path.resolve(root, cfg.map.org) : null;
  for (const d of org ? [org, path.join(org, 'maps')] : []) {
    if (!fs.existsSync(d)) continue;
    for (const f of fs.readdirSync(d)) if (f.endsWith('.json')) { const j = readJson(path.join(d, f)); if (j?.serves && j.name !== own?.name) maps.push(j); }
  }
  return maps;
}
const verbOk = (a, b) => a === b || a === 'ANY' || b === 'ANY';

export function callersOf(maps, verb, p) {
  const out = [];
  for (const m of maps) for (const [v, q, at] of m.calls) {
    if (!verbOk(v, verb)) continue;
    const pre = maps.flatMap((x) => x.prefixes || []); const s = pathMatch(q, p, pre); if (!s) continue;
    // The call belongs to the best matching endpoint, so /a/{id} does not claim calls to /a/template.
    const best = Math.max(...maps.flatMap((x) => x.serves).filter((e) => verbOk(e[0], v)).map((e) => pathMatch(q, e[1], pre)), 0);
    if (s >= best) out.push({ repo: m.name, verb: v, path: q, at });
  }
  return out;
}
export function whoUses(maps, q, ix) {
  const res = { endpoints: [], tables: [], topics: [], files: [] };
  const mm = q.match(/^(?:(GET|POST|PUT|DELETE|PATCH|ANY)\s+)?(\/?[\w{}:$/.-]*\/[\w{}:$/.-]*)$/i);
  if (mm && !/\.\w{2,5}$/.test(q)) {
    const p = `/${mm[2].replace(/^\//, '')}`.replace(/\$?\{[^}]*\}|:[a-z]\w*/gi, '{}').toLowerCase(), pre = maps.flatMap((x) => x.prefixes || []);
    for (const m of maps) for (const [v, s, at] of m.serves) if ((!mm[1] || verbOk(mm[1].toUpperCase(), v)) && pathMatch(p, s, pre)) res.endpoints.push({ repo: m.name, verb: v, path: s, at, callers: callersOf(maps, v, s) });
    if (!res.endpoints.length) res.orphans = callersOf(maps, (mm[1] || 'ANY').toUpperCase(), p);
    return res;
  }
  const t = q.toLowerCase();
  for (const m of maps) { for (const x of m.tables) if (x[0] === t) res.tables.push({ repo: m.name, kind: x[1], at: x[2] }); for (const x of m.topics) if (x[1].toLowerCase() === t) res.topics.push({ repo: m.name, dir: x[0], at: x[2] }); }
  if (ix) for (const [f, e] of Object.entries(ix.files)) if ((e.decl || []).includes(q) || f === q || path.posix.basename(f) === q) res.files.push({ file: f, users: [...(ix.usedBy.get(f) || [])] });
  return res;
}
// Endpoints that can reach a file through the code. "Possible", because imports do not prove a call.
export function endpointsReaching(ix, starts, depth = 4) {
  const seen = new Set(starts); let edge = [...starts]; const out = [];
  for (let d = 0; d <= depth && edge.length; d++) {
    const next = [];
    for (const f of edge) {
      if ((ix.files[f]?.serves || []).length) { out.push({ file: f, depth: d }); if (d) continue; }
      const via = [...(ix.usedBy.get(f) || [])].filter((u) => !isTest(u));
      const ifc = [...(ix.uses.get(f) || [])].filter((u) => (ix.files[f]?.supers || []).some((s) => (ix.files[u]?.decl || []).includes(s)));
      for (const u of [...via, ...ifc]) if (!seen.has(u)) { seen.add(u); next.push(u); }
    }
    edge = next;
  }
  return out;
}

// The other direction: which other repo answers the calls these files make, directly or through a file they use.
// That side decides what is allowed, so its checks matter for a change on this side.
export function otherSide(maps, ix, files, words = '') {
  const [own, ...rest] = maps; if (!rest.length) return [];
  const near = new Map(); for (const f of files) { near.set(f, 1); for (const u of ix.uses.get(f) || []) if (!near.has(u)) near.set(u, 0.6); }
  const pre = maps.flatMap((m) => m.prefixes || []), low = words.toLowerCase().replace(/[^a-z0-9]/g, ''), out = new Map();
  for (const [v, p, at] of own.calls) {
    const w = near.get(at.slice(0, at.lastIndexOf(':'))); if (!w) continue; let best = null;
    for (const m of rest) for (const [sv, sp, sat] of m.serves) if (verbOk(v, sv)) { const s = pathMatch(p, sp, pre); if (s && (!best || s > best.s)) best = { s, repo: m.name, verb: sv, path: sp, at: sat }; }
    if (!best) continue;
    // Prefer addresses the ticket talks about, and calls that change something.
    const names = seg(p).filter((x) => /[a-z]{4}/.test(x)), hit = names.filter((x) => low.includes(x.replace(/[^a-z0-9]/g, '').replace(/s$/, ''))).length / (names.length || 1);
    const k = `${best.repo} ${best.verb} ${best.path}`, score = w + 2 * hit + (v === 'GET' ? 0 : 0.5); if (!out.has(k) || out.get(k).score < score) out.set(k, { ...best, score, hit });
  }
  const l = [...out.values()].sort((a, b) => b.score - a.score), top = l[0]?.hit || 0; return top ? l.filter((x) => x.hit > top * 0.6) : l;
}
