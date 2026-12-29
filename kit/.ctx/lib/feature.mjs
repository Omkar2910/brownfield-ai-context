// One feature from the outside to the tables: an endpoint, the methods behind it, what they change, the rules on the way, and who calls it.
import { isTest } from './repo.mjs';
import { pathMatch } from './map.mjs';

const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), base = (f) => f.split('/').pop();
// The body of a method: from its head to the closing bracket. Annotations above belong to it.
export function methods(src) {
  const l = src.split('\n'), out = [];
  for (let i = 0; i < l.length; i++) {
    const m = l[i].replace(/^(\s+)(?:@\w+(?:\([^()]*\))?\s+)+/, '$1').match(/^\s+(?:(?:public|private|protected|internal|static|final|async|override|virtual|abstract|synchronized|suspend|fun|def)\s+)*(?:<[^(){};=]*>\s+)?(?:[\w.]+(?:<[^(){};=]*>)?[\w.<>[\]?]*\s+)?(\w+)\s*(?:<[^>]*>)?\(/); if (!m || /^(if|for|foreach|while|switch|catch|return|new|super|this|await|throw|else|assert|using|lock|synchronized|with|when)$/.test(m[1]) || /^\s*(return|throw|new|await|@\w+(?:\([^()]*\))?\s*$|\.|\/\/|\*)/.test(l[i])) continue;
    let head = l[i], j = i; while (!/[{;]/.test(head) && j - i < 12 && j + 1 < l.length) head += ` ${l[++j].trim()}`; if (!/^[^;]*\{/.test(head)) continue; head = head.slice(0, head.indexOf('{'));
    let n = 0, k = i; for (; k < l.length; k++) { for (const c of l[k].replace(/"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'/g, '')) n += c === '{' ? 1 : c === '}' ? -1 : 0; if (k >= j && n <= 0) break; }
    out.push({ name: m[1], from: i + 1, to: k + 1, head, body: l.slice(i, k + 1).join('\n') }); i = Math.max(j, i);
  }
  return out;
}
// The name of the method around each line, '' outside of one. For a rule it says where the code belongs: the same lines can stand in two methods.
export function around(src, f = '') {
  const l = src.split('\n'), out = l.map(() => '');
  if (/\.py$/.test(f)) { const open = []; l.forEach((x, i) => { if (!x.trim()) { out[i] = open.at(-1)?.name || ''; return; } const d = x.match(/^\s*/)[0].length; while (open.length && d <= open.at(-1).d) open.pop(); const m = x.match(/^\s*(?:async\s+)?def\s+(\w+)/); if (m) open.push({ d, name: m[1] }); out[i] = open.at(-1)?.name || ''; }); return out; }
  // Functions of a script file are read like methods.
  const all = methods(l.map((x) => (/\.[cm]?[jt]sx?$|\.vue$/.test(f) ? x.replace(/^(?=\S)/, ' ').replace(/^(\s+)(?:export\s+)?(?:default\s+)?(?:async\s+)?function\s*\*?\s*(?=\w)/, '$1').replace(/^(\s+)(?:export\s+)?(?:const|let)\s+(\w+)\s*(?::[^=]*)?=\s*(?:async\s*)?(?=\()/, '$1$2') : x)).join('\n'));
  // A call with a function in it, such as map(x => {, is no method: its bracket is still open.
  for (const m of all) if ((m.head.match(/\(/g) || []).length === (m.head.match(/\)/g) || []).length) for (let i = m.from - 1; i < m.to; i++) out[i] = m.name;
  return out;
}
// Tests of this endpoint: they call the method, or send its address, or are at least about its class.
function named(tests, e, text) {
  const cls = base(e.file).replace(/\.\w+$/, ''), first = e.path.split('/').filter((x) => x && !/[{:]/.test(x)).pop() || '-', re = new RegExp(`["'\`][^"'\`\\s]*/${esc(first)}\\b`), verb = new RegExp(`\\b(mockMvc|perform|request|client|given|when|then|get|post|put|delete|patch|Async)\\b`, 'i');
  return tests.filter(isTest).map((t) => { const s = text(t), c = new RegExp(`\\b${esc(cls)}`).test(s); return [t, (e.name && new RegExp(`\\b${esc(e.name)}\\b`).test(s) ? 2 : 0) + (c ? 2 : 0) + (re.test(s) && verb.test(s) && new RegExp(`\\b${e.verb}(Async|AsJsonAsync)?\\s*\\(`, 'i').test(s) ? 2 : 0)]; }).filter((x) => x[1]).sort((a, b) => b[1] - a[1]).filter((x, i, l) => x[1] > 1 && x[1] >= l[0][1] - 1).slice(0, 5).map((x) => x[0]);
}
export function choose(o, query) {
  const q = query.trim(), m = q.match(/^(GET|POST|PUT|DELETE|PATCH|ANY)\s+(\S+)$/i), all = o.endpoints; if (m) { const p = all.map((e) => [e, e.verb === m[1].toUpperCase() ? pathMatch(m[2].replace(/\{[^}]*\}/g, '{}'), e.path) : 0]).filter((x) => x[1] > 0).sort((a, b) => b[1] - a[1]); return p.length ? [p[0][0]] : []; }
  const w = (s) => s.replace(/([a-z])([A-Z])/g, '$1 $2').toLowerCase().match(/[a-z]{3,}/g) || [], ask = w(q), l = all.map((e) => { const t = w(`${e.verb} ${e.path} ${e.name}`); return [e, ask.filter((x) => t.some((y) => y.startsWith(x.replace(/s$/, '')))).length]; }).filter((x) => x[1]), top = Math.max(0, ...l.map((x) => x[1])); return l.filter((x) => x[1] === top).map((x) => x[0]);
}
// The heads of an interface: methods without a body.
const heads = (src) => src.split('\n').flatMap((l, i, a) => { const m = l.replace(/^(\s+)(?:@\w+(?:\([^()]*\))?\s+)+/, '$1').match(/^\s+(?:(?:public|abstract|suspend|fun)\s+)*(?:[\w.]+(?:<[^(){};=]*>)?[\w.<>[\]?]*\s+)(\w+)\s*\(/) || l.match(/^\s+(?:suspend\s+)?fun\s+(\w+)\s*\(/); if (!m) return []; let k = i, h = l; while (!/[;{]/.test(h) && k - i < 8 && k + 1 < a.length && !/\bfun\b/.test(l)) h += ` ${a[++k].trim()}`; return /\{/.test(h) ? [] : [{ name: m[1], from: i + 1, to: k + 1, head: h, body: '', open: true }]; });
const WRITES = [[/^(save|persist|store|add|create|insert|merge)/i, 'saves a row'], [/^(update|set|change)/i, 'changes a row'], [/^(delete|remove)/i, 'deletes a row']];
export function feature(o, e, text, { rules, tests }) {
  const files = o.main.filter((f) => /\.(java|kt|cs|ts|js|py)$/.test(f)), owner = new Map(); for (const f of files) for (const d of o.ix.files[f]?.decl || []) if (!owner.has(d)) owner.set(d, f);
  const cache = new Map(), of = (f) => cache.get(f) || cache.set(f, methods(text(f))).get(f), steps = [], seen = new Set(), many = new Set();
  // Behind an interface: the classes that carry it, also over a second interface. Nobody carries it: a framework makes it, and the way ends there.
  const open = (t) => new RegExp(`\\binterface\\s+(?:${(o.ix.files[t]?.decl || []).map(esc).join('|') || '-'})\\b`).test(text(t)), under = (t, n = 0) => files.filter((f) => f !== t && (o.ix.files[f]?.supers || []).some((s) => owner.get(s) === t)).flatMap((f) => [f, ...(open(f) && n < 2 ? under(f, n + 1) : [])]);
  const top = (f) => { const n = text(f).split('\n').findIndex((l) => /\binterface\s/.test(l)) + 1 || 1; return { from: n, to: n }; };
  const at = (t, name) => { const l = of(t).filter((y) => y.name === name).slice(0, 2).map((x) => [t, x]); if (l.length || !open(t)) return l; const far = under(t).flatMap((f) => of(f).filter((y) => y.name === name).slice(0, 1).map((x) => [f, x])), made = [t, ...under(t)].filter(open); if (far.length > 1) many.add((o.ix.files[t].decl || [])[0]); if (far.length) return [...far.slice(0, 3), ...made.slice(1).filter((f) => /Repository\b[^{]*</.test(text(f))).slice(0, 1).map((f) => [f, { ...(heads(text(t)).find((y) => y.name === name) || { from: 1, to: 1, head: '' }), name, body: '', open: true, ...top(f) }])]; const h = heads(text(t)).find((y) => y.name === name); return h ? [[t, h]] : /\b(Jpa|Crud|Mongo|PagingAndSorting|List\w*)?Repository</.test(text(t)) ? [[t, { name, ...top(t), head: '', body: '', open: true }]] : []; };
  // A method that only gives or takes a value is no step.
  const plain = (m) => m.to - m.from < 4 && !/\w\s*\(/.test(m.body.slice(m.body.indexOf('{')));
  const visit = (f, m, depth) => {
    const k = `${f}#${m.from}`; if ((depth && !m.open && plain(m)) || seen.has(k) || depth > 4 || steps.length > 24) return; seen.add(k); steps.push({ f, m, depth });
    const src = text(f), fields = new Map([...src.matchAll(/\b([A-Z]\w+)(?:<[^;=()]*>)?\s+(\w+)\s*[;=,)]/g)].map((x) => [x[2], x[1]]));
    // Calls on other classes, through a field or a parameter.
    for (const c of m.body.matchAll(/\b(\w+)\s*\.\s*(\w+)\s*\(/g)) { const t = owner.get(fields.get(c[1])) || owner.get(c[1]); if (t && t !== f) for (const [g, x] of at(t, c[2])) visit(g, x, depth + 1); }
    // Calls in the same class.
    for (const c of m.body.matchAll(/(?<![.\w])(?:this\.)?(\w+)\s*\(/g)) for (const x of of(f).filter((y) => y.name === c[1] && y.from !== m.from).slice(0, 1)) visit(f, x, depth + 1);
    // A command or message object goes to the method that takes it as a parameter.
    for (const c of m.body.matchAll(/(?:\bnew\s+(?=\w*(?:Command|Query|Request|Event|Message)\b)|\.(?:send|publish|execute|dispatch)(?:Async)?\s*\(\s*new\s+)([A-Z]\w*)\b/gi)) for (const t of files) if (t !== f && text(t).includes(c[1])) for (const x of of(t)) if (new RegExp(`\\(.*\\b${esc(c[1])}\\s+\\w+`).test(x.head) && !/Test/.test(t)) visit(t, x, depth + 1);
  };
  const start = of(e.file).find((m) => m.name === e.name); if (start) visit(e.file, start, 0);
  const use = o.structure?.use?.by || {}, lines = new Map(), tables = [];
  for (const s of steps) { const cls = base(s.f).replace(/\.\w+$/, ''); for (const [t, u] of Object.entries(use)) for (const r of u.rows) if (r[0].split(', ').some((n) => n === `${cls}.${s.m.name}` || n === s.m.name) && /creat|set|chang|delet|remov/i.test(r[1])) tables.push(`${t}: ${cls}.${s.m.name} ${r[1]}${r[2] ? ` ${r[2]}` : ''}`); }
  // A repository made by a framework, or a class that hands the object on: the table is the one of the object. SQL in an XML file is read there.
  for (const s of steps) {
    const cls = base(s.f).replace(/\.\w+$/, ''), xml = o.main.find((f) => base(f) === `${cls}.xml`), sql = xml && text(xml).match(new RegExp(`<(insert|update|delete)\\s[^>]*\\bid="${esc(s.m.name)}"[^>]*>([\\s\\S]*?)</\\1>`)), does = WRITES.find(([re]) => re.test(s.m.name));
    if (sql) for (const m of sql[2].matchAll(/\b(insert\s+(?:ignore\s+)?into|update|delete\s+from|merge\s+into)\s+["'`]?([\w.]+)/gi)) tables.push(`${m[2].toLowerCase().split('.').pop()}: ${cls}.${s.m.name} ${{ i: 'saves a row', u: 'changes a row', d: 'deletes a row', m: 'saves a row' }[m[1][0].toLowerCase()]} (${base(xml)})`);
    else if (does && (s.m.open || /Repository|Dao|Store/i.test(cls))) for (const [t, u] of Object.entries(o.tables)) if (u.entity && !tables.some((x) => x.startsWith(`${t}: ${cls}.${s.m.name} `) && !/ sets /.test(x)) && (new RegExp(`<\\s*${esc(u.entity)}\\s*,`).test(text(s.f)) || new RegExp(`\\(\\s*(?:final\\s+)?${esc(u.entity)}\\s`).test(s.m.head))) { const k = tables.findIndex((x) => x.startsWith(`${t}: ${cls}.${s.m.name} sets `)); if (k >= 0) tables.splice(k, 1); tables.push(`${t}: ${cls}.${s.m.name} ${does[1]}`); }
  }
  for (const s of steps) lines.set(s.f, [...(lines.get(s.f) || []), s.m]);
  const inside = (p) => (lines.get(p.file) || []).some((m) => p.line >= m.from && p.line <= m.to), hit = rules.filter((r) => r.places.some(inside));
  const send = o.sends.filter((x) => steps.some((s) => s.f === x[3] && (x[2] || '').split(', ').some((n) => s.m.body.includes(n.split('.').pop()) || new RegExp(`@\\w*Event\\w*\\([^)]*${esc(n.split('.').pop())}`).test(text(s.f).split('\n').slice(Math.max(0, s.m.from - 6), s.m.from).join('\n'))))).map((x) => `${x[1] || '(all)'} on ${x[0]}`);
  return { found: !!start, several: [...many], steps, tables: [...new Set(tables)], rules: hit, events: [...new Set(send)], tests: named(tests, e, text) };
}
