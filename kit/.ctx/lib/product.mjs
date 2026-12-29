// Joins the catalogues of all applications of one product. It reads only their Markdown pages, so it needs no other repository.
import fs from 'node:fs';
import path from 'node:path';
import { rows, page, tbl, fence, PAGE_FILES } from './pages.mjs';
import { wholeIn } from './parts.mjs';
import { CONNECT } from './connect.mjs';
import { pathMatch } from './map.mjs';
import * as D from './diagrams.mjs';

const uniq = (a) => [...new Map(a.map((x) => [JSON.stringify(x), x])).values()];
const plain = (s) => s.toLowerCase().replace(/[^a-z0-9]/g, '');
const section = (t, ...b) => { const x = b.filter(Boolean).join('\n\n'); return x ? `## ${t}\n\n${x}` : ''; };

// The pages in the repository itself, or the connections file where only that is known.
export const readApp = (name, dir) => [...PAGE_FILES, CONNECT].filter((f) => fs.existsSync(path.join(dir, f))).flatMap((f) => rows(name, f, wholeIn(dir, f)));
export function readApps(dir) {
  const out = {}; if (!fs.existsSync(dir)) return out;
  for (const a of fs.readdirSync(dir).sort()) { if (!fs.statSync(path.join(dir, a)).isDirectory()) continue; out[a] = readApp(a, path.join(dir, a)); }
  return out;
}

