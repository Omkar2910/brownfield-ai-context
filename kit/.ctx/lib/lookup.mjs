// The lookups. They read the Markdown catalogue, the confirmed rules and the code, and print a few lines instead of whole files.
import fs from 'node:fs';
import { externals, stateOf, HOW } from './external.mjs';
import path from 'node:path';
import { git, read, isTest, isCode, matchAny } from './repo.mjs';
import { functionAt } from './scan.mjs';
import { past } from './index.mjs';
import { contract } from './contract.mjs';
import { pathMatch } from './map.mjs';
import { rows, PAGE_FILES, MADE, WRITTEN } from './pages.mjs';
import { readApps, readApp, productPage, WEB } from './product.mjs';
import * as W from './written.mjs';
import { cut, whole, wholeIn } from './parts.mjs';
import { wordIndex } from './words.mjs';
import { term, named, lines, check as checkTerms } from './terms.mjs';
import { concerns, techs } from './ways.mjs';
import { load, statusText } from './rules.mjs';

const STOP = new Set(`a about above add added after all also an and any are as at be because been before being but by can cannot change changed could create currently did do does doing done each edit error expected feature field file fix for form from get has have how if in into is it its just let like list make may more must need new no not now of on one only open or other our out page please problem remove same save see select set should show so some still such than that the their them then there these they this those to try two type under up update use used user users using value values view want was way we were what when where which while who will with without work wrong would you your`.split(' '));
const stem = (w) => w.replace(/ies$/, 'y').replace(/sses$/, 'ss').replace(/([^s])s$/, '$1').replace(/(ing|ed)$/, '');
export const words = (s) => (s.replace(/([a-z0-9])([A-Z])/g, '$1 $2').toLowerCase().match(/[a-z][a-z0-9]+/g) || []).filter((w) => !STOP.has(w)).map(stem).filter((w) => w.length > 1);

// BM25: rare words count more than common ones, and long texts do not win by being long.
export function rank(docs, query, b = 0.6, k = 1.4) {
  const q = [...new Set(query)], df = new Map(), n = docs.length || 1; let total = 0;
  // A document has its words in t, or the asked words already counted in tf and their number in len.
  for (const d of docs) { if (d.t) { d.len = d.t.length; d.tf = new Map(); for (const w of d.t) if (q.includes(w)) d.tf.set(w, (d.tf.get(w) || 0) + 1); } for (const w of d.tf.keys()) df.set(w, (df.get(w) || 0) + 1); total += d.len; }
  const avg = total / n || 1;
  for (const d of docs) { d.score = d.boost || 0; d.hit = []; for (const w of q) { const f = d.tf.get(w); if (!f) continue; d.hit.push(w); d.score += Math.log(1 + (n - df.get(w) + 0.5) / (df.get(w) + 0.5)) * f * (k + 1) / (f + k * (1 - b + b * d.len / avg)); } }
  return docs.filter((d) => d.score > 0).sort((a, b2) => b2.score - a.score);
}

// fresh: this application's generated pages as the code is now. Without them the saved pages are read.
export function catalogue(root, cfg, product, fresh) {
  const name = cfg.application.name, dir = path.join(root, cfg.catalog.folder), out = [], apps = {}; let links = [];
  for (const f of PAGE_FILES) { const s = fresh && MADE.includes(f) ? fresh[f] : wholeIn(dir, f); if (s) for (const [at, x] of Object.entries(cut(f, s))) for (const r of rows(name, f, x)) if (r.section !== 'More of this page') out.push(at === f ? r : { ...r, at }); }
  const own = out.length, live = Object.entries(product?.live || {}); if (own) apps[name] = [...out];
  if (product?.dir) { Object.assign(apps, { ...readApps(path.join(product.dir, 'catalog')), ...apps }); for (const f of WRITTEN) { const p = path.join(product.dir, f); if (fs.existsSync(p)) out.push(...rows('product', f, fs.readFileSync(p, 'utf8'))); } }
  const ext = externals(root, product); for (const [a, x] of Object.entries(ext)) if (!apps[a]) apps[a] = x.rows;
  for (const [a, x] of live) apps[a] = readApp(a, x.folder);
  for (const [a, r] of Object.entries(apps)) if (a !== name) out.push(...r);
  if (live.length || Object.keys(ext).length || (product?.dir && fresh)) links = rows('product', 'product.md', productPage('product', apps)); else if (product?.dir && fs.existsSync(path.join(product.dir, 'product.md'))) links = rows('product', 'product.md', wholeIn(product.dir, 'product.md'));
  for (const r of out) r.t = [...words(r.sub), ...words(r.line)];
  const open = live.map(([a]) => a), services = Object.entries(ext).filter(([a]) => !open.includes(a)).map(([a, x]) => stateOf(a, x)), copied = Object.keys(apps).filter((a) => a !== name && !open.includes(a) && !ext[a]), missing = (cfg.product?.applications || []).filter((a) => a !== name && !apps[a]);
  return { name, rows: out, own, links, open, copied, missing, services };
}
// Which applications an answer covers. Without this, "nothing found" is read as "nobody uses it".
export function scope(cat, { short = false } = {}) {
  const own = cat.services || [], n = cat.open.length + cat.copied.length + own.length, few = (l) => (l.length > 12 ? `${l.slice(0, 12).join(', ')} and ${l.length - 12} more` : l.join(', ')), out = [];
  if (!n) out.push('No other application is known here: none is open next to this one, and there is no product context. Who else uses this is NOT known. Open the other repositories next to this one, or ask the person which applications use it.');
  else if (short) out.push(`Looked at ${n} other application${n > 1 ? 's' : ''}: ${few([...cat.open, ...cat.copied, ...own])}. An application that is not in this list was not looked at.`);
  else { if (cat.open.length) out.push(`Open on this computer: ${few(cat.open)}.`); if (cat.copied.length) out.push(`Known only by their connections, their code is not on this computer: ${few(cat.copied)}.`); if (own.length) out.push(`Services of other teams, known by their shared file: ${few(own)}.`); }
  if (cat.missing.length) out.push(`MISSING here, nothing is known about them: ${few(cat.missing)}. Ask the person before you say that nobody else is affected.`);
  const part = [...new Set(cat.rows.map((r) => r.app))].filter((a) => a !== cat.name).map((a) => [a, holes(cat, ['Calls', 'Tables', 'Events'], a)]).filter(([, l]) => l.length);
  if (part.length > 2) out.push(`NOT COMPLETE for ${part.length} applications: ${part.map(([a, l]) => `${a} (${l.map((r) => `${r.cells.Missing.toLowerCase()} in ${r.cells.Files} files`).join(', ')})`).join('; ')}. They may use this application without being named here. The files are named in their pages, under "Not complete". Search their code.`);
  else for (const [a, l] of part) out.push(`NOT COMPLETE for ${a}: ${l.map((r) => `files that ${r.cells['These files']} (${r.cells.Files}): ${r.cells['For example']}`).join('; ')}. It may use this application without being named here. Search its code.`);
  return out;
}
// Where the pages of an application are known to be incomplete. Said with every answer that a missing row could turn round.
export const holes = (cat, areas, app = cat.name) => cat.rows.filter((r) => r.app === app && r.section === 'Not complete' && (!areas || areas.includes(r.cells.Missing) || r.cells.Missing === 'Code')).filter((r, i, l) => l.findIndex((x) => x.cells.Missing === r.cells.Missing) === i);
export function holeLines(cat, areas) {
  const l = holes(cat, areas).map((r) => `- ${r.cells.Missing === 'Access' ? 'access rules' : r.cells.Missing.toLowerCase()}: files that ${r.cells['These files']}${/Access|Addresses/.test(r.cells.Missing) ? '' : ', and gave no row, or not all'} (${r.cells.Files}): ${r.cells['For example']}`);
  return l.length ? [...l, 'A missing row does not mean "there is none". Search these files before you say so.'] : l;
}
// Calls and events of this application whose other side is in no application known here.
const unmatched = (cat) => cat.links.filter((r) => r.section === 'Not matched' && r.cells.Application === cat.name);
const show = (r, own) => { const c = Object.entries(r.cells).filter(([, v]) => v); return `- ${r.app === own || r.file === 'product.md' ? '' : r.app === 'product' ? '**all applications** ' : `**${r.app}** `}[${r.at || r.file} > ${r.sub || r.section}] ${c[0]?.[1] || ''}${c.length > 1 ? ` (${c.slice(1).map(([k, v]) => `${k.toLowerCase()}: ${v.length > 260 ? `${v.slice(0, 260)}...` : v}`).join('; ')})` : ''}`; };
const cap = (l, n) => (l.length > n ? [...l.slice(0, n), `  and ${l.length - n} more`] : l);
export const ruleLine = (r) => `- ${r.id} ${r.rule} (${r.where}; ${statusText(r.status)}${/^none/i.test(r.test) || !r.test ? '; no test' : `; test ${r.test}`})`;
export const factLine = (f, late) => `- ${f.rule} (confirmed by ${f.owner || 'nobody'}${late ? ', REVIEW OVERDUE: check it' : ''}; ${f.file})`;

