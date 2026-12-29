// How the application is put together, from the outside to the inside, and how each table is used.
// Only what the code shows. "Possible" links are named as such on the page.
import path from 'node:path';
import * as D from './diagrams.mjs';
import { isTest } from './repo.mjs';

const uniq = (a, key = (x) => x) => [...new Map(a.map((x) => [key(x), x])).values()], B = path.posix;
const plural = (n, w) => `${n} ${n === 1 ? w : w.endsWith('y') ? `${w.slice(0, -1)}ies` : w.endsWith('ss') ? `${w}es` : `${w}s`}`;
const few = (l, n = 6) => (l.length > n ? `${l.slice(0, n).join(', ')} and ${l.length - n} more` : l.join(', '));

export function structure(o, text) {
  const kind = new Map(o.classes.map((c) => [c.file, c.kind])), cls = new Map(o.classes.map((c) => [c.file, c.name])), uses = (f) => [...(o.ix.uses.get(f) || [])].filter((x) => !isTest(x)), usedBy = (f) => [...(o.ix.usedBy.get(f) || [])].filter((x) => !isTest(x));
  const x = { o, text, kind, cls, uses, usedBy }, use = tableUse(x);
  return { around: around(o), parts: running(o, text), runs: runs(x, use), cycles: cycles(x), use };
}

// ---------- what is around the application ----------
function around(o) {
  const out = [], add = (what, how, files) => { const l = uniq(files.filter(Boolean)); if (what) out.push([what, how, few(l.map(o.short), 4)]); };
  const calls = new Map(); for (const c of o.calls) { const t = c.target || '(address without a name)'; (calls.get(t) || calls.set(t, []).get(t)).push(c); }
  for (const [t, l] of [...calls].sort((a, b) => b[1].length - a[1].length)) add(t, `we call it, ${plural(l.length, 'address')}`, l.map((c) => c.file));
  const inHouse = new Map(); for (const u of o.uses.filter((u) => /(Manager|Client|Api|Gateway|Proxy|Facade)$/.test(u.cls))) inHouse.set(u.cls, u); for (const u of inHouse.values()) add(u.cls, `we call it through this class of another repository: ${few(u.ops, 5)}`, u.files);
  const heard = new Map(); for (const [t, e, , f] of o.listens) (heard.get(t) || heard.set(t, []).get(t)).push([e, f]); for (const [t, l] of heard) add(t, `we listen to ${plural(l.length, 'event')}`, l.map((y) => y[1]));
  if (o.foreignTables.length) add('Tables of other applications', `we read them directly: ${few(o.foreignTables.map((t) => t[0]))}`, o.foreignTables.flatMap((t) => t[1]));
  for (const s of uniq(o.systems.map((y) => y[0]))) add(s, 'we use it', o.systems.filter((y) => y[0] === s).map((y) => y[1]));
  for (const h of uniq(o.hosts.map((y) => y[0]))) add(h, `address in the settings: ${few(uniq(o.hosts.filter((y) => y[0] === h).map((y) => y[1])), 3)}`, []);
  return out;
}

