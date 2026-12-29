// Services of other teams, such as the sign-in service. One file for each: made by the team that owns it (share), read by the teams that call it (external).
import fs from 'node:fs';
import path from 'node:path';
import { git, loadConfig } from './repo.mjs';
import { rows, tbl, section, PAGE_FILES } from './pages.mjs';
import { contract, isContract } from './contract.mjs';
import { danger } from './knowledge.mjs';

export const SHARED = 'docs/shared', FOLDER = 'docs/external', HOW = ['How to use it', 'When it fails'], OLD = 180;
const HEAD = '<!-- Made by "ctx share" from the code. "How to use it", "When it fails" and "Contact" are written by people and stay when it is made again. -->';
const FROM = { Endpoints: ['Endpoint', 'Takes', 'Returns', 'Access'], 'Types in the endpoints': ['Type', 'Fields'], 'Client classes for other applications': ['Operation', 'Endpoint'], Topics: ['Topic'], Sends: ['Event', 'Topic', 'Message'], 'Types in the messages': ['Type', 'Fields'] };
const EMPTY = { 'How to use it': '| Topic | What to do | Status |\n|---|---|---|', 'When it fails': '| Sign | What it means | What the caller does | Status |\n|---|---|---|---|' };
const part = (s, name) => { const m = s.match(new RegExp(`^## ${name}\\n([\\s\\S]*?)(?=^## |$(?![\\s\\S]))`, 'm')); return m ? m[1].trim() : ''; };
const field = (s, name) => rows('', '', s).find((r) => r.section === '' && r.cells.Field === name)?.cells.Value || '';

function build(name, info, old, tables) {
  const keep = (k, d = '') => field(old, k) || d;
  return `${HEAD}\n# ${name}: for teams that use it\n\n${tbl(['Field', 'Value'], [['What it is for', info.purpose || keep('What it is for', 'not filled in')], ['Owner', info.owner || keep('Owner', 'not filled in')], ['Contact', keep('Contact', 'not filled in')], ['Version', info.version || ''], ['Made from', info.from], ['Date', info.date], ['Checked by the owner', keep('Checked by the owner', 'no')]])}\n\n${HOW.map((h) => `## ${h}\n\n${part(old, h) || EMPTY[h]}\n`).join('\n')}\n${tables}`.trimEnd() + '\n';
}
const table = (h, l) => (l.length ? `${section(h, tbl(FROM[h], l)).trim()}\n\n` : '');