// Who depends on this application, and on what.
export function neighbours(cat) {
  const l = cat.links.filter((r) => r.section === 'Links'), me = cat.name;
  return { uses: l.filter((r) => r.cells.From === me).map((r) => `${r.cells.To} (${r.cells.How})`), usedBy: l.filter((r) => r.cells.To === me).map((r) => `${r.cells.From} (${r.cells.How})`) };
}
export const readers = (cat, table) => cat.links.filter((r) => r.section === 'Tables read by another application' && r.cells['Owned by'] === cat.name && r.cells.Table === table);
export const callers = (cat, endpoint) => cat.links.filter((r) => r.section === 'Calls between applications' && r.cells.Of === cat.name && r.cells.Endpoint === endpoint);
// Calls from this repository to its own endpoint, such as a screen beside its service. A service that calls a named address means another one.
export const callersHere = (cat, endpoint) => { const [verb, p] = endpoint.split(' '); return cat.rows.filter((r) => r.app === cat.name && r.section === 'Calls it makes').filter((r) => { const [v, q] = r.cells.Call.split(' '); return (v === verb || v === 'ANY' || verb === 'ANY') && (WEB.test(r.cells.File) || !r.cells['Base address']) && pathMatch(q, p) > 0 && !cat.links.some((l) => l.section === 'Calls between applications' && l.cells['Called by'] === cat.name && l.cells.Files === r.cells.File && pathMatch(q, l.cells.Endpoint.split(' ')[1] || '') > 0); }); };
// Said when the asked files have no user: the table can still have readers, and its class was perhaps not among the files.
export const readHere = (cat) => { const t = [...new Set(cat.links.filter((r) => r.section === 'Tables read by another application' && r.cells['Owned by'] === cat.name).map((r) => r.cells.Table))]; return t.length ? [`  But other applications read these tables of this one directly: ${t.slice(0, 8).join(', ')}${t.length > 8 ? ` and ${t.length - 8} more` : ''}. Is your change about one of them? Ask for it by name: impact <table>`] : []; };
const readerLine = (r) => `- table ${r.cells.Table} is read directly by **${r.cells['Read by']}**: ${r.cells.Files}`;

// From the words of the request to code in this repo, through the contract of another application:
// a value or type there, the endpoints that carry it, and the files here that call them.
function throughContracts(root, ix, cat, hits) {
  const out = new Map(), named = hits.some((r) => r.boost); // an application named in the request comes before the others
  for (const h of hits.filter((r) => r.app !== cat.name && (!named || r.boost) && ['Reference values in code', 'Types in the endpoints', 'Endpoints'].includes(r.section)).slice(0, 12)) {
    const rs = cat.rows.filter((r) => r.app === h.app), types = rs.filter((r) => r.section === 'Types in the endpoints' && (r === h || (h.cells.Name && r.cells.File === h.cells.File && new RegExp(`: (?:\\w+<)?${h.cells.Name}\\b`).test(r.cells.Fields))));
    for (const e of h.section === 'Endpoints' ? [h] : rs.filter((r) => r.section === 'Endpoints' && types.some((t) => new RegExp(`\\b${t.cells.Type}\\b`).test(`${r.cells.Takes} ${r.cells.Returns}`)))) {
      const key = `${h.app} ${e.cells.Endpoint}`; if (out.has(key) || !cat.links.some((r) => r.section === 'Calls between applications' && r.cells.Of === h.app && r.cells['Called by'] === cat.name && r.cells.Endpoint === e.cells.Endpoint)) continue;
      const here = [];
      for (const [f, x] of Object.entries(ix.files)) for (const [v, p, line] of x.calls || []) if (`${v} ${p}` === e.cells.Endpoint && !isTest(f)) {
        const fn = functionAt(read(root, f), line);
        const by = fn ? git(root, ['grep', '-lF', '--untracked', '-e', `.${fn}(`]).split('\n').filter((u) => u && u !== f && ix.files[u] && !isTest(u)) : [];
        here.push([f, fn, by.slice(0, 3)]);
      }
      const t = types.find((x) => new RegExp(`\\b${x.cells.Type}\\b`).test(`${e.cells.Takes} ${e.cells.Returns}`)); if (here.length) out.set(key, { app: h.app, end: e.cells.Endpoint, t, value: h.section === 'Reference values in code' ? h : null, here });
    }
  }
  const lines = new Map(); // one line for each type, not for each endpoint
  for (const o of out.values()) { const k = `${o.app} ${o.t?.cells.Type || o.end}`, l = lines.get(k) || { ...o, ends: [], at: [] }; l.ends.push(o.end); l.at.push(...o.here); lines.set(k, l); }
  const place = (at) => [...new Set(at.map((x) => x[0]))].slice(0, 3).map((f) => { const m = at.filter((x) => x[0] === f); return `${f}${m[0][1] ? ` (${m.map((x) => x[1]).filter(Boolean).join(', ')})` : ''}${m.some((x) => x[2].length) ? `, used by ${[...new Set(m.flatMap((x) => x[2]))].slice(0, 4).join(', ')}` : ''}`; }).join('; ');
  return [...lines.values()].slice(0, 3).map((l) => `- **${l.app}** ${l.ends.slice(0, 5).join(', ')}${l.t ? `. ${l.t.cells.Type}: ${l.t.cells.Fields.length > 260 ? `${l.t.cells.Fields.slice(0, 260)}...` : l.t.cells.Fields}` : ''}${l.value ? `. ${l.value.cells.Name}: ${l.value.cells.Values.slice(0, 120)}` : ''}. Called here in ${place(l.at)}`);
}