// ---------- the parts that run ----------
const DRIVERS = [['PostgreSQL', /postgres|npgsql/i], ['MySQL or MariaDB', /mysql|mariadb/i], ['Oracle', /ojdbc|oracle/i], ['SQL Server', /mssql|sqlserver|SqlClient/i], ['H2', /(^|:)h2$/i], ['HSQLDB', /hsqldb/i], ['SQLite', /sqlite/i], ['DB2', /db2|jcc/i]];
const BROKERS = [['Kafka', /kafka/i], ['RabbitMQ', /rabbit|amqp/i], ['ActiveMQ or JMS', /activemq|jms/i], ['Azure Service Bus', /service-?bus|Messaging\.ServiceBus/i], ['Amazon SQS or SNS', /sqs|sns/i]];
function running(o, text) {
  const out = [], libs = o.libs.map((l) => l[0]), tech = (n) => few(o.stack.filter(([a]) => n.test(a)).map(([a, b]) => `${a} ${b}`), 4), inDir = (f) => o.modules.filter((m) => m[0] !== '(root)' && f.startsWith(`${m[0]}/`)).sort((a, b) => b[0].length - a[0].length)[0]?.[0] || o.name;
  const main = o.code.filter((f) => /\.(java|kt|cs|py)$/.test(f) && /@SpringBootApplication|SpringApplication\.run|public static void main\s*\(|fun main\s*\(|WebApplication\.CreateBuilder|WebAssemblyHostBuilder\.CreateDefault|Host\.CreateDefaultBuilder|if __name__ == ['"]__main__['"]/.test(text(f)));
  const lang = tech(/Java\b|Spring|\.NET|Python|Node/), browser = (f) => /WebAssemblyHostBuilder/.test(text(f)), web = o.main.filter((f) => /(^|\/)WEB-INF\/web\.xml$/.test(f));
  for (const [m, l] of group(main, inDir)) out.push([m, l.every(browser) ? 'screens (Blazor), run in the browser' : o.endpoints.length ? 'service' : 'program', lang, l]);
  // Started by an application server, so no class of its own starts it.
  if (!out.length && web.length) out.push([o.name, 'web application, started by an application server', lang, web]); else if (!out.length && o.endpoints.length && lang && o.code.some((f) => /\.(java|kt|cs|py)$/.test(f))) out.push([o.name, 'service, its start is not in this code', lang, []]);
  if (o.stack.some(([a]) => /^(Angular|React|Vue|Svelte|Next\.js)$/.test(a)) && (o.screens || []).length) out.push(['screens', 'runs in the browser', tech(/Angular|React|Vue|Svelte|Next/), [o.stack.find(([a]) => /^(Angular|React|Vue|Svelte|Next\.js)$/.test(a))[2]]]);
  else if (!out.length && o.stack.some(([a]) => /Express|NestJS/.test(a))) out.push([o.name, 'service', tech(/Express|Nest|Node/), []]);
  const n = Object.keys(o.tables).length, stores = uniq(Object.values(o.tables).map((t) => t.store).filter((s) => s && s !== 'type')), sql = DRIVERS.filter(([, re]) => libs.some((l) => re.test(l))).map((d) => d[0]);
  if (n && Object.values(o.tables).some((t) => !t.store)) out.push(['database', 'stores data', sql.length ? sql.join(', ') : 'which product is not named in the libraries', uniq(Object.values(o.tables).filter((t) => !t.store).map((t) => t.file))]);
  for (const s of stores) out.push([s, 'stores data', s, uniq(Object.values(o.tables).filter((t) => t.store === s).map((t) => t.file))]);
  const br = BROKERS.filter(([, re]) => libs.some((l) => re.test(l))).map((b) => b[0]); if (o.sends.length || o.listens.length) out.push(['messages', 'carries events', br.join(', ') || 'which product is not named in the libraries', uniq([...o.sends, ...o.listens].map((e) => e[3]))]);
  // Stores and brokers that only the settings or a library of our own name.
  const more = (re, what) => { for (const s of uniq(o.systems.map((y) => y[0]))) if (re.test(s) && !out.some((x) => `${x[0]} ${x[2]}`.toLowerCase().includes(s.toLowerCase()))) out.push([s, what, s, uniq(o.systems.filter((y) => y[0] === s).map((y) => y[1]))]); };
  more(/^(Cassandra|MongoDB|Redis|Elasticsearch)$/, 'stores data'); more(/^(Kafka|RabbitMQ|ActiveMQ)$/, 'carries events');
  return out.map(([a, b, c, f]) => [a, b, c, few(f.map(o.short), 3)]);
}
const group = (l, key) => { const m = new Map(); for (const x of l) (m.get(key(x)) || m.set(key(x), []).get(key(x))).push(x); return m; };

// ---------- how a request runs ----------
const STORE = /^(repository|entity)$/;
// From each class that answers requests to the tables. A change that is sent as a command is followed to the class that handles the command.
function runs({ o, kind, cls, uses, usedBy }, use) {
  const tables = (fs) => uniq(fs.flatMap((f) => use.at.get(f) || [])).sort(), handler = new Map();
  for (const f of o.code) if (kind.get(f) === 'command handler') for (const c of uses(f)) if (kind.get(c) === 'command') handler.set(c, f);
  return uniq(o.endpoints.map((e) => e.file)).map((f) => {
    const ends = o.endpoints.filter((e) => e.file === f), direct = uses(f), cmds = direct.filter((x) => handler.has(x)), hs = uniq([...cmds.map((c) => handler.get(c)), ...direct.filter((x) => kind.get(x) === 'command handler')]);
    // Services, and through an interface to the class behind it. Two steps are enough for a service that calls a service.
    const real = (s) => [s, ...usedBy(s).filter((u) => (o.ix.files[u]?.supers || []).includes(cls.get(s)))], svc = uniq(direct.filter((x) => kind.get(x) === 'service').flatMap(real)), more = uniq(svc.flatMap(uses).filter((x) => kind.get(x) === 'service' && !svc.includes(x)).flatMap(real)), own = direct.filter((x) => STORE.test(kind.get(x)));
    const reach = (l) => tables(uniq([...l, ...l.flatMap(uses).filter((x) => STORE.test(kind.get(x)))]));
    return { file: f, name: cls.get(f) || B.basename(f), ends, cmds, hs, svc, more, own, hT: reach(hs), sT: reach([...svc, ...more]), oT: reach(own) };
  }).sort((a, b) => b.ends.length - a.ends.length);
}

// ---------- blocks that need each other ----------
function cycles({ o, uses }) {
  const where = new Map(); for (const g of o.groups) for (const f of g.files) where.set(f, g.name.split('.')[0]);
  const m = new Map(); for (const [f, a] of where) if (!/(Application|Config\w*|Module|main|index)\.\w+$/.test(f)) for (const t of uses(f)) { const b = where.get(t); if (b && a !== b) (m.get(`${a}\0${b}`) || m.set(`${a}\0${b}`, []).get(`${a}\0${b}`)).push([f, t]); }
  const show = (l) => few(l.map(([f, t]) => `${o.short(f)} uses ${o.short(t)}`), 3);
  return [...m].filter(([k]) => { const [a, b] = k.split('\0'); return a < b && m.has(`${b}\0${a}`); }).map(([k, l]) => { const [a, b] = k.split('\0'), back = m.get(`${b}\0${a}`); return l.length <= back.length ? [a, b, l.length, back.length, show(l)] : [b, a, back.length, l.length, show(back)]; });
}

// ---------- how each table is used ----------
function tableUse({ o, text, kind, cls, usedBy }) {
  const by = {}, at = new Map(), quoted = new Map(), named = Object.values(o.tables).some((t) => t.declared);
  if (named) for (const f of o.code) for (const w of new Set([...text(f).matchAll(/["']([A-Z]\w+)["']/g)].map((m) => m[1]))) (quoted.get(w) || quoted.set(w, []).get(w)).push(f);
  const query = new Map(); for (const f of o.main) for (const [n, k] of o.ix.files[f]?.tables || []) if (k === 'query') (query.get(n) || query.set(n, []).get(n)).push(f);
  const pages = new Map(); for (const e of o.endpoints) (pages.get(e.file) || pages.set(e.file, []).get(e.file)).push(e);
  for (const [n, t] of Object.entries(o.tables)) {
    const ent = t.entityFile, files = uniq([...(ent ? usedBy(ent) : []), ...(query.get(n) || []), ...(t.xml || []), ...(t.declared && t.entity ? quoted.get(t.entity) || [] : [])]).filter((f) => f !== ent && kind.get(f) !== 'entity' && (o.ix.files[f] || t.xml?.has(f))).sort(), rows = [];
    for (const f of files) {
      const k = kind.get(f), s = text(f), name = cls.get(f) || B.basename(f); (at.get(f) || at.set(f, []).get(f)).push(n);
      const got = t.entity ? changes(s, t, name) : []; rows.push(...got); if (got.length) continue;
      const sql = new RegExp(`\\b(insert\\s+(?:ignore\\s+)?into|update|delete\\s+from|merge\\s+into)\\s+(?:only\\s+)?["'\`\\[]?(?:\\w+\\.)?${n}\\b`, 'i').exec(s); if (sql) { rows.push([name, `changes it with SQL: ${sql[1].toLowerCase().replace(/\s+/g, ' ')}`, '', '']); continue; }
      rows.push([name, k === 'repository' ? 'queries' : k === 'mapper' ? 'translates it for the API' : 'reads', '', '']);
    }
    if (ent && t.entity) rows.push(...changes(text(ent), t, t.entity, true));
    if (ent) (at.get(ent) || at.set(ent, []).get(ent)).push(n);
    const logic = o.routines.filter((r) => r.writes.includes(n) || r.reads.includes(n) || r.on === n).map((r) => [r.name, `${r.kind} in the database, ${r.writes.includes(n) ? 'writes it' : r.on === n ? 'runs when it changes' : 'reads it'}`, '', '']), rep = (o.reports || []).filter((r) => String(r[3] || '').split(', ').includes(n)).map((r) => [r[0], 'report, reads it', '', '']);
    const order = (r) => (r[1].startsWith('creates') || r[1].startsWith('sets') || r[1].startsWith('changes') || r[1].startsWith('deletes') || /writes it/.test(r[1]) ? 0 : /^reads|reads it/.test(r[1]) ? 1 : 2), short = [];
    // Classes that only read, query or translate need no line of their own.
    const all = uniq([...rows, ...logic, ...rep], JSON.stringify).sort((a, b) => order(a) - order(b)); for (const what of uniq(all.map((r) => r[1]))) { const l = all.filter((r) => r[1] === what); if (/^(reads|queries|translates|report)/.test(what)) short.push([few(l.map((r) => r[0]), 12), what, '', '']); else short.push(...l); }
    by[n] = { files, rows: short.length > 40 ? [...short.slice(0, 40), [`and ${short.length - 40} more`, '', '', '']] : short, to: Object.keys(o.tables).filter((y) => y !== n && o.tables[y].fk.some((k) => k.to === n)), rules: ruled(o, t, n, files, text, pages) };
  }
  return { by, at };
}
// The method around a line, also when its head is longer than one line.
const HEAD = /^(\s*)(?:(?:public|private|protected|internal|static|final|async|override|virtual|synchronized|default|export|fun|def|function|open|suspend)\s+)*(?:[\w<>[\],.?]+\s+)?(\w+)\s*(?:<[^>]*>)?\((?!.*;\s*$)/, NOT = /^(if|for|while|switch|catch|return|new|else|do|try|synchronized|using|lock|foreach|when|with)$/;
function methodAt(lines, i) {
  const deep = lines[i].match(/^\s*/)[0].length;
  for (let k = i; k >= 0 && i - k < 400; k--) { const m = lines[k].match(HEAD); if (m && m[1].length < deep && !NOT.test(m[2]) && !/^\s*(return|new|throw|else|await|\.)\b|^\s*\w+\s*\(.*\)\s*$|[^=!<>]=[^=>]/.test(lines[k].split('(')[0]) && !/^\s*(\.|@)/.test(lines[k]) && /^\s*[\w<>[\],.? ]+\s\w+\s*(<[^>]*>)?\(/.test(lines[k])) return m[2]; }
  return '';
}
// The methods that make a row or fill its fields. "Leaves out" is what makes a new field get lost: the update that copies field by field and does not know it.
function changes(s, t, name, self = false) {
  const E = t.entity, vars = new Set([...s.matchAll(new RegExp(`\\b${E}\\s+(\\w+)|\\b(\\w+)\\s*=\\s*new\\s+${E}\\s*\\(|\\bval\\s+(\\w+)\\s*(?::\\s*${E})?\\s*=\\s*${E}\\s*\\(`, 'g'))].map((m) => m[1] || m[2] || m[3]).filter(Boolean)); if (self) vars.add('this'); if (!vars.size) return [];
  const field = new Map(Object.entries(t.cols).map(([c, v]) => [(v.field || c.replace(/_(\w)/g, (m, x) => x.toUpperCase())).toLowerCase(), c])), fns = new Map(), lines = s.split('\n'), v = [...vars].join('|');
  const re = new RegExp(`\\b(?:${v})\\s*\\.\\s*set(\\w+)\\s*\\(|\\b(?:${v})\\s*\\.\\s*(\\w+)\\s*=(?!=)|\\bnew\\s+(${E})\\s*\\(`, 'g');
  lines.forEach((l, i) => { if (!/set|=|new/.test(l)) return; for (const m of l.matchAll(re)) { const fn = methodAt(lines, i), x = fns.get(fn) || fns.set(fn, { set: new Set(), made: false }).get(fn); if (m[3]) x.made = true; else { const c = field.get((m[1] || m[2]).toLowerCase()) || (m[1] ? field.get(`is${m[1]}`.toLowerCase()) : ''); if (c) x.set.add(c); } } });
  const cols = Object.keys(t.cols).filter((c) => !t.pk.includes(c));
  // Methods that fill the same columns are one line. A method that fills a few columns on purpose leaves out nothing.
  const same = new Map(); for (const [fn, x] of fns) if ((x.set.size || x.made) && !(self && (/^(set|with|get|is)[A-Z]/.test(fn) || x.made && !x.set.size))) { const k = `${x.made} ${[...x.set].sort()}`; const y = same.get(k); if (y) y.fn += `, ${fn}`; else same.set(k, { ...x, fn }); }
  const onlyKey = (x) => x.set.size && [...x.set].every((c) => t.pk.includes(c));
  return [...same.values()].map((x) => [x.fn, x]).map(([fn, x]) => { const left = cols.filter((c) => !x.set.has(c)); return [fn ? `${name}.${fn}` : name, onlyKey(x) && /^(delete|remove)/i.test(fn) ? 'deletes a row' : onlyKey(x) && x.made && !(/^(save|add|create|insert|new|store|persist)/i.test(fn) && (/^[a-z]+$/.test(fn) || fn.includes(E))) ? 'points to a row by its key' : x.made ? 'creates a row' : `sets ${plural(x.set.size, 'field')}`, few([...x.set], 24), x.set.size >= 3 && x.set.size * 3 >= cols.length && left.length ? few(left, 12) : '']; });
}
// Business rules that speak about this table: the code next to the rule names the class or its repository, or the rule uses its word.
function ruled(o, t, n, files, text, pages) {
  const E = (t.entity || n).replace(/(Entity|Model|Record)$/, ''), first = (E.match(/[A-Z]?[a-z0-9]+/) || [''])[0].toLowerCase(), out = []; if (first.length < 3) return out; const whole = new RegExp(`\\b\\w*${E}\\w*\\b|\\b${n}\\b`, 'i'), word = new RegExp(`(^|[^a-z])${first}`, 'i');
  for (const r of o.rules || []) { let best = 0; for (const p of r.places) { const l = text(p.file).split('\n').slice(Math.max(0, p.line - 8), (p.end || p.line) + 6).join('\n'), near = files.includes(p.file) || p.file === t.entityFile || pages.has(p.file); if (!near) continue; const says = word.test(r.rule); best = Math.max(best, whole.test(l) ? (says ? 3 : 1) : says ? 2 : 0); } if (best) out.push([best, r]); }
  return out.sort((a, b) => b[0] - a[0]).slice(0, 12).map(([, r]) => [r.id, r.rule]);
}

// ---------- pictures ----------
const id = (s) => `n_${s.replace(/\W/g, '_')}`, label = (s) => s.replace(/"/g, "'");
export function contextPicture(o, x) {
  const l = x.around.slice(0, 12); if (!l.length && !o.endpoints.length && !o.screens.length) return '';
  const out = ['graph LR', `  me["${label(o.name)}"]:::own`]; if (o.screens.length) out.push(`  people(["people<br/>${plural(o.screens.length, 'screen')}"]):::in`, '  people --> me'); if (o.endpoints.length) out.push(`  callers(["callers<br/>${plural(o.endpoints.length, 'endpoint')}"]):::in`, '  callers --> me'); if (o.sends.length) out.push(`  hear{{"who listens<br/>${plural(uniq(o.sends.map((e) => e[1] || e[0])).length, 'event')}"}}:::other`, '  me -.-> hear');
  l.forEach(([a, how], i) => out.push(`  a${i}["${label(a)}"]:::${/^Tables of/.test(a) ? 'data' : 'other'}`, /^we listen/.test(how) ? `  a${i} -.-> me` : `  me --> a${i}`)); if (x.around.length > l.length) out.push(`  rest["${x.around.length - l.length} more in the table"]:::note`);
  return D.styled(out);
}
export function partsPicture(o, x) {
  const p = x.parts, own = p.filter((y) => !/^(stores data|carries events)$/.test(y[1])), far = p.filter((y) => /^(stores data|carries events)$/.test(y[1])); if (p.length < 2 || !own.length) return '';
  const out = ['graph LR']; for (const y of p) out.push(`  ${id(y[0])}${y[1] === 'stores data' ? `[("${label(y[0])}<br/>${label(y[2])}")]:::data` : y[1] === 'carries events' ? `{{"${label(y[0])}<br/>${label(y[2])}"}}:::other` : `["${label(y[0])}<br/>${label(y[2])}"]:::own`}`);
  const web = own.filter((y) => /run\w* in the browser/.test(y[1])), back = own.filter((y) => !/run\w* in the browser/.test(y[1])); for (const w of web) for (const b of back) out.push(`  ${id(w[0])} --> ${id(b[0])}`); for (const b of back.length ? back : web) for (const f of far) out.push(`  ${id(b[0])} ${f[1] === 'stores data' ? '==>' : '-.->'} ${id(f[0])}`);
  return D.styled(out);
}
// The class with the most endpoints, as an example of the way that all of them go.
export function runPicture(o, x) {
  const r = x.runs.find((y) => y.hT.length || y.sT.length || y.oT.length); if (!r) return ''; const out = ['graph LR', `  ask(["${plural(r.ends.length, 'endpoint')}"]):::in`, `  c["${label(r.name)}"]:::own`, '  ask --> c'], name = (l) => few(l.map((f) => B.basename(f).replace(/\.\w+$/, '')), 3), T = (l) => few(l, 4);
  if (r.hs.length) { out.push(`  h["${name(r.hs)}"]:::own`, `  c -->|${r.cmds.length ? `change, as one of ${plural(r.cmds.length, 'command')}` : 'change'}| h`); if (r.hT.length) out.push(`  dh[("${T(r.hT)}")]:::data`, '  h ==> dh'); if (o.sends.some((e) => r.hs.includes(e[3]))) out.push('  ev{{"events"}}:::other', '  h -.-> ev'); }
  if (r.svc.length) { out.push(`  s["${name(r.svc)}"]:::own`, `  c -->|${r.hs.length ? 'read' : 'read and change'}| s`); if (r.sT.length) out.push(`  ds[("${T(r.sT)}")]:::data`, '  s ==> ds'); }
  if (r.oT.length) out.push(`  dd[("${T(r.oT)}")]:::data`, '  c ==>|directly| dd');
  return D.styled(out);
}
