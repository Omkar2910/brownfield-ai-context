// Matches a called address with an endpoint, and finds the endpoints that lead to a file.
import { isTest } from './repo.mjs';

const seg = (p) => p.split('/').filter(Boolean);
const eq = (a, b) => a.toLowerCase() === b.toLowerCase(), same = (a, b) => eq(a, b) || a === '{}' || b === '{}';
function strip(p, prefixes) { for (const x of prefixes) { const q = `/${x.replace(/^\/|\/$/g, '')}`; if (eq(p, q) || p.toLowerCase().startsWith(`${q}/`.toLowerCase())) return p.slice(q.length) || '/'; } return p; }
// 0 = no match. Exact text counts more than a match on a variable part.
export function pathMatch(call, serve, prefixes = []) {
  let a = seg(strip(call, prefixes)), b = seg(strip(serve, prefixes));
  // One side often leaves out /api or /v1, because a proxy or a base address adds it.
  const lead = (x, n) => { let k = 0; while (k < n && /^(api|rest|v\d+)$/.test((x[k] || '').toLowerCase())) k++; return x.slice(k); };
  if (a.length > b.length) a = lead(a, a.length - b.length); else if (b.length > a.length && a[0] !== '…') b = lead(b, b.length - a.length);
  if (a[0] === '…') { a = a.slice(1); if (b.length <= a.length || !a.some((x) => x !== '{}')) return 0; b = b.slice(-a.length); }
  if (a.length !== b.length || !a.length) return 0;
  let s = 1, fixed = 0;
  for (let i = 0; i < a.length; i++) { if (!same(a[i], b[i])) return 0; if (eq(a[i], b[i])) { s += 2; if (a[i] !== '{}') fixed++; } else s += 0.5; }
  return fixed ? s : 0;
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