// The file about this application. Tables, internal classes and weak places are not in it.
export function share(root, cfg, pages, { now }) {
  const file = path.join(root, SHARED, `${cfg.application.name}.md`), old = fs.existsSync(file) ? fs.readFileSync(file, 'utf8') : '', all = PAGE_FILES.flatMap((f) => (pages[f] ? rows(cfg.application.name, f, pages[f]) : []));
  const list = Object.keys(FROM).map((s) => table(s, all.filter((r) => r.section === s).map((r) => FROM[s].map((k) => r.cells[k] || '')))).join(''), info = (k) => { const v = all.find((r) => r.section === 'Inventory' && r.cells.Field === k)?.cells.Value || ''; return v === 'not filled in' ? '' : v; };
  const body = list + (/^## (Endpoints|Sends)/m.test(list) ? '' : '## Endpoints\n\nNone found.\n'), commit = git(root, ['rev-parse', '--short', 'HEAD']).trim();
  // The date is the day the offer changed, not the day of the command, so that a second run changes nothing.
  const same = old && body.trim() === old.slice(old.search(/^## (Endpoints|Topics|Sends|Types|Client)/m)).trim();
  const text = build(cfg.application.name, { purpose: info('Purpose'), owner: info('Owner'), version: same ? field(old, 'Version') : commit, from: 'the code, by the owner', date: same ? field(old, 'Date') : now }, old, body);
  const bad = text.split('\n').flatMap((l, i) => { const w = danger(l) || (/\bhttps?:\/\/(?!(?:[\w-]+\.)*(?:example\.\w+|w3\.org|openapis\.org|swagger\.io)\b)[\w.-]+/.test(l) && 'the address of a system or page. Give it to the caller in another way, or name the place where it stands') || (/\b(?:10|192\.168|172\.(?:1[6-9]|2\d|3[01]))(?:\.\d{1,3}){2,3}\b/.test(l) && 'an internal address'); return w ? [`line ${i + 1}: looks like ${w}`] : []; });
  if (bad.length) throw new Error(`Not written, because the file would hold something that must not be shared:\n- ${bad.slice(0, 8).join('\n- ')}\nCorrect the row in ${SHARED}/${cfg.application.name}.md, or the code it comes from.`);
  fs.mkdirSync(path.dirname(file), { recursive: true }); fs.writeFileSync(file, text);
  const open = [...HOW.filter((h) => !rows('', '', part(text, h)).length), ...['Owner', 'Contact'].filter((k) => field(text, k) === 'not filled in'), ...(/^no\b/i.test(field(text, 'Checked by the owner')) ? ['Checked by the owner'] : [])];
  return { file, open, changed: text !== old };
}

export const place = (root, product) => (product?.dir && !product.dir.includes(`${path.sep}.git${path.sep}`) ? path.join(product.dir, 'external') : path.join(root, FOLDER));
export function externals(root, product) {
  const out = {}; for (const d of [product?.dir && path.join(product.dir, 'external'), path.join(root, FOLDER)]) if (d && fs.existsSync(d)) for (const f of fs.readdirSync(d).filter((x) => x.endsWith('.md')).sort()) { const s = fs.readFileSync(path.join(d, f), 'utf8'), name = (s.match(/^# (.+?):/m) || [, f.slice(0, -3)])[1]; out[name] = { file: path.join(d, f), text: s, rows: rows(name, 'external.md', s), date: field(s, 'Date'), owner: field(s, 'Owner'), checked: !/^(no\b|$)/i.test(field(s, 'Checked by the owner')), from: field(s, 'Copied from') }; }
  return out;
}
export const stateOf = (name, e, now = Date.now()) => { const days = Math.floor((now - Date.parse(e.date)) / 864e5); return `${name} (${[e.date || 'no date', e.checked ? '' : 'NOT checked by its owner', days > OLD ? `OLD: ${days} days` : ''].filter(Boolean).join(', ')})`; };

// Adds a service, or renews it, and says what is different from the copy before.
export function add(root, product, source, { name, now }) {
  let src = path.resolve(source); if (fs.existsSync(src) && fs.statSync(src).isDirectory()) { const c = loadConfig(src).application.name || path.basename(src); src = path.join(src, SHARED, `${c}.md`); }
  if (!fs.existsSync(src)) throw new Error(`${src} is not there. The owner makes it with: node .ctx/ctx.mjs share`);
  let text = fs.readFileSync(src, 'utf8'); const dir = place(root, product), api = isContract(text), id = (name || (api ? path.basename(src).replace(/\.\w+$/, '') : (text.match(/^# (.+?):/m) || [, path.basename(src, '.md')])[1])).replace(/[^\w.-]+/g, '-'), file = path.join(dir, `${id}.md`), old = fs.existsSync(file) ? fs.readFileSync(file, 'utf8') : '', rel = path.relative(root, src).split(path.sep).join('/');
  if (api) text = build(id, { from: `the contract ${path.basename(src)}, not by the owner`, date: now }, old, table('Endpoints', contract(src, () => text).map(([v, p]) => [`${v} ${p}`, '', '', ''])));
  else if (!/^## Endpoints|^## Sends|^## How to use it/m.test(text)) throw new Error(`${src} is not in the form of a shared file, and not an OpenAPI or RAML file. For a PDF or a wiki page, let the AI tool write the file: see ctx-create-context, "Services of other teams".`);
  const bad = text.split('\n').flatMap((l, i) => (danger(l) ? [`line ${i + 1}: ${danger(l)}`] : [])); if (bad.length) throw new Error(`Not taken over, a person has to look at it first:\n- ${bad.slice(0, 5).join('\n- ')}`);
  text = text.replace(/^\| Copied from \|.*\n/m, '').replace(/^(\| Checked by the owner \|.*\n)/m, `$1| Copied from | ${rel} |\n`);
  fs.mkdirSync(dir, { recursive: true }); fs.writeFileSync(file, text); return { id, file, isNew: !old, changes: old ? differ(old, text) : [] };
}
export function differ(a, b) {
  const of = (s) => new Map(rows('', '', s).filter((r) => FROM[r.section] || HOW.includes(r.section)).map((r) => { const [first, ...v] = Object.entries(r.cells).filter(([k]) => k !== 'Status'); return [`${r.section}\0${first?.[1]}`, v.filter((x) => x[1]).map(([k, x]) => `${k.toLowerCase()} ${x}`).join(', ')]; })), x = of(a), y = of(b), out = [];
  for (const [k, v] of x) { const [s, n] = k.split('\0'); if (!y.has(k)) out.push({ kind: 'GONE', section: s, name: n }); else if (y.get(k) !== v) out.push({ kind: 'CHANGED', section: s, name: n, was: v, now: y.get(k) }); }
  for (const k of y.keys()) if (!x.has(k)) out.push({ kind: 'new', section: k.split('\0')[0], name: k.split('\0')[1] });
  return out;
}
