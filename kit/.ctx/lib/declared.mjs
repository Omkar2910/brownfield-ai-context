// Tables that no migration in the repository creates: entity definitions in XML, and an export of a database that a person put here.
import path from 'node:path';

const snake = (s) => s.replace(/([a-z0-9])([A-Z])/g, '$1_$2').toLowerCase();
const at = (tag, k) => (tag.match(new RegExp(`(?:^|\\s)${k}\\s*=\\s*"([^"]*)"`)) || [])[1] || '';
const table = (file, more = {}) => ({ cols: {}, pk: [], fk: [], uq: [], file, ...more });

// <entity entity-name="OrderHeader"> as in Apache OFBiz, and <hibernate-mapping> files. MyBatis keeps its queries in XML: queries(s) gives their text.
export const isEntityXml = (s) => /<entitymodel\b|<hibernate-mapping\b/.test(s);
export const queries = (s) => (/<mapper\s+namespace=/.test(s) || /<sqlMap\b/.test(s) ? s.replace(/<!--[\s\S]*?-->/g, ' ').replace(/<\/?(?:if|where|set|foreach|choose|when|otherwise|trim|include|bind|dynamic|is\w+|iterate)\b[^>]*>/g, ' ') : '');
export function entityXml(src, f, tables) {
  const s = src.replace(/<!--[\s\S]*?-->/g, '');
  for (const m of s.matchAll(/<entity\s([^>]*?)>([\s\S]*?)<\/entity>/g)) {
    const e = at(m[1], 'entity-name'); if (!e) continue; const n = (at(m[1], 'table-name') || snake(e)).toLowerCase(), t = tables[n] = table(f, { entity: e, declared: true, title: at(m[1], 'title') }), col = new Map();
    for (const c of m[2].matchAll(/<field\s([^>]*?)\/?>/g)) { const k = at(c[1], 'name'), x = (at(c[1], 'col-name') || snake(k)).toLowerCase(); col.set(k, x); t.cols[x] = { type: at(c[1], 'type'), required: at(c[1], 'not-null') === 'true', field: k }; }
    t.pk = [...m[2].matchAll(/<prim-key\s([^>]*?)\/?>/g)].map((c) => col.get(at(c[1], 'field'))).filter(Boolean); for (const c of t.pk) t.cols[c].required = true;
    for (const r of m[2].matchAll(/<relation\s([^>]*?)>([\s\S]*?)<\/relation>/g)) if (/^one/.test(at(r[1], 'type')) && at(r[1], 'type') === 'one') t.fk.push({ id: at(r[1], 'fk-name').toLowerCase(), cols: [...r[2].matchAll(/<key-map\s([^>]*?)\/?>/g)].map((k) => col.get(at(k[1], 'field-name'))).filter(Boolean), to: snake(at(r[1], 'rel-entity-name')) });
  }
  // A second file can add fields to an entity of the first.
  for (const m of s.matchAll(/<extend-entity\s([^>]*?)>([\s\S]*?)<\/extend-entity>/g)) { const t = tables[snake(at(m[1], 'entity-name'))]; if (t) { for (const c of m[2].matchAll(/<field\s([^>]*?)\/?>/g)) t.cols[snake(at(c[1], 'name'))] = { type: at(c[1], 'type'), required: false, field: at(c[1], 'name') }; (t.changed ||= []).push(f); } }
  const pkg = (s.match(/<hibernate-mapping\b[^>]*\bpackage="([^"]+)"/) || [])[1];
  for (const m of s.matchAll(/<class\s([^>]*?)>([\s\S]*?)<\/class>/g)) {
    const cls = at(m[1], 'name').split('.').pop(); if (!cls || !/<hibernate-mapping\b/.test(s)) continue; const n = (at(m[1], 'table') || snake(cls)).replace(/[`"]/g, '').toLowerCase(), t = tables[n] ||= table(f, { declared: true, hbm: true }); t.entity = cls; if (pkg) t.package = pkg;
    for (const c of m[2].matchAll(/<(id|property|many-to-one|version|timestamp|key-property)\s([^>]*?)(\/>|>([\s\S]*?)<\/\1>)/g)) {
      const k = at(c[2], 'name'), inner = (c[4] || '').match(/<column\s([^>]*?)\/?>/)?.[1] || '', x = (at(c[2], 'column') || at(inner, 'name') || snake(k)).replace(/[`"]/g, '').toLowerCase(); if (!x) continue;
      t.cols[x] = { type: at(inner, 'sql-type') || at(c[2], 'type').split('.').pop() || (c[1] === 'many-to-one' ? at(c[2], 'class').split('.').pop() : ''), required: at(c[2], 'not-null') === 'true' || at(inner, 'not-null') === 'true' || c[1] === 'id', field: k }; if (/^(id|key-property)$/.test(c[1])) t.pk.push(x);
      if (c[1] === 'many-to-one') t.fk.push({ id: '', cols: [x], toClass: at(c[2], 'class').split('.').pop() || k[0].toUpperCase() + k.slice(1) });
    }
  }
}

// A list of columns as a database gives it, saved as CSV. The names of the first line decide: table_name, column_name, data_type, is_nullable, column_key, references, comment.
export function csv(src, f, tables) {
  const sep = [',', ';', '\t'].map((c) => [src.split('\n')[0].split(c).length, c]).sort((a, b) => b[0] - a[0])[0][1], rows = [];
  let row = [], v = '', q = false; for (let i = 0; i < src.length; i++) { const c = src[i]; if (q) { if (c === '"' && src[i + 1] === '"') { v += '"'; i++; } else if (c === '"') q = false; else v += c; } else if (c === '"') q = true; else if (c === sep) { row.push(v); v = ''; } else if (c === '\n') { row.push(v.replace(/\r$/, '')); rows.push(row); row = []; v = ''; } else v += c; } if (v || row.length) { row.push(v); rows.push(row); }
  const head = (rows.shift() || []).map((h) => h.replace(/^\uFEFF/, '').trim().toLowerCase()), find = (...n) => head.findIndex((h) => n.includes(h)), c = { t: find('table_name', 'table'), c: find('column_name', 'column'), y: find('data_type', 'column_type', 'type'), n: find('is_nullable', 'nullable', 'null'), k: find('column_key', 'key', 'is_primary_key', 'primary_key'), r: find('references', 'referenced_table_name', 'referenced_table'), d: find('comment', 'comments', 'column_comment', 'description') };
  if (c.t < 0 || c.c < 0) return 1;
  for (const x of rows) { const g = (i) => (i < 0 ? '' : (x[i] || '').trim()), n = g(c.t).toLowerCase(), k = g(c.c).toLowerCase(); if (!n || !k) continue; const t = tables[n] ||= table(f); t.cols[k] = { type: g(c.y).toLowerCase(), required: /^(no|n|false|0|not null)$/i.test(g(c.n)), note: g(c.d) || undefined }; if (/^(pri|pk|p|yes|y|true|1|primary( key)?)$/i.test(g(c.k))) t.pk.push(k); if (/^(uni|unique|u)$/i.test(g(c.k))) t.uq.push({ id: '', cols: [k] }); if (g(c.r)) t.fk.push({ id: '', cols: [k], to: g(c.r).split(/[.(]/).slice(g(c.r).split('.').length > 2 ? 1 : 0)[0].toLowerCase() }); }
  return 0;
}
export const isExport = (f, list) => (list || []).some((x) => f === x || f.startsWith(`${x.replace(/\/$/, '')}/`) || path.posix.basename(f) === x);
