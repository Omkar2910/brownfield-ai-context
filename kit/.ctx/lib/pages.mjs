// Turns what scan.mjs found into short Markdown pages with diagrams, and reads such pages back for the lookups.
import * as D from './diagrams.mjs';

const uniq = (a) => [...new Set(a)];
const cell = (c) => String(c ?? '').replace(/\r?\n/g, ' ').replace(/\\/g, '\\\\').replace(/\|/g, '\\|').trim();
// Columns that are empty in every row are left out.
export function tbl(head, rows) {
  if (!rows.length) return ''; const keep = head.map((_, i) => i === 0 || rows.some((r) => cell(r[i])));
  const l = (r) => `| ${r.filter((_, i) => keep[i]).map(cell).join(' | ')} |`; return [l(head), `|${head.filter((_, i) => keep[i]).map(() => '---').join('|')}|`, ...rows.map(l)].join('\n');
}
const section = (title, ...parts) => { const b = parts.filter(Boolean).join('\n\n'); return b ? `## ${title}\n\n${b}` : ''; };
export const page = (title, about, ...sections) => { const b = sections.filter(Boolean); return b.length ? `<!-- Made by "ctx catalog" from the code. Do not edit: changes are overwritten. Rules that only people know go into .ctx/facts -->\n# ${title}\n\n${about}\n\n${b.join('\n\n')}\n` : ''; };
export const fence = (d) => (d ? `\`\`\`mermaid\n${d}\n\`\`\`` : '');
const PERSONAL = /(^|_)(surname|family_?name|fore_?name|given_?name|first_?name|last_?name|middle_name|maiden|full_name|email|e_mail|phone|mobile|birth|dob|street|postal|zip|ssn|passport|tax_?id|national_id|iban|nationality|gender|ip_address)(_|$)/;