export const WEB = /\.([cm]?[jt]sx?|vue|svelte|html)$/;
export function join(apps) {
  const names = Object.keys(apps), of = (a, s) => apps[a].filter((r) => r.section === s), info = (a, f) => of(a, 'Inventory').find((r) => r.cells.Field === f)?.cells.Value || '';
  const list = names.map((name) => ({ name, type: info(name, 'Type') })), calls = [], events = [], tables = [], libs = [], lost = [];
  const serves = names.flatMap((a) => of(a, 'Endpoints').map((r) => { const [verb, p] = r.cells.Endpoint.split(' '); return { app: a, verb, path: p, service: info(a, 'Type') === 'service' }; }));
  const ops = new Map(); for (const a of names) for (const r of of(a, 'Client classes for other applications')) ops.set(r.cells.Operation, { app: a, endpoint: r.cells.Endpoint });
  const classes = new Map([...ops].map(([k, v]) => [k.split('.')[0], v.app]));
  // 1. Client classes published by another application.
  for (const a of names) for (const r of of(a, 'Uses from our other repositories')) { const to = classes.get(r.cells.Class); if (!to || to === a) continue; for (const op of r.cells['Operations used'].split(', ')) { const o = ops.get(`${r.cells.Class}.${op}`); calls.push([a, to, o?.endpoint || '(no address found)', `${r.cells.Class}.${op}`, r.cells.Files, r.cells['Used in'] || '']); } }
  // 2. Plain HTTP calls: the name of the base address decides, and the path where there is no name.
  const byName = (t) => { const x = plain(t || ''); if (x.length < 3) return null; const c = names.filter((n) => plain(n) === x), d = c.length ? c : names.filter((n) => plain(n).startsWith(x) || x.startsWith(plain(n))); return d.length === 1 ? d[0] : null; };
  for (const a of names) for (const r of of(a, 'Calls it makes')) {
    const [verb, p] = r.cells.Call.split(' '), named = byName(r.cells['Base address']); let best = [];
    for (const s of serves) if (s.app !== a && (!named || s.app === named) && (s.verb === verb || s.verb === 'ANY' || verb === 'ANY')) { const m = pathMatch(p, s.path) + (s.service ? 0 : -1); if (m > 0 && (!best.length || m >= best[0].m)) best = best.length && m === best[0].m ? [...best, { ...s, m }] : [{ ...s, m }]; }
    // A screen beside its own service: the call stays inside this repository, also when another application has the same address.
    const own = !named && serves.reduce((x, s) => (s.app === a && (s.verb === verb || s.verb === 'ANY' || verb === 'ANY') ? Math.max(x, pathMatch(p, s.path)) : x), 0); if (own && (WEB.test(r.cells.File) ? !best.length || own >= best[0].m : !best.length && !r.cells['Base address'])) continue;
    const to = named || (new Set(best.map((b) => b.app)).size === 1 ? best[0].app : null);
    if (to && to !== a) calls.push([a, to, best[0] ? `${best[0].verb} ${best[0].path}` : `${verb} ${p}`, best[0] ? 'HTTP' : 'HTTP, no such endpoint found there', r.cells.File, r.cells['Used in'] || '']); else if (!to) lost.push([a, r.cells.Call, r.cells.File]);
  }
  // 3. Events, through the topic and event text, or through the constants both sides use.
  const last2 = (s) => s.split('.').slice(-2).join('.');
  const topicOf = new Map(), sent = []; for (const a of names) { for (const r of of(a, 'Topics')) for (const k of [r.cells.Topic, ...(r.cells['Name in code'] || '').split(', ')]) if (k) topicOf.set(last2(k), [...(topicOf.get(last2(k)) || []), { app: a, topic: r.cells.Topic }]); for (const r of of(a, 'Sends')) sent.push({ app: a, event: r.cells.Event, topic: r.cells.Topic, message: r.cells.Message || '', names: (r.cells['Name in code'] || '').split(', ').map(last2) }); }
  for (const a of names) for (const r of of(a, 'Listens to')) {
    const refs = [r.cells.Topic, ...(r.cells['Name in code'] || '').split(', ')].filter(Boolean).map(last2), ev = r.cells.Event, own = refs.flatMap((x) => topicOf.get(x) || []);
    // Constant classes often have the same name in several repositories. The event decides then, not the topic.
    let hit = sent.filter((s) => (ev === '(all)' ? own.some((t) => t.topic === s.topic && t.app === s.app) || s.topic === r.cells.Topic : s.event === ev || [last2(ev), ...refs].some((x) => s.names.includes(x))));
    const near = hit.filter((s) => own.some((t) => t.app === s.app) || s.topic === r.cells.Topic); if (near.length) hit = near;
    if (hit.length) for (const s of hit) { if (s.app !== a) events.push([s.event, s.topic, s.app, a, r.cells.File, s.message, r.cells.Message || '']); } else if (new Set(own.map((t) => t.app)).size === 1) { if (own[0].app !== a) events.push([ev, own[0].topic, own[0].app, a, r.cells.File, '', r.cells.Message || '']); } else lost.push([a, `event ${ev} on ${r.cells.Topic}`, r.cells.File]);
  }
  // 4. Tables of one application that another one reads.
  const owner = new Map(); for (const a of names) for (const r of [...of(a, 'Tables'), ...of(a, 'Tables it owns')]) owner.set(r.sub || r.cells.Table, a);
  for (const a of names) for (const r of of(a, 'Tables of other applications that are read here')) { const o = owner.get(r.cells.Table); if (o && o !== a) tables.push([r.cells.Table, o, a, r.cells.Files]); }
  // 5. Libraries of our own.
  const pub = new Map(); for (const a of names) for (const r of of(a, 'Modules')) if (r.cells['Published as']) pub.set(r.cells['Published as'], a);
  for (const a of names) for (const r of of(a, 'Libraries')) { const o = pub.get(r.cells.Library); if (o && o !== a) libs.push([a, o, r.cells.Library, r.cells.Version || '', of(o, 'Modules').find((x) => x.cells['Published as'] === r.cells.Library)?.cells.Version || '']); }
  const links = []; for (const [how, l] of [['calls', calls.map((c) => [c[0], c[1]])], ['events', events.map((e) => [e[3], e[2]])], ['tables', tables.map((t) => [t[2], t[1]])]]) { const m = new Map(); for (const [f, t] of l) m.set(`${f}\0${t}`, (m.get(`${f}\0${t}`) || 0) + 1); for (const [k, n] of m) links.push({ from: k.split('\0')[0], to: k.split('\0')[1], how, n }); }
  return { list, links, calls: uniq(calls), events: uniq(events), tables: uniq(tables), libs: uniq(libs), lost: uniq(lost), info, of };
}

