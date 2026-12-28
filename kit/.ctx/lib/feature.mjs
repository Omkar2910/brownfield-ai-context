// One feature from the outside to the tables: an endpoint, the methods behind it, what they change, the rules on the way, and who calls it.
import { isTest } from './repo.mjs';
import { pathMatch } from './map.mjs';

const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), base = (f) => f.split('/').pop();
// The body of a method: from its head to the closing bracket. Annotations above belong to it.
export function methods(src) {
  const l = src.split('\n'), out = [];
  for (let i = 0; i < l.length; i++) {
    const m = l[i].match(/^\s+(?:(?:public|private|protected|internal|static|final|async|override|virtual|synchronized|suspend|fun|def)\s+)*(?:[\w<>[\],.?]+\s+)?(\w+)\s*(?:<[^>]*>)?\(/); if (!m || /^(if|for|while|switch|catch|return|new|super|this|await|throw|else|assert)$/.test(m[1]) || /^\s*(return|throw|new|await|@|\.|\/\/|\*)/.test(l[i])) continue;
    let head = l[i], j = i; while (!/[{;]/.test(head) && j - i < 12 && j + 1 < l.length) head += ` ${l[++j].trim()}`; if (!/^[^;]*\{/.test(head)) continue; head = head.slice(0, head.indexOf('{'));
    let n = 0, k = i; for (; k < l.length; k++) { for (const c of l[k].replace(/"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'/g, '')) n += c === '{' ? 1 : c === '}' ? -1 : 0; if (k >= j && n <= 0) break; }
    out.push({ name: m[1], from: i + 1, to: k + 1, head, body: l.slice(i, k + 1).join('\n') }); i = Math.max(j, i);
  }
  return out;
}
export function choose(o, query) {
  const q = query.trim(), m = q.match(/^(GET|POST|PUT|DELETE|PATCH|ANY)\s+(\S+)$/i), all = o.endpoints; if (m) { const p = all.map((e) => [e, e.verb === m[1].toUpperCase() ? pathMatch(m[2].replace(/\{[^}]*\}/g, '{}'), e.path) : 0]).filter((x) => x[1] > 0).sort((a, b) => b[1] - a[1]); return p.length ? [p[0][0]] : []; }
  const w = (s) => s.replace(/([a-z])([A-Z])/g, '$1 $2').toLowerCase().match(/[a-z]{3,}/g) || [], ask = w(q), l = all.map((e) => { const t = w(`${e.verb} ${e.path} ${e.name}`); return [e, ask.filter((x) => t.some((y) => y.startsWith(x.replace(/s$/, '')))).length]; }).filter((x) => x[1]), top = Math.max(0, ...l.map((x) => x[1])); return l.filter((x) => x[1] === top).map((x) => x[0]);
}
export function feature(o, e, text, { rules, tests }) {
  const files = o.main.filter((f) => /\.(java|kt|cs|ts|js|py)$/.test(f)), owner = new Map(); for (const f of files) for (const d of o.ix.files[f]?.decl || []) if (!owner.has(d)) owner.set(d, f);
  const cache = new Map(), of = (f) => cache.get(f) || cache.set(f, methods(text(f))).get(f), steps = [], seen = new Set();
  // A method that only gives or takes a value is no step.
  const plain = (m) => m.to - m.from < 4 && !/\w\s*\(/.test(m.body.slice(m.body.indexOf('{')));
  const visit = (f, m, depth) => {
    const k = `${f}#${m.from}`; if ((depth && plain(m)) || seen.has(k) || depth > 4 || steps.length > 24) return; seen.add(k); steps.push({ f, m, depth });
    const src = text(f), fields = new Map([...src.matchAll(/\b([A-Z]\w+)(?:<[^;=()]*>)?\s+(\w+)\s*[;=,)]/g)].map((x) => [x[2], x[1]]));
    // Calls on other classes, through a field or a parameter.
    for (const c of m.body.matchAll(/\b(\w+)\s*\.\s*(\w+)\s*\(/g)) { const t = owner.get(fields.get(c[1])) || owner.get(c[1]); if (t && t !== f) for (const x of of(t).filter((y) => y.name === c[2]).slice(0, 2)) visit(t, x, depth + 1); }
    // Calls in the same class.
    for (const c of m.body.matchAll(/(?<![.\w])(?:this\.)?(\w+)\s*\(/g)) for (const x of of(f).filter((y) => y.name === c[1] && y.from !== m.from).slice(0, 1)) visit(f, x, depth + 1);
    // A command or message object goes to the method that takes it as a parameter.
    for (const c of m.body.matchAll(/\bnew\s+([A-Z]\w*(?:Command|Query|Request|Event|Message))\b/g)) for (const t of files) if (t !== f && text(t).includes(c[1])) for (const x of of(t)) if (new RegExp(`\\(.*\\b${esc(c[1])}\\s+\\w+`).test(x.head) && !/Test/.test(t)) visit(t, x, depth + 1);
  };
  const start = of(e.file).find((m) => m.name === e.name); if (start) visit(e.file, start, 0);
  const use = o.structure?.use?.by || {}, lines = new Map(), tables = [];
  for (const s of steps) { const cls = base(s.f).replace(/\.\w+$/, ''); for (const [t, u] of Object.entries(use)) for (const r of u.rows) if (r[0].split(', ').some((n) => n === `${cls}.${s.m.name}` || n === s.m.name) && /creat|set|chang|delet|remov/i.test(r[1])) tables.push(`${t}: ${cls}.${s.m.name} ${r[1]}${r[2] ? ` ${r[2]}` : ''}`); }
  for (const s of steps) lines.set(s.f, [...(lines.get(s.f) || []), s.m]);
  const inside = (p) => (lines.get(p.file) || []).some((m) => p.line >= m.from && p.line <= m.to), hit = rules.filter((r) => r.places.some(inside));
  const send = o.sends.filter((x) => steps.some((s) => s.f === x[3] && (x[2] || '').split(', ').some((n) => s.m.body.includes(n.split('.').pop()) || new RegExp(`@\\w*Event\\w*\\([^)]*${esc(n.split('.').pop())}`).test(text(s.f).split('\n').slice(Math.max(0, s.m.from - 6), s.m.from).join('\n'))))).map((x) => `${x[1] || '(all)'} on ${x[0]}`);
  return { found: !!start, steps, tables: [...new Set(tables)], rules: hit, events: [...new Set(send)], tests: tests.filter((t) => isTest(t) && text(t).includes(e.name)).slice(0, 5) };
}
