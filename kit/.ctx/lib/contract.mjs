// Endpoints from API contracts in RAML and OpenAPI (YAML or JSON), without a parser package: paths come from the indentation.
import path from 'node:path';
const VERB = /^\s*["']?(get|post|put|delete|patch)["']?\??\s*:/, ANYVERB = /^\s{0,4}(get|post|put|delete|patch)\??\s*:/gm;
export const isContract = (s) => /^#%RAML (1\.0\s*$|0\.8)/m.test(s.slice(0, 60)) || /^\s*["']?(openapi|swagger)["']?\s*:\s*["']?\d/m.test(s.slice(0, 4000));

export function contract(file, text) {
  const s = text(file); if (!isContract(s)) return []; const out = [], add = (v, p, l, id = '') => out.push([v.toUpperCase(), p, l, id]);
  if (/\.json$/.test(file)) { let j; try { j = JSON.parse(s); } catch { return []; } const at = (p) => s.slice(0, s.indexOf(`"${p}"`)).split('\n').length; for (const [p, o] of Object.entries(j.paths || {})) for (const v of Object.keys(o || {})) if (/^(get|post|put|delete|patch)$/.test(v)) add(v, `${j.basePath || ''}${p}`.replace('//', '/'), at(p), o[v]?.operationId); return out; }
  const raml = /^#%RAML/.test(s), base = raml ? '' : (s.match(/^basePath:\s*["']?([^\s"']+)/m) || [, ''])[1].replace(/\/$/, ''), types = new Map();
  // RAML resource types bring their own methods.
  if (raml) for (const m of (s.match(/^resourceTypes:\s*\n((?:[ \t].*\n|\s*\n)*)/m)?.[1] || '').matchAll(/^\s+([\w-]+):\s*!include\s+(\S+)/gm)) types.set(m[1], [...(text(path.posix.join(path.posix.dirname(file), m[2])) || '').matchAll(ANYVERB)].map((x) => x[1]));
  const st = []; let skip = -1;
  s.split('\n').forEach((l, i) => {
    if (!l.trim() || /^\s*#/.test(l)) return; const ind = l.match(/^\s*/)[0].length; if (skip >= 0 && ind > skip) return; skip = -1; if (/:\s*[|>][-+]?\s*$/.test(l)) { skip = ind; return; }
    while (st.length && st.at(-1).ind >= ind) st.pop();
    const p = l.match(/^\s*["']?(\/[^\s"':]*(?:\{[^}]*\}[^\s"':]*)*)["']?\s*:\s*(?:#.*)?$/); if (p) { if (raml || !st.length) st.push({ ind, p: p[1], kid: null }); return; }
    const id = l.match(/^\s*["']?operationId["']?\s*:\s*["']?([\w.-]+)/); if (id && out.length) out.at(-1)[3] = id[1];
    const top = st.at(-1); if (!top) return; top.kid ??= ind; const at = base + st.map((x) => x.p).join('');
    if (ind === top.kid) { const v = l.match(VERB); if (v) add(v[1], at, i + 1); top.type = /^\s*type\s*:/.test(l); const t = l.match(/^\s*type\s*:\s*\{?\s*([\w-]+)/); if (t) for (const x of types.get(t[1]) || []) add(x, at, i + 1); } else if (top.type && ind > top.kid) { const t = l.match(/^\s*([\w-]+)\s*:/); for (const x of (t && types.get(t[1])) || []) add(x, at, i + 1); }
  });
  return [...new Map(out.map((x) => [`${x[0]} ${x[1]}`, x])).values()];
}
