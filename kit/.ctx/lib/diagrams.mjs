// Mermaid pictures. Each has a size limit, because a picture with everything in it shows nothing. What was left out is written below it.
const id = (s) => `n_${s.replace(/\W/g, '_')}`;
const label = (s) => s.replace(/"/g, "'");
const plural = (n, w) => `${n} ${n === 1 || w.endsWith('s') ? w : w.endsWith('y') ? `${w.slice(0, -1)}ies` : `${w}s`}`;

export function components(o, maxLinks = 18) {
  if (o.groups.length < 2) return '';
  const main = ['controller', 'listener', 'command handler', 'service', 'job', 'repository', 'entity', 'screen', 'state', 'mapper', 'command', 'guard', 'settings'];
  const shown = o.links.slice(0, maxLinks), linked = new Set(shown.flatMap(([a, b]) => [a, b])), g = o.groups.filter((x) => linked.has(x.name)); if (g.length < 2) return '';
  const l = ['graph TB'], say = (x) => main.filter((k) => x.kinds[k]).slice(0, 3).map((k) => plural(x.kinds[k].length, k)).join(', ');
  if (o.endpoints.length) l.push(`  callers(["callers<br/>${plural(o.endpoints.length, 'endpoint')}"]):::in`);
  for (const x of g) l.push(`  ${id(x.name)}["${label(x.name)}<br/>${say(x) || plural(x.files.length, 'file')}"]:::own`);
  const tables = Object.keys(o.tables).length;
  if (tables) l.push(`  db[("database<br/>${plural(tables, 'table')}")]:::data`);
  if (o.sends.length || o.listens.length) l.push('  topics{{"events"}}:::other');
  const hold = (fs) => g.filter((x) => x.files.some((f) => fs.has(f)));
  if (o.endpoints.length) for (const x of hold(new Set(o.endpoints.map((e) => e.file)))) l.push(`  callers --> ${id(x.name)}`);
  for (const [a, b, n] of shown) l.push(`  ${id(a)} -->|${n}| ${id(b)}`);
  if (tables) for (const x of hold(new Set(o.classes.filter((c) => c.kind === 'repository').map((c) => c.file).concat(o.foreignTables.flatMap((t) => t[1]))))) l.push(`  ${id(x.name)} ==> db`);
  if (o.sends.length) for (const x of hold(new Set(o.sends.map((e) => e[3])))) l.push(`  ${id(x.name)} -. sends .-> topics`);
  if (o.listens.length) for (const x of hold(new Set(o.listens.map((e) => e[3])))) l.push(`  topics -. heard by .-> ${id(x.name)}`);
  if (o.calls.length) { l.push(`  others(["other applications<br/>${plural(o.calls.length, 'call')}"]):::other`); for (const x of hold(new Set(o.calls.map((c) => c.file)))) l.push(`  ${id(x.name)} --> others`); }
  if (o.links.length > maxLinks) l.push(`  more["${o.links.length - maxLinks} weaker links are not shown"]:::note`);
  return [...l, ...look(l)].join('\n');
}

// Tables that belong together get one picture. Only keys are drawn, the columns are in the tables below it.
export function dataModel(tables, max = 16) {
  const left = new Set(Object.keys(tables).sort()), near = (t) => [...tables[t].fk.map((k) => k.to), ...Object.keys(tables).filter((x) => tables[x].fk.some((k) => k.to === t))].filter((x) => tables[x]), out = [];
  while (left.size) {
    const first = [...left].sort((a, b) => near(b).length - near(a).length || (a < b ? -1 : 1))[0], set = [first]; for (let i = 0; i < set.length && set.length < max; i++) for (const x of near(set[i])) if (!set.includes(x) && left.has(x) && set.length < max) set.push(x);
    set.forEach((x) => left.delete(x)); if (set.length < 2) break; const l = ['erDiagram'];
    for (const x of set.sort()) { const t = tables[x], fk = new Set(t.fk.filter((k) => !k.holds).flatMap((k) => k.cols)), show = Object.entries(t.cols).filter(([c]) => t.store === 'type' || t.pk.includes(c) || t.fk.some((k) => k.cols.includes(c)) || fk.has(c) || t.uq.some((u) => u.cols.includes(c))).slice(0, 6); l.push(`  ${x} {`, ...show.map(([c, v]) => `    ${v.type.replace(/\W+/g, '_').replace(/_$/, '') || 'unknown'} ${c.replace(/\W/g, '_')}${[t.pk.includes(c) && 'PK', fk.has(c) && 'FK', !t.pk.includes(c) && !fk.has(c) && 'UK'].filter(Boolean).join(', ').replace(/^/, ' ')}`), '  }'); }
    const seen = new Set(); for (const x of set) for (const k of tables[x].fk) if (set.includes(k.to)) { const line = `  ${k.to} ${k.cols.every((c) => tables[x].pk.includes(c)) && tables[x].pk.length === k.cols.length ? '||--o|' : '||--o{'} ${x} : "${k.cols.join(', ')}"`; if (!seen.has(line)) { seen.add(line); l.push(line); } }
    out.push(l.join('\n'));
  }
  return out;
}

// Endpoints by their first part, the class that answers them, what it uses, and the calls to other applications.
// One look for all pictures: what comes in, our own code, stored data, other applications.
const LOOK = ['  classDef in fill:#dbeafe,stroke:#2563eb,color:#0f172a', '  classDef own fill:#f1f5f9,stroke:#64748b,color:#0f172a', '  classDef data fill:#dcfce7,stroke:#16a34a,color:#0f172a', '  classDef other fill:#ffedd5,stroke:#ea580c,color:#0f172a', '  classDef note fill:none,stroke-dasharray:4 4'];
const look = (l) => LOOK.filter((c) => l.some((x) => x.endsWith(`:::${c.trim().split(' ')[1]}`)));
export const styled = (l) => [...l, ...look(l)].join('\n');
export function apis(o, max = 8) {
  if (!o.endpoints.length && !o.calls.length) return '';
  const cls = (f) => o.classes.find((c) => c.file === f)?.name || f.split('/').pop(), kind = (f) => o.classes.find((c) => c.file === f)?.kind || '';
  const res = (p) => { const x = p.split('/').filter((y) => y && y !== '{}'), n = x.findIndex((y) => !/^(api|rest|v\d+)$/i.test(y)); return `/${x.slice(0, (n < 0 ? 0 : n) + 1).join('/')}`; };
  const l = ['graph LR'], arrows = [], ids = new Map(), box = (f) => { if (!ids.has(f)) { ids.set(f, `c${ids.size}`); l.push(`  ${ids.get(f)}["${label(cls(f))}"]:::own`); } return ids.get(f); };
  const by = new Map(); for (const e of o.endpoints) { const k = `${res(e.path)}|${e.file}`, g = by.get(k) || by.set(k, { path: res(e.path), all: [], file: e.file, n: 0, verbs: new Map() }).get(k); g.n++; g.all.push(e.path.split('/').filter(Boolean)); g.verbs.set(e.verb, (g.verbs.get(e.verb) || 0) + 1); }
  // Several classes answer below the same first part: show how far the paths of this one agree.
  for (const g of by.values()) if ([...by.values()].filter((x) => x.path === g.path).length > 1) { const a = g.all[0]; let n = 0; while (n < a.length && g.all.every((x) => x[n] === a[n])) n++; const deep = a.slice(0, n); while (deep.at(-1) === '{}') deep.pop(); if (deep.length > 1) g.path = `/${deep.join('/')}`; }
  const all = [...by.values()].sort((a, b) => b.n - a.n), shown = all.slice(0, max);
  shown.forEach((g, i) => { l.push(`  r${i}(["${label(g.path)}<br/>${[...g.verbs].map(([v, n]) => `${v} ${n}`).join(', ')}"]):::in`); arrows.push(`  r${i} --> ${box(g.file)}`); });
  for (const f of new Set(shown.map((g) => g.file))) { const to = [...(o.ix.uses.get(f) || [])].filter((x) => /^(service|command handler|repository)$/.test(kind(x))).sort(), from = ids.get(f); const few = shown.length > 6 ? 2 : 4; for (const x of to.slice(0, few)) arrows.push(`  ${from} --> ${box(x)}`); if (to.length > few) arrows.push(`  ${from} --> more_${from}["${to.length - few} more"]:::note`); }
  const calls = new Map(); for (const c of o.calls) { const t = c.target || res(c.path), k = `${c.file}|${t}`; calls.set(k, { file: c.file, t, n: (calls.get(k)?.n || 0) + 1 }); }
  const out = [...calls.values()].sort((a, b) => b.n - a.n).slice(0, max), far = new Map(); for (const c of out) { if (!far.has(c.t)) { far.set(c.t, `x${far.size}`); l.push(`  ${far.get(c.t)}[/"${label(c.t)}"/]:::other`); } arrows.push(`  ${box(c.file)} -->|${plural(c.n, 'call')}| ${far.get(c.t)}`); }
  l.push(...arrows); const left = all.length - shown.length + calls.size - out.length; if (left > 0) l.push(`  rest["${plural(left, 'smaller group')} not shown"]:::note`);
  return [...l, ...look(l)].join('\n');
}

export function events(o) {
  if (!o.sends.length && !o.listens.length) return '';
  const l = ['graph LR', `  app["${label(o.name)}"]:::own`], count = (a) => { const m = new Map(); for (const x of a) m.set(x[0], (m.get(x[0]) || 0) + 1); return [...m]; };
  count(o.sends).slice(0, 14).forEach(([t, n], i) => l.push(`  s${i}{{"${label(t)}"}}:::other`, `  app -->|sends ${n}| s${i}`));
  count(o.listens).slice(0, 14).forEach(([t, n], i) => l.push(`  r${i}{{"${label(t)}"}}:::in`, `  r${i} -->|listens to ${n}| app`));
  return [...l, ...look(l)].join('\n');
}

// All applications. One line for each pair: solid for calls, dotted for events, thick for reading the other's tables.
const arrow = { calls: '-->', events: '-.->', tables: '==>' };
const colour = (links) => [['events', '#d97706'], ['tables', '#dc2626']].flatMap(([how, c]) => { const n = links.flatMap((x, i) => (x.how === how ? [i] : [])); return n.length ? [`  linkStyle ${n.join(',')} stroke:${c}`] : []; });
const node = (a, type) => (type === 'web app' ? `  ${id(a)}(["${label(a)}"])` : type === 'library' ? `  ${id(a)}[/"${label(a)}"/]` : `  ${id(a)}["${label(a)}"]`);
const GROUPS = [['web', 'Screens'], ['core', 'Services'], ['side', 'Reports, messages, setup'], ['lib', 'Libraries']];
const MANY = 6; // from this many links of one kind, an application that no other service calls gets a text in its box instead of lines
export function system(apps, links) {
  if (!links.length) return '';
  const used = new Set(links.flatMap((x) => [x.from, x.to])), list = apps.filter((a) => used.has(a.name)), type = new Map(list.map((a) => [a.name, a.type])), web = (n) => type.get(n) === 'web app';
  const free = (n) => !links.some((x) => x.to === n && !web(x.from)); // only screens use it, or nobody
  const group = (n) => (web(n) ? 'web' : type.get(n) === 'library' ? 'lib' : free(n) && links.some((x) => x.from === n && x.how !== 'calls') ? 'side' : 'core');
  const said = new Map(), drawn = links.filter((x) => { const same = links.filter((y) => y.from === x.from && y.how === x.how); if (same.length < MANY || !free(x.from)) return true; said.set(`${x.from} ${x.how}`, [x.from, { calls: 'calls', events: 'hears events of', tables: 'reads tables of' }[x.how], same.length]); return false; });
  const text = (n) => [label(n), ...[...said.values()].filter((s) => s[0] === n).map((s) => `${s[1]} ${s[2]} applications`)].join('<br/>');
  const out = ['graph LR'];
  for (const [g, title] of GROUPS) { const in_ = list.filter((a) => group(a.name) === g); if (in_.length) out.push(`  subgraph ${g}["${title}"]`, ...in_.map((a) => `    ${id(a.name)}${web(a.name) ? `(["${text(a.name)}"])` : `["${text(a.name)}"]`}`), '  end'); }
  out.push(...drawn.map((x) => `  ${id(x.from)} ${arrow[x.how]} ${id(x.to)}`));
  for (const [how, c] of [['events', '#d97706'], ['tables', '#dc2626']]) { const n = drawn.flatMap((x, i) => (x.how === how ? [i] : [])); if (n.length) out.push(`  linkStyle ${n.join(',')} stroke:${c}${how === 'events' ? ',stroke-dasharray:4' : ''}`); }
  for (const [g, f, s] of [['web', '#dbeafe', '#2563eb'], ['core', '#ecfdf5', '#059669'], ['side', '#fef3c7', '#d97706'], ['lib', '#f1f5f9', '#64748b']]) { const n = list.filter((a) => group(a.name) === g); if (n.length) out.push(`  classDef c_${g} fill:${f},stroke:${s},color:#0f172a`, `  class ${n.map((a) => id(a.name)).join(',')} c_${g}`); }
  return out.join('\n');
}
export function around(app, apps, links) {
  const l = links.filter((x) => x.from === app || x.to === app); if (!l.length) return ''; const used = new Set(l.flatMap((x) => [x.from, x.to]));
  const text = { calls: 'calls', events: 'hears events', tables: 'reads tables' };
  return ['graph LR', ...apps.filter((a) => used.has(a.name)).map((a) => node(a.name, a.type)), ...l.map((x) => `  ${id(x.from)} ${arrow[x.how]}|"${text[x.how]}${x.n ? ` (${x.n})` : ''}"| ${id(x.to)}`), ...colour(l), `  style ${id(app)} stroke-width:4px`].join('\n');
}