const ROLE = new Set(words('Entity Service Impl Controller Rest Repository Mapper Aggregate Command Handler Component Resource Dao Dto Model Manager Facade Api Effects Reducer Actions Store Module Test Spec Index Page Detail List Platform Read Write Jpa')), MIGRATION = /(^|\/)(migrations?|changelog|flyway|liquibase)\/.*\.(sql|xml)$|(^|\/)V\d[\w.]*__.*\.sql$/i;
// Rows to begin with, such as data.sql. They change with the tables, but a story is seldom about them.
const onlyData = (s) => /\binsert\s+into\b/i.test(s) && !/\b(create|alter|drop|update|delete)\b/i.test(s.replace(/'(?:''|[^'])*'/g, ''));
const NAMED = 2; // tried on the history of four applications: the same hits, with the right one higher
const PAST = { n: 12, weight: 8 }; // set on the history of two products, then tried on others
// Likely files: the words of the text in path and content, plus names, screen texts and quoted texts that point at one place.
// known: names in the code that a person wrote down for a word of the request.
function likelyFiles(root, ix, request, limit, cfg, before, known = []) {
  const text = [request, ...known].join('\n');
  const low = text.toLowerCase(), boost = new Map(), why = new Map(), add = (f, n, w) => { boost.set(f, (boost.get(f) || 0) + n); why.set(f, w); };
  const names = new Set([...text.matchAll(/\b[A-Z][a-z0-9]+(?:[A-Z][A-Za-z0-9]*)+\b|\b[\w-]+(?:\.[\w-]+)+\b|\b[a-z]+(?:[A-Z][a-z0-9]+)+\b/g)].map((m) => m[0]));
  for (const n of names) for (const [f, e] of Object.entries(ix.files)) if ((e.decl || []).includes(n) || path.posix.basename(f) === n) add(f, 14, `named in the text: ${n}`);
  const grep = (q, n, w, only = []) => { const l = git(root, ['grep', '-lF', '--untracked', '-e', q, '--', ...only]).split('\n').filter((f) => f && ix.files[f]); if (l.length < 25) for (const f of l) add(f, n / Math.log2(l.length + 1), w); };
  for (const tf of ix.all.filter((f) => /(i18n|translations?|locales?|lang)\/.*\ben\b[^/]*\.json$/i.test(f)).slice(0, 3)) {
    let j; try { j = JSON.parse(read(root, tf)); } catch { continue; } const hits = [];
    const walk = (o, k) => { for (const [a, v] of Object.entries(o)) if (typeof v === 'string') { if (v.length > 7 && v.length < 90 && low.includes(v.toLowerCase())) hits.push([[...k, a].join('.'), v]); } else if (v && typeof v === 'object') walk(v, [...k, a]); }; walk(j, []);
    for (const [k, v] of hits.sort((a, b) => b[1].length - a[1].length).slice(0, 8)) grep(k, 10, `shows "${v}"`, ['*.html', '*.ts', '*.tsx', '*.jsx', '*.vue', '*.js']);
  }
  for (const q of [...text.matchAll(/["'`]([^"'`\n]{5,80})["'`]|\b([a-z]+(?:[._-][a-z0-9]+){2,})\b/g)].map((m) => m[1] || m[2]).slice(0, 8)) grep(q, 11, `contains "${q.slice(0, 40)}"`);
  // "on the customer page": the screens with that name, the detail page first.
  const screens = [...low.matchAll(/\b([a-z]{3,}) (?:details? )?(?:page|screen|view|dialog|form|tab)\b/g)].flatMap((m) => ix.all.filter((f) => /\.(html|tsx|jsx|vue|svelte|cshtml)$/.test(f) && !isTest(f)).map((f) => ({ f, n: path.posix.basename(f).toLowerCase().split(/[.\-_]/).slice(0, -1).filter((x) => x !== 'component') })).filter((x) => x.n[0] === m[1])
    .map((x) => ({ file: x.f, why: `screen: ${m[1]}`, r: (/^(details?|page|view|show)$/.test(x.n[1] || '') ? 0 : 2) + x.n.length + x.f.split('/').length / 10 })).sort((a, b) => a.r - b.r).slice(0, 2));
  // "customer": Customer, CustomerEntity and CustomerService are about exactly this, CustomerPortraitCommand is about something else too.
  const asks = new Set(words(text)), about = (f) => { const b = words(path.posix.basename(f).replace(/\.\w+$/, '')).filter((w) => !ROLE.has(w)); return b.length > 0 && b.length < 3 && b.every((w) => asks.has(w)); };
  const q = words(text), files = ix.all.filter((f) => ix.files[f] && isCode(f) && !isTest(f) && !/component-test/.test(f));
  const uq = [...new Set(q)], wi = wordIndex(root, ix, files, words), docs = files.map((f, i) => { const p = [...words(f), ...words(path.posix.basename(f))], tf = new Map(); for (const w of uq) { const n = wi.count(i, w) + p.filter((x) => x === w).length; if (n) tf.set(w, n); } return { f, boost: boost.get(f), tf, len: wi.len[i] + p.length }; });
  const inPath = new Map(rank(files.map((f) => ({ f, t: words(f) })), q, 0.3, 0.6).map((d) => [d.f, d.score])); for (const d of docs) d.boost = (d.boost || 0) + (inPath.get(d.f) || 0) * 0.8 + (about(d.f) ? NAMED : 0);
  // Earlier changes that were asked for in similar words, and the files they took.
  const done = rank(past(root, cfg, before).map((c) => ({ c, t: [...words(c.s), ...words(c.s), ...words(c.b)] })), q).slice(0, PAST.n), vote = new Map(); for (const d of done) for (const f of d.c.f) if (ix.files[f]) { const v = vote.get(f) || vote.set(f, { n: 0, s: d.c.s }).get(f); v.n += d.score / done[0].score / Math.log2(d.c.f.length + 1); }
  for (const d of docs) if (vote.has(d.f)) d.boost += PAST.weight * vote.get(d.f).n;
  const top = rank(docs, q);
  // A screen is one thing for a person: its code, template and style are one line.
  const seen = new Set(screens.map((x) => x.file)), one = new Map(), key = (f) => f.replace(/\.[^./]+$/, ''), reason = (d) => { const v = vote.get(d.f); return why.get(d.f) || `${d.hit.slice(0, 5).join(', ')}${v && v.n > 0.25 ? `${d.hit.length ? '; ' : ''}changed for "${v.s.slice(0, 70)}"` : ''}` || 'changed for similar work before'; };
  for (const x of screens) one.set(key(x.file), x);
  let olds = 0; for (const d of top) { if (MIGRATION.test(d.f) && !why.has(d.f) && ++olds > 1) continue; if (/\.sql$/i.test(d.f) && !why.has(d.f) && !/\b(sample|seed|demo|test|start\w*) data\b/.test(low) && onlyData(read(root, d.f))) continue; if (d.score <= top[0].score * 0.3) break; if (seen.has(d.f)) continue; const o = one.get(key(d.f)); if (o) { if (!(o.also ||= []).includes(path.posix.extname(d.f))) o.also.push(path.posix.extname(d.f)); continue; } if (one.size >= limit) continue; one.set(key(d.f), { file: d.f, why: reason(d) }); }
  const w = asked(request, uq, docs, top), list = [...one.values()].slice(0, w.weak ? 4 : limit); list.words = w; return list;
}

// Which words of the request the code knows, so that a weak answer is not taken for a good one.
const KEYWORD = new Set('continue break return class public private static final void switch case default throw catch finally null true false string number object function const import package extend implement improve handle handling get gets getting better sometimes always never nothing something still behaviour behavior clerk prefer preferred'.split(' '));
function asked(request, uq, docs, top) {
  const raw = new Map(); for (const w of request.match(/[A-Za-z][A-Za-z0-9]+/g) || []) for (const s of words(w)) if (!raw.has(s)) raw.set(s, w.toLowerCase());
  const n = (w) => docs.reduce((a, d) => a + (d.tf.has(w) ? 1 : 0), 0), own = [...raw].filter(([s, w]) => uq.includes(s) && !KEYWORD.has(s) && !KEYWORD.has(w) && !/exception$/.test(w)).map(([s, w]) => ({ s, w, n: n(s) })), missing = own.filter((x) => !x.n).map((x) => x.w), found = own.filter((x) => x.n), best = new Set(top.slice(0, 5).flatMap((d) => d.hit)), used = found.filter((x) => best.has(x.s));
  // Weak: every word that led to the best files is everywhere, so it does not point at a place. Something named in the text always does.
  const weak = !used.some((x) => x.n <= Math.max(3, docs.length * 0.2)) && !top.slice(0, 1).some((d) => d.boost > 12);
  return { missing, found: used, weak, total: docs.length };
}

// Words of the request that people explained in glossary.md, and the names they have in this code.
const termsIn = (all, q, app) => named(all.filter((x) => x.e.page === 'glossary.md').map((x) => term(x.e, x.app ? '' : app)), q, words, app);
const namesOf = (terms, app) => [...new Set(terms.flatMap((t) => t.code.filter((x) => !x.app || x.app === app).map((x) => x.name.replace(/:\d+.*$/, '')).filter((n) => !/[\s*{]/.test(n))))].slice(0, 12);
// The agreed way for a kind of work. What this repository says for itself counts more than the list of the product.
export function patternsFor(own, shared, mine) { const l = own.entries.filter((e) => e.page === 'patterns.md'), has = new Set(l.map((e) => (e.cells.For || '').toLowerCase())); return [...l.map((e) => ({ e, app: '' })), ...shared.entries.filter((e) => e.page === 'patterns.md' && !has.has((e.cells.For || '').toLowerCase())).map((e) => ({ e, app: 'all applications' }))].filter((x) => concerns(x.e.cells.Technology, mine)); }

// What people wrote down that fits the request or the likely files: traps and decisions, flows, words.
function noted(ix, own, shared, q, files, cat) {
  const near = files.slice(0, 6).map((x) => x.file), decl = (f) => ix.files[f]?.decl || [], here = new Set(W.forFiles(own, near, decl)), all = [...own.entries.map((e) => ({ e, app: '' })), ...shared.entries.map((e) => ({ e, app: 'all applications' }))], out = [];
  const pick = (l, words_, least) => rank(l.map((x) => ({ x, boost: here.has(x.e) ? 2 : 0, t: words_(x.e) })), q).filter((d) => here.has(d.x.e) || d.hit.length >= least || d.hit.length === new Set(q).size);
  const traps = pick(all.filter((x) => /^(traps|decisions)/.test(x.e.page) && !/^done/i.test(x.e.status)), (e) => words(`${e.text} ${e.why} ${e.where} ${e.cells['Instead of'] || ''}`), 2).slice(0, 5).map((d) => W.entryLine(d.x.e, d.x.app)); if (traps.length) out.push('## Known traps and decisions', ...traps, '');
  const flows = new Map(); for (const x of all) if (x.e.page === 'flows.md') { const k = `${x.app}|${x.e.title}`; (flows.get(k) || flows.set(k, { ...x, steps: [], t: words(x.e.title) }).get(k)).steps.push(x.e); } for (const f of flows.values()) f.t.push(...f.t, ...f.steps.flatMap((e) => words(`${e.text} ${e.where}`)));
  const hit = rank([...flows.values()], q).filter((f) => f.hit.length > 1).slice(0, 2); if (hit.length) out.push('## Flows', ...hit.map((f) => `- ${f.app ? `**${f.app}** ` : ''}${f.e.title}: ${f.steps.map((e) => `${e.cells.Step}. ${e.cells.Application ? `[${e.cells.Application}] ` : ''}${e.text}${e.where ? ` (${e.where})` : ''}`).join(' ')}${f.e.by ? '' : ' Not confirmed.'}`), '');
  const ways = pick(patternsFor(own, shared, techs(ix.all)), (e) => words(`${e.cells.For} ${e.cells.For} ${e.cells.Use} ${e.cells.Words || ''}`), 1).filter((d) => d.hit.some((w) => words(`${d.x.e.cells.For} ${d.x.e.cells.Words || ''} ${d.x.e.cells.Use}`).includes(w))).slice(0, 5); if (ways.length) out.push('## How this team does it', ...ways.map((d) => `${W.entryLine(d.x.e, d.x.app)}`), '');
  // Parts written in full, such as one request step by step: named here, read when the work needs them. One line for each page.
  const told = new Map(); for (const e of own.entries) if (e.part && (here.has(e) || (e.name && words(e.name).filter((w) => q.includes(w)).length > 1))) (told.get(e.where) || told.set(e.where, []).get(e.where)).push(e.title); if (told.size) out.push('## Explained in', ...[...told].slice(0, 4).map(([f, l]) => `- ${f}: ${l.join(', ')}`), '');
  const terms = termsIn(all, q, cat.name); if (terms.length) out.push('## Words', ...lines(cat, terms), '');
  return out;
}

// How far the list of files can be trusted, in one or two lines.
function sure(w, terms) {
  if (!w) return []; const known = new Set(terms.flatMap((x) => words(x.by))), missing = w.missing.filter((x) => !words(x).every((s) => known.has(s))), out = [];
  if (missing.length) out.push(`Not found in the code: ${missing.slice(0, 8).join(', ')}. The code may use other names for this.`);
  if (w.weak && !terms.length) out.push(`WEAK MATCH: ${w.found.length ? `only ${w.found.map((x) => `"${x.w}" (in ${x.n} of ${w.total} files)`).join(' and ')} led to these files` : 'no word of the request is in the code'}. Do not plan or repair on this list. Ask the person which screen, message or step they mean, or search with the names used in the code. A word that people use here and the code does not belongs into glossary.md.`);
  return out;
}

// Sections with detail for one question. "start" would fill up with them, "find" and "impact" show them.
const DEEP = ['Not complete', 'Code that uses the table', 'Rules about the table', 'How a request runs', 'Parts that run', 'Parts from libraries', 'Fixed colours that have a name', 'Fixed colours without a name', 'Screen widths, spacing and fonts'];
export function start(root, cfg, ix, cat, facts, late, text, { before, own: mineW = { entries: [] }, shared = { entries: [] } } = {}) {
  // A number such as R-02 stands for the row with that number, so the lookup is made with its words.
  const ids = new Set(text.match(/\b[A-Z]{1,4}-\d+\b/g) || []), out = [], book = load(root, cfg), asked_ = !ids.size ? [] : [...book.rules.filter((r) => ids.has(r.id)).map((r) => [ruleLine(r), `${r.rule} ${r.where}`, r.places]), ...book.questions.filter((x) => ids.has(x.id)).map((x) => [`- ${x.id}: ${x.text}`, x.text, []]), ...mineW.entries.filter((e) => ids.has(e.id)).map((e) => [W.entryLine(e), `${e.text} ${e.where}`, e.places]), ...shared.entries.filter((e) => ids.has(e.id)).map((e) => [W.entryLine(e, 'all applications'), e.text, []])];
  if (asked_.length) { out.push('## Named in the request', ...asked_.map((x) => x[0]), ''); text += `\n${asked_.map((x) => `${x[1]} ${x[2].map((p) => path.posix.basename(p.file)).join(' ')}`).join('\n')}`; }
  const q = words(text);
  const all = rank(cat.rows.filter((r) => { r.boost = r.app !== cat.name && words(r.app).every((w) => q.includes(w)) ? 1 : 0; return (r.app === cat.name && !DEEP.includes(r.section)) || !['Libraries', 'Technology', 'Building blocks', 'Notes in the code', 'Same code in two places', 'Large files', 'Places to look at', 'Boundaries', 'Tests for each block', 'Test data and helpers', 'Largest classes that no test names or uses', 'Values in the repository', 'Settings the code reads', ...DEEP].includes(r.section); }), q), best = all[0]?.score || 0;
  const via = throughContracts(root, ix, cat, all), terms = termsIn([...mineW.entries.map((e) => ({ e })), ...shared.entries.map((e) => ({ e, app: 'all applications' }))], q, cat.name), files = likelyFiles(root, ix, text, 8, cfg, before, namesOf(terms, cat.name));
  const rules = rank(facts.map((f) => ({ f, boost: files.slice(0, 5).some((x) => matchAny(x.file, f.applies)) ? 3 : 0, t: words(`${f.rule} ${f.words.join(' ')} ${f.code.join(' ')}`) })), q).map((d) => factLine(d.f, late(d.f)));
  // At most four lines of one page, so that a long page does not hide a setting or an event. The best line of a page may be weaker.
  const seen = new Map(), own = all.filter((r) => { if (r.app !== cat.name || WRITTEN.includes(r.file) || /code that was not read/.test(r.cells.What || '')) return false; const g = /GraphQL$/.test(r.section), k = g ? 'GraphQL' : r.file, n = seen.get(k) || 0; if (n > (g ? 1 : 3) || r.score < best * (n ? 0.45 : 0.3)) return false; seen.set(k, n + 1); return true; }).slice(0, 9), theirs = [...all.filter((r) => r.app !== cat.name && r.file === 'rules.md' && r.cells.Rule && r.hit.length > 1).slice(0, 2), ...all.filter((r) => HOW.includes(r.section) && r.file === 'external.md').slice(0, 3)], other = [...theirs, ...all.filter((r) => r.app !== cat.name && !WRITTEN.includes(r.file) && !HOW.includes(r.section) && r.score > best * 0.6).slice(0, 5)];
  // An endpoint whose address says what the request says: the class that answers belongs to the likely files, also when its size hides the words.
  const door = own.find((r) => r.section === 'Endpoints' && r.hit.length > 2), at = door && Object.keys(ix.files).filter((f) => f === door.cells.File || f.endsWith(`/${door.cells.File}`)); if (at?.length === 1 && !files.some((x) => x.file === at[0])) { files.splice(1, 0, { file: at[0], why: `answers ${door.cells.Endpoint}` }); if (files.length > 8) files.length = 8; }
  const tables = new Set(own.filter((r) => r.file === 'data.md' && r.sub).map((r) => r.sub)), mine = [...new Set(cat.rows.filter((r) => r.app === cat.name && r.section === 'Tables').map((r) => r.sub))];
  for (const x of files) { const s = read(root, x.file); for (const t of mine) if (s.includes(t)) tables.add(t); }
  const near = files.slice(0, 5).map((x) => x.file), page = book, hits = rank(page.rules.map((r) => ({ r, at: r.places.some((p) => near.includes(p.file)), t: words(r.rule) })), q), most = hits[0]?.score || 0;
  const match = hits.filter((d) => d.score > most * 0.4 && (d.at || d.hit.length > 1)).slice(0, 6).map((d) => d.r), spots = match.slice(0, 3).flatMap((r) => r.places);
  // A rule that stands next to a matching one in the code belongs to it, also when it uses other words.
  const beside = page.rules.filter((r) => !match.includes(r) && r.places.some((p) => spots.some((x) => x.file === p.file && Math.abs(x.line - p.line) < 4))).slice(0, 2);
  const biz = [...match, ...beside].map(ruleLine), asks = page.questions.filter((x) => biz.some((l) => l.includes(`open question ${x.id})`) || l.includes(`open question ${x.id};`))).map((x) => `- ${x.id}: ${x.text}${x.options ? ` Options: ${x.options}` : ''}`);
  if (rules.length) out.push('## Rules that people confirmed', ...cap(rules, 8), '');
  if (biz.length) out.push('## Business rules in the code', ...biz, ...(asks.length ? ['Open questions for a person:', ...asks] : []), '');
  out.push(...noted(ix, mineW, shared, q, files, cat));
  out.push('## Likely files', ...(files.length ? files.map((x) => `- ${x.file}${x.also ? ` and ${x.also.join(', ')}` : ''}  (${x.why})`) : ['- no match: search the code yourself']), ...sure(files.words, terms), '');
  if (own.length) out.push('## Catalogue', ...own.map((r) => show(r, cat.name)), '');
  const gap = holeLines(cat); if (gap.length) out.push('## Not complete', ...gap, '');
  if (tables.size) out.push(`Tables near this: ${cap([...tables], 8).join(', ').replace(',   and', ' and')}. For the code that changes one, what each method leaves out, its rules and other readers: node .ctx/ctx.mjs impact <table>`, '');
  if (files.slice(0, 5).some((x) => /\.(html|[jt]sx|vue|s?css|less)$/.test(x.file) || (x.also || []).some((e) => /html|css/.test(e))) && cat.rows.some((r) => r.app === cat.name && r.file === 'components.md')) out.push(`Screens: ${cfg.catalog.folder}/components.md has the parts to use and the nearest screens to copy${cat.rows.some((r) => r.app === cat.name && r.file === 'styling.md') ? ', styling.md the names for colours and sizes' : '. There is no styling.md, because no styles were found in this repository'}.`, '');
  const n = neighbours(cat), direct = [...tables].flatMap((t) => readers(cat, t)).map(readerLine);
  out.push('## Other applications');
  if (cat.links.length) out.push(`Uses: ${n.uses.join(', ') || 'none found in what could be read'}.`, `Used by: ${n.usedBy.join(', ') || 'none found in what could be read'}.`, ...direct, ...via, ...other.map((r) => show(r, cat.name)));
  out.push(...scope(cat)); const lost = unmatched(cat).filter((r) => words(`${r.cells.What} ${r.cells.File}`).some((w) => q.includes(w))).slice(0, 4); if (lost.length) out.push(`The other side is not known: ${lost.map((r) => `${r.cells.What} (${r.cells.File})`).join('; ')}.`);
  const ask = files.map((x) => x.file).filter((f) => matchAny(f, cfg.ask)), old = files.map((x) => x.file).filter((f) => matchAny(f, cfg.legacy));
  if (ask.length) out.push('', `A person must agree to the plan before you change: ${ask.join(', ')}`); if (old.length) out.push('', `Old code, do not copy its style: ${old.join(', ')}`);
  return { out, files: files.length, own: own.length, likely: files.map((x) => x.file), shown: files.flatMap((x) => [x.file, ...(x.also || []).map((e) => x.file.replace(/\.[^./]+$/, e))]), pages: own.map((r) => r.file), schema: tables.size > 0, ask: ask.length > 0 };
}

// The glossary of this application and of the product, checked against the rules and against itself.
export const glossary = (own, shared, cat) => checkTerms([...own.entries.filter((e) => e.page === 'glossary.md').map((e) => term(e, cat.name)), ...shared.entries.filter((e) => e.page === 'glossary.md').map((e) => term(e, ''))], cat, words);

export function find(root, cat, facts, late, text, { own = { entries: [] }, shared = { entries: [] } } = {}) {
  const q = words(text), out = ['## Catalogue', ...cap(rank([...cat.rows, ...cat.links.filter((r) => /Events between|Tables read|Calls between/.test(r.section)).map((r) => ({ ...r, t: words(r.line) }))], q).map((r) => show(r, cat.name)), 20)]; if (out.length === 1) out.push('- nothing', ...holeLines(cat));
  const terms = termsIn([...own.entries.map((e) => ({ e })), ...shared.entries.map((e) => ({ e, app: 'all applications' }))], q, cat.name); if (terms.length) out.unshift('## Words', ...lines(cat, terms), '');
  const rules = rank(facts.map((f) => ({ f, t: words(`${f.rule} ${f.words.join(' ')} ${f.applies.join(' ')}`) })), q).map((d) => factLine(d.f, late(d.f))); if (rules.length) out.push('', '## Rules that people confirmed', ...cap(rules, 8));
  // Exact text in this repo and in the repos next to it.
  const up = path.dirname(root), repos = [root, ...fs.readdirSync(up).map((d) => path.join(up, d)).filter((d) => d !== root && fs.existsSync(path.join(d, '.git')))], hits = [];
  for (const r of repos.slice(0, 60)) { const l = git(r, ['grep', '-c', '-i', '-w', '-F', '-e', text, '--', ':!*.lock', ':!*package-lock.json', ':!docs/catalog']).trim().split('\n').filter(Boolean).map((x) => [x.slice(0, x.lastIndexOf(':')), Number(x.slice(x.lastIndexOf(':') + 1))]).sort((a, b) => b[1] - a[1]); if (l.length) hits.push(`- ${path.basename(r)}: ${l.reduce((a, x) => a + x[1], 0)} lines in ${l.length} files: ${l.slice(0, 3).map((x) => x[0]).join(', ')}${l.length > 3 ? ', ...' : ''}`); }
  out.push('', '## Exact text in the repositories on this computer', ...(hits.length ? hits : ['- nothing'])); return out;
}

const reportsOf = (cat, app, table) => cat.rows.filter((r) => r.app === app && r.section === 'Reports' && (r.cells.Tables || '').split(', ').includes(table)).map((r) => `report ${r.cells.Report}`);

// Where a column ends up: field, API, database logic, reports, other applications. By name, so a person or the AI has to look.
export function column(root, ix, cat, t, c) {
  const own = cat.rows.filter((r) => r.app === cat.name), row = own.find((r) => r.section === 'Tables' && r.sub === t && r.cells.Column === c); if (!row) return null;
  const field = row.cells['Field in code'] || '', grep = (q, ...p) => git(root, ['grep', '-lwF', '--untracked', ...q.flatMap((x) => ['-e', x]), '--', ...p]).split('\n').filter((f) => f && ix.files[f] && !isTest(f)), up = (s) => s[0].toUpperCase() + s.slice(1), names = [...new Set([field, c.replace(/_(\w)/g, (m, x) => x.toUpperCase()), c].filter(Boolean))];
  const out = [`# Column ${t}.${c}`, '', show(row, cat.name), '', '## In this application'], entity = Object.keys(ix.files).find((f) => /@Table\b/.test(read(root, f)) && new RegExp(`["']${t}["']`, 'i').test(read(root, f))), users = entity ? new Set([entity, ...(ix.usedBy.get(entity) || [])]) : null;
  const code = grep([...new Set([c, ...(field ? [`get${up(field)}`, `set${up(field)}`, `is${up(field)}`] : names)])]).filter((f) => !users || users.has(f) || new RegExp(`\\b${t}\\b`, 'i').test(read(root, f)));
  out.push(...(code.length ? cap(code.map((f) => `- ${f}`), 15) : ['- no file found by name']));
  const logic = own.filter((r) => r.section === 'Logic in the database' && `${r.cells.Reads}, ${r.cells.Writes}, ${r.cells.On}`.split(', ').includes(t)), named = (r) => { const f = ix.all.find((x) => x === r.cells.File || x.endsWith(`/${r.cells.File}`)); return f && new RegExp(`\\b${c}\\b`, 'i').test(read(root, f)); };
  if (logic.length) out.push('', '## Logic in the database', ...logic.map((r) => `- ${r.cells.Kind} ${r.cells.Name} ${(r.cells.Writes || '').split(', ').includes(t) ? 'writes the table' : r.cells.On === t ? 'runs on changes of the table' : 'reads the table'}${named(r) ? ' and its file names the column' : ''} (${r.cells.File})`));
  const types = own.filter((r) => /^Types in (the (endpoints|messages)|GraphQL)$/.test(r.section) && names.some((n) => new RegExp(`(^|, )${n}: `).test(r.cells.Fields))), ends = own.filter((r) => /^(Endpoints|GraphQL)$/.test(r.section) && types.some((x) => new RegExp(`\\b${x.cells.Type}\\b`).test(`${r.cells.Takes} ${r.cells.Returns}`)));
  if (types.length) out.push('', '## In the API, a field with the same name', ...types.map((r) => `- ${r.cells.Type} (${r.cells.File}): ${ends.filter((e) => new RegExp(`\\b${r.cells.Type}\\b`).test(`${e.cells.Takes} ${e.cells.Returns}`)).map((e) => e.cells.Endpoint || `GraphQL ${e.cells.Field}`).slice(0, 8).join(', ') || (r.section === 'Types in GraphQL' ? 'in the GraphQL schema' : 'in messages')}`));
  const far = [...readers(cat, t).map((r) => { const l = reportsOf(cat, r.cells['Read by'], t); return `- **${r.cells['Read by']}** reads the table directly: ${r.cells.Files}${l.length ? ` (${l.join(', ')})` : ''}`; })], by = new Map(); for (const e of ends) for (const r of callers(cat, e.cells.Endpoint)) (by.get(r.cells['Called by']) || by.set(r.cells['Called by'], new Set()).get(r.cells['Called by'])).add(r.cells['Used in'] || r.cells.Files);
  const here = [...new Set(ends.filter((e) => e.cells.Endpoint).flatMap((e) => callersHere(cat, e.cells.Endpoint)).map((r) => r.cells['Used in'] || r.cells.File))]; if (here.length) out.push('', '## Called in this repository, through the API', ...cap(here.map((x) => `- ${x}`), 8));
  for (const [a, s] of by) far.push(`- **${a}** gets it through the API: ${[...new Set([...s].flatMap((x) => x.split(', ')))].slice(0, 8).join(', ')}`);
  out.push('', '## Other applications', ...(far.length ? far : [...(cat.links.length ? ['- none found in what could be read'] : []), ...scope(cat, { short: true })])); return out;
}

// Everything about one table: its columns, the code that changes it, the rules, and who else reads it.
export function table(cat, t) {
  const own = cat.rows.filter((r) => r.app === cat.name && r.sub === t), of = (s) => own.filter((r) => r.section === s), c = of('Tables'); if (!c.length) return null;
  const gap = holeLines(cat, ['Tables']), line = (r) => { const v = Object.values(r.cells).filter(Boolean); return `- ${v[0]}${v[1] ? `: ${v.slice(1, 3).join(': ')}` : ''}${r.cells['Leaves out'] ? `. LEAVES OUT ${r.cells['Leaves out']}` : ''}`; }, out = [`# Table ${t}`, '', `Page: docs/catalog/${c[0].at || c[0].file}`, '', '## Columns', ...cap(c.map((r) => `- ${r.cells.Column} (${[r.cells.Type, r.cells.Required && 'required', r.cells.Key, r.cells.Meaning, r.cells['Personal data or class']].filter(Boolean).join('; ')})`), 60)];
  const code = of('Code that uses the table'), rules = of('Rules about the table'); if (code.length) out.push('', '## Code that uses it', ...cap(code.map(line), 25)); if (rules.length) out.push('', '## Business rules', ...rules.map((r) => `- ${r.cells.Id} ${r.cells.Rule}`));
  if (gap.length) out.push('', '## Not complete', ...gap);
  const far = readers(cat, t).map((r) => { const l = reportsOf(cat, r.cells['Read by'], t); return `- **${r.cells['Read by']}** reads the table directly: ${r.cells.Files}${l.length ? ` (${l.join(', ')})` : ''}`; });
  out.push('', '## Other applications', ...(far.length ? far : [...(cat.links.length ? ['- none found, in what could be read, that reads the table directly'] : []), ...scope(cat, { short: true })])); return out;
}

// The endpoints a file has a part in: the ones it answers, the ones a contract describes, and the ones that take or give a class of it.
function ends(own, f, e, text) {
  const all = own.filter((r) => r.section === 'Endpoints').map((r) => r.cells), out = new Map((e.serves || []).map(([v, p]) => [`${v} ${p}`, '']));
  if (/\.(ya?ml|json|raml)$/.test(f)) for (const [v, p] of contract(f, text)) { const x = p.replace(/\{[^}]*\}/g, '{}').replace(/(.)\/$/, '$1'), fit = all.map((c) => [c.Endpoint, c.Endpoint.split(' ')]).filter(([, [w, q]]) => w === v && (pathMatch(x, q, []) || (q.length > 2 && x.endsWith(q)) || (x.length > 2 && q.endsWith(x)))).sort((a, b) => (b[1][1] === x) - (a[1][1] === x))[0]; if (fit) out.set(fit[0], ', in this contract,'); }
  // A class that is a field of another one goes out with it.
  const names = new Set(e.decl || []), types = own.filter((r) => /^Types in the endpoints$/.test(r.section)), has = (s, n) => new RegExp(`\\b${n}\\b`).test(s || ''); for (let i = 0; i < 3; i++) for (const t of types) if (!names.has(t.cells.Type) && [...names].some((n) => has((t.cells.Fields || '').replace(/(^|, )\w+:/g, '$1'), n))) names.add(t.cells.Type);
  for (const c of all) { const n = [...names].find((x) => has(`${c.Takes} ${c.Returns}`, x)); if (n && !out.has(c.Endpoint)) out.set(c.Endpoint, `, with ${n},`); }
  return out;
}

// What is known about these files, and who outside this repo depends on them.
export function about(root, ix, cat, files, cfg) {
  const here = [], lines = new Set(), out = new Set(), again = new Map(), retest = (app, what) => what && (again.get(app) || again.set(app, new Set()).get(app)).add(what), own = cat.rows.filter((r) => r.app === cat.name), tables = [...new Set(own.filter((r) => r.section === 'Tables').map((r) => r.sub))];
  const biz = load(root, cfg).rules.filter((r) => r.places.some((p) => files.includes(p.file))).map(ruleLine);
  for (const f of files) {
    const n = path.posix.basename(f), s = read(root, f), e = ix.files[f] || {};
    for (const r of own) if (Object.values(r.cells).some((c) => c.split(', ').some((x) => x === n || x === f))) lines.add(show(r, cat.name));
    for (const t of tables) if (new RegExp(`\\b${t}\\b`).test(s)) { lines.add(`- [data.md > ${t}] this file uses the table`); for (const r of readers(cat, t)) { out.add(readerLine(r)); retest(r.cells['Read by'], reportsOf(cat, r.cells['Read by'], t).join(', ') || r.cells.Files); } }
    for (const [end, how] of ends(own, f, e, (x) => read(root, x))) { const c = callers(cat, end), h = callersHere(cat, end); if (h.length) here.push(`- ${end}${how} is called in this repository by ${[...new Set(h.map((r) => `${r.cells.File}${r.cells['Used in'] ? ` (used in ${r.cells['Used in']})` : ''}`))].join(', ')}`); if (c.length) out.add(`- ${end}${how} is called by ${[...new Set(c.map((r) => `**${r.cells['Called by']}** (${r.cells.Files})`))].join(', ')}`); for (const r of c) retest(r.cells['Called by'], r.cells['Used in'] || r.cells.Files); }
    for (const r of cat.links) if (r.section === 'Events between applications' && ((r.cells['Sent by'] === cat.name && own.some((x) => x.section === 'Sends' && x.cells.File === n && x.cells.Event === r.cells.Event)) || (r.cells['Heard by'] === cat.name && r.cells.Files === n))) { out.add(`- event ${r.cells.Event}: ${r.cells['Sent by']} sends it, ${r.cells['Heard by']} listens (${r.cells.Files})`); if (r.cells['Heard by'] !== cat.name) retest(r.cells['Heard by'], `${r.cells.Files} (event ${r.cells.Event})`); }
  }
  const list = (s) => { const l = [...new Set([...s].flatMap((x) => x.split(', ')))]; return l.length > 8 ? `${l.slice(0, 8).join(', ')} and ${l.length - 8} more` : l.join(', '); };
  return { rules: cap(biz, 12), lines: [...cap(here, 12), ...cap([...lines], 12)], out: cap([...out], 12), again: [...again].sort((a, b) => (a[0] < b[0] ? -1 : 1)).map(([a, s]) => `- **${a}**: ${list(s)}`) };
}

// Compares the catalogue of the starting commit with the new one: what other applications use and this change takes away.
export function broken(root, cfg, base, pages, cat) {
  const at = (f) => git(root, ['show', `${base}:${cfg.catalog.folder}/${f}`]), old = PAGE_FILES.flatMap((f) => rows(cat.name, f, whole(f, at, (d) => git(root, ['ls-tree', '--name-only', base, `${cfg.catalog.folder}/${d}/`]).split('\n').filter(Boolean).map((x) => path.posix.basename(x))))), now = PAGE_FILES.flatMap((f) => rows(cat.name, f, pages[f] || '')), out = []; if (!old.length) return { must: [], notes: [] };
  const notes = [], pick = (l, s, k) => new Map(l.filter((r) => r.section === s).map((r) => [k(r), r])), gone = (s, k) => { const n = pick(now, s, k); return [...pick(old, s, k)].filter(([x]) => !n.has(x)); }, who = (l, k) => [...new Set(l.map((r) => `${r.cells[k]} (${r.cells.Files})`))].join(', ');
  const say = (key, msg, users) => (users ? out.push({ key, msg: `${msg}. Other applications depend on it: ${users}` }) : notes.push(`${msg}. ${cat.links.length ? 'No user was found. ' : ''}${scope(cat, { short: true }).join(' ')}`));
  for (const [k] of gone('Endpoints', (r) => r.cells.Endpoint)) say(k, `${k} is gone`, who(callers(cat, k), 'Called by'));
  for (const [k, r] of gone('Sends', (r) => r.cells.Event)) say(k, `Event ${k} is no longer sent`, who(cat.links.filter((x) => x.section === 'Events between applications' && x.cells['Sent by'] === cat.name && x.cells.Event === r.cells.Event), 'Heard by'));
  for (const [k, r] of gone('Tables', (r) => `${r.sub}.${r.cells.Column}`)) say(k, `Column ${k} is gone`, who(readers(cat, r.sub), 'Read by'));
  const n = pick(now, 'Types in the endpoints', (r) => r.cells.Type);
  for (const [t, r] of pick(old, 'Types in the endpoints', (x) => x.cells.Type)) { const left = new Set((n.get(t)?.cells.Fields || '').split(', ')), lost = n.has(t) ? r.cells.Fields.split(', ').filter((x) => /: /.test(x) && !left.has(x)) : []; if (!lost.length) continue; const ends = old.filter((x) => x.section === 'Endpoints' && new RegExp(`\\b${t}\\b`).test(`${x.cells.Takes} ${x.cells.Returns}`)); say(t, `${t} no longer has "${lost.join('", "')}"`, who(ends.flatMap((x) => callers(cat, x.cells.Endpoint)), 'Called by')); }
  return { must: out, notes };
}