export function pages(o) {
  const n = o.name, s = o.short, out = {}, ab = o.about, cols = (t) => Object.entries(t.cols);
  const type = o.endpoints.length ? 'service' : o.classes.some((c) => c.kind === 'screen') ? 'web app' : 'library';
  const files = (l) => uniq(l.map(s)).join(', ');
  const kinds = {}; for (const c of o.classes) (kinds[c.kind] ||= []).push(c.name);

  out['application.md'] = page(`${n}: application`, 'What it is, how it is built and what it depends on.',
    section('Inventory', tbl(['Field', 'Value', 'From'], [
      ['Application', n, '.ctx/config.json'], ['Type', type, ''], ['Purpose', ab.purpose || o.purpose || 'not filled in', ab.purpose ? '.ctx/config.json' : o.purposeFrom], ['Owner', ab.owner || o.owner || 'not filled in', ab.owner ? '.ctx/config.json' : o.ownerFrom],
      ['Business criticality', ab.criticality || 'not filled in', ab.criticality ? '.ctx/config.json' : ''], ['Lifecycle', ab.lifecycle || o.lifecycle || 'not filled in', ab.lifecycle ? '.ctx/config.json' : ''],
    ])),
    section('Technology', tbl(['What', 'Version', 'File'], o.stack.map(([a, b, f]) => [a, b, s(f)]))),
    section('Architecture', o.groups.length > 1 ? 'Boxes are packages or folders. Arrows mean "uses", the number is how many files do.' : '', fence(D.components(o))),
    section('Patterns found', tbl(['Pattern', 'Seen in the code'], o.patterns)),
    section('Building blocks', tbl(['Package or folder', 'Files', 'Main classes'], o.groups.map((g) => [g.name, g.files.length, ['controller', 'listener', 'command handler', 'service', 'job', 'repository', 'state', 'screen'].flatMap((k) => g.kinds[k] || []).slice(0, 10).join(', ')]))),
    section('Blocks that use each other in both directions', tbl(['Block', 'Block', 'Files each way'], o.links.filter(([a, b]) => a < b && o.links.some(([x, y]) => x === b && y === a)).map(([a, b, c]) => [a, b, `${c} and ${o.links.find(([x, y]) => x === b && y === a)[2]}`]))),
    section('Modules', tbl(['Module', 'Published as', 'Code files', 'Version'], o.modules.map((m) => [...m.slice(0, 3), m[4]]))),
    section('Uses from our other repositories', tbl(['Class', 'Operations used', 'Files', 'Used in', 'Package'], o.uses.map((u) => [u.cls, u.ops.join(', '), files(u.files), u.usedIn.join(', '), u.full.slice(0, u.full.lastIndexOf('.'))]))),
    section('Systems outside', tbl(['System', 'Files'], uniq(o.systems.map((x) => x[0])).map((k) => [k, files(o.systems.filter((x) => x[0] === k).map((x) => x[1]))]).concat(uniq(o.hosts.map((h) => h[0])).map((h) => [h, uniq(o.hosts.filter((x) => x[0] === h).map((x) => `setting ${x[1]}`)).join(', ')])))),
    section('Libraries', tbl(['Library', 'Version', 'File'], o.libs.map(([a, b, f]) => [a, b, s(f)]))),
    section('Known debt', tbl(['Kind', 'Note', 'File'], o.debt.map(([a, b, f]) => [a, b, s(f)]))),
    section('What the scripts could not read', tbl(['What', 'Count'], o.unread)));

  out['api.md'] = page(`${n}: APIs`, 'Endpoints it offers and calls it makes.',
    section('Overview', o.endpoints.length + o.calls.length ? 'From left to right: what callers ask for, the class that answers, what it uses, other applications.' : '', fence(D.apis(o))),
    section('Endpoints', tbl(['Endpoint', 'Takes', 'Returns', 'Access', 'File'], o.endpoints.map((e) => [`${e.verb} ${e.path}`, e.takes, e.returns, e.access, s(e.file)]))),
    section('Types in the endpoints', tbl(['Type', 'Fields', 'File'], o.types.map(([a, b, f]) => [a, b, s(f)]))),
    section('Client classes for other applications', tbl(['Operation', 'Endpoint', 'File'], o.clients.map((c) => [`${c.cls}.${c.method}`, `${c.verb} ${c.path}`, s(c.file)]))),
    section('Calls it makes', tbl(['Call', 'Base address', 'File', 'Used in'], o.calls.map((c) => [`${c.verb} ${c.path}`, c.target, s(c.file), c.usedIn.join(', ')]))),
    section('In a contract, not found in the code', tbl(['Endpoint', 'File'], o.onlyContract.map((e) => [`${e.verb} ${e.path}`, s(e.file)]))),
    section('Specification files', tbl(['File'], o.specs.map((f) => [f]))));

  out['events.md'] = page(`${n}: events`, 'Messages it sends and listens to.',
    section('Overview', fence(D.events(o))),
    section('Topics', tbl(['Topic', 'Name in code'], o.topics)),
    section('Sends', tbl(['Event', 'Topic', 'Message', 'Name in code', 'File'], o.sends.map(([t, e, k, f, m]) => [e || t, t, m, k, s(f)]))),
    section('Listens to', tbl(['Event', 'Topic', 'Message', 'Name in code', 'File'], o.listens.map(([t, e, k, f, m]) => [e, t, m, k, s(f)]))),
    section('Types in the messages', tbl(['Type', 'Fields', 'File'], o.messages.map(([a, b, f]) => [a, b, s(f)]))));

  const key = (t, c) => uniq([t.pk.includes(c) && 'primary key', ...t.fk.filter((k) => k.cols.includes(c)).map((k) => `to ${k.to}`), ...t.uq.filter((k) => k.cols.includes(c)).map((k) => (k.cols.length > 1 ? `unique with ${k.cols.filter((x) => x !== c).join(', ')}` : 'unique'))].filter(Boolean)).join('; ');
  const names = Object.keys(o.tables).sort();
  out['data.md'] = page(`${n}: data`, `Tables, what the columns mean, reference values and reports.${names.length ? ' "Personal data?" is a guess from the column name.' : ''}`,
    section('Data model', D.dataModel(o.tables).map(fence).join('\n\n')),
    section('Tables', names.map((x) => { const t = o.tables[x]; return `### ${x}\n\n${t.entity ? `Class ${t.entity}, ${s(t.entityFile)}. ` : ''}${t.store === 'type' ? 'A type inside other tables. ' : t.store ? `${t.store}. ` : ''}${t.fromCode ? 'No migration creates it: read from the class.' : `Created in ${s(t.file)}.`}\n\n${tbl(['Column', 'Type', 'Required', 'Key', 'Field in code', 'Meaning', 'Personal data?'], cols(t).map(([c, v]) => [c, v.type, v.required ? 'yes' : '', key(t, c), v.field, v.note, PERSONAL.test(c) ? 'maybe' : '']))}`; }).join('\n\n')),
    section('Logic in the database', tbl(['Name', 'Kind', 'On', 'Reads', 'Writes', 'Calls', 'Called in', 'File'], o.routines.map((r) => [r.name, r.kind, r.on, r.reads.join(', '), r.writes.join(', '), r.calls.join(', '), files(r.calledIn), s(r.file)]))),
    section('Tables of other applications that are read here', tbl(['Table', 'Files'], o.foreignTables.map(([t, f]) => [t, files(f)]))),
    section('Reference values in the database', tbl(['Table', 'Columns', 'Values', 'File'], o.seeds.map(([a, b, c, f]) => [a, b, /passw|secret|token/i.test(b) ? '(hidden)' : c, s(f)]))),
    section('Reference values in code', tbl(['Name', 'Values', 'File'], o.enums.map(([a, b, f]) => [a, b, s(f)]))),
    section('Reports', tbl(['Report', 'What', 'Fields', 'Tables', 'File'], o.reports.map((r) => [...r.slice(0, 4), s(r[4])]))));

  out['config.md'] = page(`${n}: settings`, 'Passwords and keys are hidden.',
    section('Feature flags', tbl(['Setting', 'Value', 'File'], o.flags.map(([a, b, f]) => [a, b, s(f)]))),
    section('Values in the repository', tbl(['Setting', 'Value', 'File'], o.config.map(([a, b, f]) => [a, b, s(f)]))),
    section('Settings the code reads', tbl(['Setting', 'Default', 'File'], o.reads.map(([a, b, f]) => [a, b, s(f)]))));
  return Object.fromEntries(Object.entries(out).filter(([, v]) => v));
}

// One table row is one line that a lookup can find.
export function rows(app, file, src) {
  const out = []; let section = '', sub = '', head = null, prev = '', code = false;
  for (const l of src.split('\n')) {
    if (/^```/.test(l)) code = !code; if (code) continue; let m;
    if ((m = l.match(/^## (.+)/))) { section = m[1]; sub = ''; } else if ((m = l.match(/^### (.+)/))) sub = m[1];
    if (/^\| /.test(l)) { const c = l.slice(2, -2).split(/(?<!\\) \| /).map((x) => x.replace(/\\([|\\])/g, '$1').trim()); if (!/^\|/.test(prev)) head = c; else out.push({ app, file, section, sub, cells: Object.fromEntries(head.map((h, i) => [h, c[i] || ''])), line: l }); }
    prev = l;
  }
  return out;
}
// Made by the program. rules.md is different: people and their AI tool write it, and rules.mjs checks it.
export const MADE = ['application.md', 'api.md', 'events.md', 'data.md', 'config.md'], RULES = 'rules.md', PAGE_FILES = [...MADE, RULES];
