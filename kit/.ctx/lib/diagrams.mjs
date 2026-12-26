// Mermaid pictures. Each has a size limit, because a picture with everything in it shows nothing. What was left out is written below it.
const id = (s) => `n_${s.replace(/\W/g, '_')}`;
const label = (s) => s.replace(/"/g, "'");
const plural = (n, w) => `${n} ${n === 1 || w.endsWith('s') ? w : w.endsWith('y') ? `${w.slice(0, -1)}ies` : `${w}s`}`;

export function components(o, maxLinks = 18) {
  if (o.groups.length < 2) return '';
  const main = ['controller', 'listener', 'command handler', 'service', 'job', 'repository', 'entity', 'screen', 'state', 'mapper', 'command', 'guard', 'settings'];
  const shown = o.links.slice(0, maxLinks), linked = new Set(shown.flatMap(([a, b]) => [a, b])), g = o.groups.filter((x) => linked.has(x.name)); if (g.length < 2) return '';
  const l = ['flowchart TB'], say = (x) => main.filter((k) => x.kinds[k]).slice(0, 3).map((k) => plural(x.kinds[k].length, k)).join(', ');
  if (o.endpoints.length) l.push(`  callers(["callers<br/>${plural(o.endpoints.length, 'endpoint')}"])`);
  for (const x of g) l.push(`  ${id(x.name)}["${label(x.name)}<br/>${say(x) || plural(x.files.length, 'file')}"]`);
  const tables = Object.keys(o.tables).length;
  if (tables) l.push(`  db[("database<br/>${plural(tables, 'table')}")]`);
  if (o.sends.length || o.listens.length) l.push('  topics{{"events"}}');
  const hold = (fs) => g.filter((x) => x.files.some((f) => fs.has(f)));
  if (o.endpoints.length) for (const x of hold(new Set(o.endpoints.map((e) => e.file)))) l.push(`  callers --> ${id(x.name)}`);
  for (const [a, b, n] of shown) l.push(`  ${id(a)} -->|${n}| ${id(b)}`);
  if (tables) for (const x of hold(new Set(o.classes.filter((c) => c.kind === 'repository').map((c) => c.file).concat(o.foreignTables.flatMap((t) => t[1]))))) l.push(`  ${id(x.name)} ==> db`);
  if (o.sends.length) for (const x of hold(new Set(o.sends.map((e) => e[3])))) l.push(`  ${id(x.name)} -. sends .-> topics`);
  if (o.listens.length) for (const x of hold(new Set(o.listens.map((e) => e[3])))) l.push(`  topics -. heard by .-> ${id(x.name)}`);
  if (o.calls.length) { l.push(`  others(["other applications<br/>${plural(o.calls.length, 'call')}"])`); for (const x of hold(new Set(o.calls.map((c) => c.file)))) l.push(`  ${id(x.name)} --> others`); }
  if (o.links.length > maxLinks) l.push(`  more["${o.links.length - maxLinks} weaker links are not shown"]:::note`, '  classDef note stroke-dasharray:4 4');
  return l.join('\n');
}

// Tables that belong together get one picture. Only keys are drawn, the columns are in the tables below it.
export function dataModel(tables, max = 16) {
  const left = new Set(Object.keys(tables).sort()), near = (t) => [...tables[t].fk.map((k) => k.to), ...Object.keys(tables).filter((x) => tables[x].fk.some((k) => k.to === t))].filter((x) => tables[x]), out = [];
  while (left.size) {
    const first = [...left].sort((a, b) => near(b).length - near(a).length || (a < b ? -1 : 1))[0], set = [first]; for (let i = 0; i < set.length && set.length < max; i++) for (const x of near(set[i])) if (!set.includes(x) && left.has(x) && set.length < max) set.push(x);
    set.forEach((x) => left.delete(x)); if (set.length < 2) break; const l = ['erDiagram'];
    for (const x of set.sort()) { const t = tables[x], fk = new Set(t.fk.flatMap((k) => k.cols)), show = Object.entries(t.cols).filter(([c]) => t.pk.includes(c) || fk.has(c) || t.uq.some((u) => u.cols.includes(c))).slice(0, 6); l.push(`  ${x} {`, ...show.map(([c, v]) => `    ${v.type.replace(/\W+/g, '_').replace(/_$/, '') || 'unknown'} ${c.replace(/\W/g, '_')}${[t.pk.includes(c) && 'PK', fk.has(c) && 'FK', !t.pk.includes(c) && !fk.has(c) && 'UK'].filter(Boolean).join(', ').replace(/^/, ' ')}`), '  }'); }
    const seen = new Set(); for (const x of set) for (const k of tables[x].fk) if (set.includes(k.to)) { const line = `  ${k.to} ${k.cols.every((c) => tables[x].pk.includes(c)) && tables[x].pk.length === k.cols.length ? '||--o|' : '||--o{'} ${x} : "${k.cols.join(', ')}"`; if (!seen.has(line)) { seen.add(line); l.push(line); } }
    out.push(l.join('\n'));
  }
  return out;
}

export function events(o) {
  if (!o.sends.length && !o.listens.length) return '';
  const l = ['flowchart LR', `  app["${label(o.name)}"]`], count = (a) => { const m = new Map(); for (const x of a) m.set(x[0], (m.get(x[0]) || 0) + 1); return [...m]; };
  count(o.sends).slice(0, 14).forEach(([t, n], i) => l.push(`  s${i}{{"${label(t)}"}}`, `  app -->|sends ${n}| s${i}`));
  count(o.listens).slice(0, 14).forEach(([t, n], i) => l.push(`  r${i}{{"${label(t)}"}}`, `  r${i} -->|listens to ${n}| app`));
  return l.join('\n');
}

// All applications. One line for each pair: solid for calls, dotted for events, thick for reading the other's tables.
const arrow = { calls: '-->', events: '-.->', tables: '==>' };
const colour = (links) => [['events', '#d97706'], ['tables', '#dc2626']].flatMap(([how, c]) => { const n = links.flatMap((x, i) => (x.how === how ? [i] : [])); return n.length ? [`  linkStyle ${n.join(',')} stroke:${c}`] : []; });
const node = (a, type) => (type === 'web app' ? `  ${id(a)}(["${label(a)}"])` : type === 'library' ? `  ${id(a)}[/"${label(a)}"/]` : `  ${id(a)}["${label(a)}"]`);
export function system(apps, links) {
  const used = new Set(links.flatMap((x) => [x.from, x.to])); if (!links.length) return '';
  return ['flowchart LR', ...apps.filter((a) => used.has(a.name)).map((a) => node(a.name, a.type)), ...links.map((x) => `  ${id(x.from)} ${arrow[x.how]} ${id(x.to)}`), ...colour(links)].join('\n');
}
export function around(app, apps, links) {
  const l = links.filter((x) => x.from === app || x.to === app); if (!l.length) return ''; const used = new Set(l.flatMap((x) => [x.from, x.to]));
  const text = { calls: 'calls', events: 'hears events', tables: 'reads tables' };
  return ['flowchart LR', ...apps.filter((a) => used.has(a.name)).map((a) => node(a.name, a.type)), ...l.map((x) => `  ${id(x.from)} ${arrow[x.how]}|"${text[x.how]}${x.n ? ` (${x.n})` : ''}"| ${id(x.to)}`), ...colour(l), `  style ${id(app)} stroke-width:4px`].join('\n');
}