export function productPage(name, apps, from = {}) {
  const j = join(apps), n = (a, s, k) => new Set(j.of(a, s).map((r) => (k ? r.cells[k] : r.sub))).size || '', shared = new Map(), told = (a, f) => { const v = j.info(a, f); return v && v !== '0' ? v : ''; };
  for (const [a, o] of j.libs) if (!j.links.some((l) => l.from === a && l.to === o)) (shared.get(o) || shared.set(o, new Set()).get(o)).add(a);
  const ask = (v) => (v === 'not filled in' ? '' : v), text = { calls: 'calls', events: 'hears its events', tables: 'reads its tables' };
  return page(`${name}: all applications`, 'How the applications of this product depend on each other. `catalog/<application>/connections.md` holds what others need to know about one application. All its pages are in its own repository.',
    section('Applications', tbl(['Application', 'Type', 'Purpose', 'Owner', 'Criticality', 'ID', 'Lifecycle', 'Screens', 'Endpoints', 'Tables', 'Events sent', 'Business rules', 'Copied'], j.list.map((a) => [a.name, a.type, ask(j.info(a.name, 'Purpose')), ask(j.info(a.name, 'Owner')), ask(j.info(a.name, 'Business criticality')), ask(j.info(a.name, 'Application ID')), ask(j.info(a.name, 'Lifecycle')), n(a.name, 'Screens', 'Address') || told(a.name, 'Screens'), n(a.name, 'Endpoints', 'Endpoint'), n(a.name, 'Tables') || n(a.name, 'Tables it owns', 'Table'), n(a.name, 'Sends', 'Event'), apps[a.name].filter((r) => r.file === 'rules.md' && r.cells.Rule).length || told(a.name, 'Business rules'), from[a.name] ? `${from[a.name].date}, ${from[a.name].commit}` : '']))),
    section('System overview', 'Solid arrow: calls. Dotted orange: listens to its events. Thick red: reads its tables directly. Round boxes are web apps.', fence(D.system(j.list, j.links))),
    section('Links', tbl(['From', 'How', 'To', 'Places'], j.links.map((l) => [l.from, text[l.how], l.to, l.n]).sort((a, b) => (a.join() < b.join() ? -1 : 1)))),
    section('Shared libraries', tbl(['Library', 'Used by'], [...shared].map(([l, s]) => [l, [...s].join(', ')]))),
    section('Versions of our own libraries that differ', tbl(['Library', 'From', 'Version there', 'Version: used by'], [...new Set(j.libs.map((l) => l[2]))].sort().map((lib) => { const u = j.libs.filter((l) => l[2] === lib && l[3]), v = [...new Set(u.map((l) => l[3]))].sort(), from = j.libs.find((l) => l[2] === lib); return v.length > 1 || (v.length && from[4] && v[0] !== from[4]) ? [lib, from[1], from[4], v.map((x) => `${x}: ${u.filter((l) => l[3] === x).map((l) => l[0]).join(', ')}`).join('; ')] : null; }).filter(Boolean))),
    section('Around each application', j.list.map((a) => { const d = D.around(a.name, j.list, j.links); return d && `### ${a.name}\n\n${fence(d)}`; }).filter(Boolean).join('\n\n')),
    section('Calls between applications', tbl(['Endpoint', 'Of', 'Called by', 'Through', 'Files', 'Used in'], j.calls.map(([a, b, e, t, f, u]) => [e, b, a, t, f, u]).sort((a, b) => (a.join() < b.join() ? -1 : 1)))),
    section('Events between applications', tbl(['Event', 'Topic', 'Sent by', 'Heard by', 'Files', 'Message', 'Read as'], j.events)),
    section('Tables read by another application', tbl(['Table', 'Owned by', 'Read by', 'Files'], j.tables)),
    section('Not read completely', ...((l) => [l.length ? 'These files were not read, so an arrow can be missing.' : '', tbl(['Application', 'Missing', 'Files', 'For example'], l)])(j.list.flatMap((a) => uniq(j.of(a.name, 'Not complete').map((r) => [a.name, r.cells.Missing, r.cells.Files, r.cells['For example']])).filter((r) => r[1] !== 'Access' && r[1] !== 'Screens')))),
    section('Not matched', j.lost.length ? 'Either the other repository is not in this product, or the address is built in a way the scripts cannot read.' : '', tbl(['Application', 'What', 'File'], j.lost)));
}
