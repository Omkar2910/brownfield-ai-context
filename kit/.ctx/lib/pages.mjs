// Turns what scan.mjs found into short Markdown pages with diagrams, and reads such pages back for the lookups.
import * as D from './diagrams.mjs';
import { cells, HEAD, TITLE, ABOUT, WHERE } from './gaps.mjs';
import { contextPicture, partsPicture, runPicture } from './structure.mjs';

const OWN_TOO = 'Some of these can be tables of this application itself: files that seem to describe its tables could not be read, see "Not complete" in `data.md`.';
const uniq = (a) => [...new Set(a)];
const cell = (c) => String(c ?? '').replace(/\r?\n/g, ' ').replace(/\\/g, '\\\\').replace(/\|/g, '\\|').trim();
// Columns that are empty in every row are left out.
export function tbl(head, rows) {
  if (!rows.length) return ''; const keep = head.map((_, i) => i === 0 || rows.some((r) => cell(r[i])));
  const l = (r) => `| ${r.filter((_, i) => keep[i]).map(cell).join(' | ')} |`; return [l(head), `|${head.filter((_, i) => keep[i]).map(() => '---').join('|')}|`, ...rows.map(l)].join('\n');
}
export const section = (title, ...parts) => { const b = parts.filter(Boolean).join('\n\n'); return b ? `## ${title}\n\n${b}` : ''; };
export const page = (title, about, ...sections) => { const b = sections.filter(Boolean); return b.length ? `<!-- Made by "ctx catalog" from the code and renewed each time. Only the text between "written" and "/written" is by people and their AI tool, and stays. How this page is built: .ctx/pages -->\n# ${title}\n\n${about}\n\n${b.join('\n\n')}\n` : ''; };
export const fence = (d) => (d ? `\`\`\`mermaid\n${d}\n\`\`\`` : '');
const PERSONAL = /(^|_)(surname|maiden|email|e_mail|mobile|birth|birthday|dob|street|postal|postcode|zip|ssn|passport|tax_?id|national_id|iban|nationality|gender|(?:(?:ship|bill)(?:to|ing|ping)?|home|post|mail(?:ing)?)?_?addr(?:ess)?(?:_?line)?_?\d?|(?:ship|bill)(?:to)?_?(?:zip|city))(_|$)|(family|fore|given|first|last|middle|full)_?name|phone|credit_?card|card_?(?:number|no)(_|$)/;

export function pages(o) {
  const n = o.name, s = o.short, out = {}, ab = o.about, cols = (t) => Object.entries(t.cols);
  const gap = (p) => { const l = (o.gaps || []).filter((g) => WHERE[g.area] === p); return section(TITLE, l.length ? ABOUT : '', tbl(HEAD, l.map(cells))); }, type = o.endpoints.length || (o.gaps || []).some((g) => g.area === 'Endpoints') ? 'service' : o.classes.some((c) => c.kind === 'screen') ? 'web app' : 'library';
  const files = (l) => uniq(l.map(s)).join(', ');
  const kinds = {}; for (const c of o.classes) (kinds[c.kind] ||= []).push(c.name);

  out['application.md'] = page(`${n}: application`, 'What it is, how it is built and what it depends on.',
    gap('application.md'),
    section('Inventory', tbl(['Field', 'Value', 'From'], [
      ['Application', n, '.ctx/config.json'], ['Application ID', ab.id || 'not filled in', ab.id ? '.ctx/config.json' : ''], ['Type', type, ''], ['Purpose', ab.purpose || o.purpose || 'not filled in', ab.purpose ? '.ctx/config.json' : o.purposeFrom], ['Owner', ab.owner || o.owner || 'not filled in', ab.owner ? '.ctx/config.json' : o.ownerFrom],
      ['Business criticality', ab.criticality || 'not filled in', ab.criticality ? '.ctx/config.json' : ''], ['Lifecycle', ab.lifecycle || o.lifecycle || 'not filled in', ab.lifecycle ? '.ctx/config.json' : ''],
      ['Technology', o.stack.filter(([a]) => !/^(Gradle|Container base image)$/.test(a)).slice(0, 5).map(([a, b]) => `${a} ${b}`).join(', '), ''], ['Used by', ab.users || 'not filled in', ab.users ? '.ctx/config.json' : ''],
    ])),
    section('Technology', tbl(['What', 'Version', 'File'], o.stack.map(([a, b, f]) => [a, b, s(f)]))),
    section('Modules', tbl(['Module', 'Published as', 'Code files', 'Version'], o.modules.map((m) => [...m.slice(0, 3), m[4]]))),
    section('Uses from our other repositories', tbl(['Class', 'Operations used', 'Files', 'Used in', 'Package'], o.uses.map((u) => [u.cls, u.ops.join(', '), files(u.files), u.usedIn.join(', '), u.full.slice(0, u.full.lastIndexOf('.'))]))),
    section('Systems outside', tbl(['System', 'Files'], uniq(o.systems.map((x) => x[0])).map((k) => [k, files(o.systems.filter((x) => x[0] === k).map((x) => x[1]))]).concat(uniq(o.hosts.map((h) => h[0])).map((h) => [h, uniq(o.hosts.filter((x) => x[0] === h).map((x) => `setting ${x[1]}`)).join(', ')])))),
    section('Libraries', tbl(['Library', 'Version', 'File'], o.libs.map(([a, b, f]) => [a, b, s(f)]))),
    section('What the scripts could not read', o.unread.length ? 'What is listed here is on no page. Search the code for it.' : '', tbl(['What', 'Count'], o.unread)));

  const S = o.structure, base = (l, k = 4) => some(l.map((f) => f.split('/').pop().replace(/\.\w+$/, '')), k), ways = S.runs.filter((x) => x.hs.length || x.svc.length || x.own.length);
  out['architecture.md'] = page(`${n}: architecture`, 'What the application is for, what is around it, how it is built inside, how a request goes through it, and where new code goes. Who calls this application is in `product.md`. Decisions with their reason are in `decisions.md`.',
    section('What is around it', fence(contextPicture(o, S)), tbl(['What', 'How', 'Where'], S.around)),
    section('Parts that run', fence(partsPicture(o, S)), tbl(['Part', 'What it is', 'Technology', 'Where'], S.parts)),
    section('Blocks inside', o.groups.length > 1 ? 'Boxes are packages or folders. Arrows mean "uses", the number is how many files do.' : '', fence(D.components(o))),
    section('Patterns found', tbl(['Pattern', 'Seen in the code'], o.patterns)),
    section('Building blocks', tbl(['Package or folder', 'Kind of code', 'Files', 'Main classes'], o.groups.map((g) => [g.name, purpose(g), g.files.length, ['controller', 'listener', 'command handler', 'service', 'job', 'repository', 'state', 'screen'].flatMap((k) => g.kinds[k] || []).slice(0, 10).join(', ')]))),
    section('How a request runs', ways.length ? 'The picture shows the class with the most endpoints. The table has all of them, read from the links between the classes: a link shows that a way is possible, not that every endpoint takes it.' : '', fence(runPicture(o, S)), tbl(['Class', 'Endpoints', 'Changes go through', 'Reads go through', 'Tables that are changed', 'Tables that are read'], ways.map((x) => [x.name, x.ends.length, x.hs.length ? `${x.cmds.length ? `${x.cmds.length} commands to ` : ''}${base(x.hs)}` : '', base([...x.svc, ...x.more]) || (x.own.length ? 'the class itself' : ''), some(x.hT, 8), some([...new Set([...x.sT, ...x.oT])], 8)]))),
    section('Boundaries', o.boundaries.links.length ? 'Which layer uses which, counted from the code. A rule about it belongs in `decisions.md`.' : '', tbl(['Layer', 'Uses', 'Places'], o.boundaries.links)),
    section('Places that cross a boundary', o.boundaries.skip.length ? 'A class that uses another layer directly, past the one between them.' : '', tbl(['Class', 'Layer', 'Uses directly', 'Layer of that', 'File'], o.boundaries.skip.slice(0, 40).map((x) => [...x.slice(0, 4), s(x[4])]))),
    section('Blocks that need each other', S.cycles.length ? 'Neither can be changed, tested or moved without the other. The places are the shorter direction, so the cheaper one to cut.' : '', tbl(['Block', 'Uses', 'Files', 'Files the other way', 'For example'], S.cycles)));

  out['api.md'] = page(`${n}: APIs`, 'Endpoints it offers and calls it makes.',
    gap('api.md'),
    section('Overview', o.endpoints.length + o.calls.length ? 'From left to right: what callers ask for, the class that answers, what it uses, other applications.' : '', fence(D.apis(o))),
    section('Endpoints', tbl(['Endpoint', 'Takes', 'Returns', 'Access', 'File'], o.endpoints.map((e) => [`${e.verb} ${e.path}`, e.takes, e.returns, e.access, s(e.file)]))),
    section('Types in the endpoints', tbl(['Type', 'Fields', 'File'], o.types.map(([a, b, f]) => [a, b, s(f)]))),
    section('GraphQL', o.graphql.fields.length ? `The second way in, beside the endpoints. A new field of the data often has to be added in both.${o.graphql.answered ? '' : ' No method that answers was found, so the schema may be a copy of the one of another application.'}` : '', tbl(['Field', 'Takes', 'Returns', 'Access', 'Method', 'File', 'Schema'], o.graphql.fields.map((g) => [g.field, g.takes, g.returns, g.access, g.by, g.file ? s(g.file) : '', g.schema ? s(g.schema) : '']))),
    section('Types in GraphQL', tbl(['Type', 'Fields', 'File'], o.graphql.types.map(([a, b, f]) => [a, b, s(f)]))),
    section('Client classes for other applications', tbl(['Operation', 'Endpoint', 'File'], o.clients.map((c) => [`${c.cls}.${c.method}`, `${c.verb} ${c.path}`, s(c.file)]))),
    section('Calls it makes', tbl(['Call', 'Base address', 'File', 'Used in'], o.calls.map((c) => [`${c.verb} ${c.path}`, c.target, s(c.file), c.usedIn.join(', ')]))),
    section('In a contract, not found in the code', tbl(['Endpoint', 'File'], o.onlyContract.map((e) => [`${e.verb} ${e.path}`, s(e.file)]))),
    section('Specification files', tbl(['File'], o.specs.map((f) => [f]))));

  out['events.md'] = page(`${n}: events`, 'Messages it sends and listens to.',
    gap('events.md'),
    section('Overview', fence(D.events(o))),
    section('Topics', tbl(['Topic', 'Name in code'], o.topics)),
    section('Sends', tbl(['Event', 'Topic', 'Message', 'Name in code', 'File'], o.sends.map(([t, e, k, f, m]) => [e || t, t, m, k, s(f)]))),
    section('Listens to', tbl(['Event', 'Topic', 'Message', 'Name in code', 'File'], o.listens.map(([t, e, k, f, m]) => [e, t, m, k, s(f)]))),
    section('Types in the messages', tbl(['Type', 'Fields', 'File'], o.messages.map(([a, b, f]) => [a, b, s(f)]))));

  const key = (t, c) => uniq([t.pk.includes(c) && 'primary key', ...t.fk.filter((k) => k.cols.includes(c)).map((k) => `to ${k.to}`), ...t.uq.filter((k) => k.cols.includes(c)).map((k) => (k.cols.length > 1 ? `unique with ${k.cols.filter((x) => x !== c).join(', ')}` : 'unique'))].filter(Boolean)).join('; ');
  const names = Object.keys(o.tables).sort();
  out['data.md'] = page(`${n}: data`, `Tables, what the columns mean, reference values and reports.${names.length ? ' Each table has a file of its own in `data/`, with its columns, the code that changes it and the rules about it. Who else reads it: `node .ctx/ctx.mjs impact <table>`. "maybe" means that the column name looks like personal data. A meaning and a class come from `glossary.md`.' : ''}`,
    gap('data.md'),
    section('Data model', D.dataModel(o.tables).map(fence).join('\n\n')),
    section('Tables', names.map((x) => { const t = o.tables[x]; return `### ${x}\n\n${t.entity ? `${t.entityFile ? `Class ${t.entity}, ${s(t.entityFile)}` : `Entity ${t.entity}`}. ` : ''}${t.store === 'type' ? 'A type inside other tables. ' : t.store ? `${t.store}. ` : ''}${(o.meanings || {})[x] ? `${o.meanings[x]} ` : ''}${t.fromCode ? 'No migration creates it: read from the class.' : `${o.exported.includes(t.file) ? 'From the export' : t.declared ? 'Declared' : 'Created'} in ${s(t.file)}.`}\n\n${tbl(['Column', 'Type', 'Required', 'Key', 'Field in code', 'Meaning', 'Personal data or class'], cols(t).map(([c, v]) => [c, v.type, v.required ? 'yes' : '', key(t, c), v.field, (o.meanings || {})[`${x}.${c}`] || v.note, (o.dataClass || {})[`${x}.${c}`] || (PERSONAL.test(c) ? 'maybe' : '')]))}${tableNotes(o, S.use.by[x], x)}`; }).join('\n\n')),
    section('Logic in the database', tbl(['Name', 'Kind', 'On', 'Reads', 'Writes', 'Calls', 'Called in', 'File'], o.routines.map((r) => [r.name, r.kind, r.on, r.reads.join(', '), r.writes.join(', '), r.calls.join(', '), files(r.calledIn), s(r.file)]))),
    section('Tables of other applications that are read here', o.foreignTables.length && o.gaps.some((g) => g.area === 'Tables') ? OWN_TOO : '', tbl(['Table', 'Files'], o.foreignTables.map(([t, f]) => [t, files(f)]))),
    section('Reference values in the database', tbl(['Table', 'Columns', 'Values', 'File'], seeds(o.seeds).map(([a, b, c, f]) => [a, b, /passw|secret|token/i.test(b) ? '(hidden)' : c, f && s(f)]))),
    section('Reference values in code', tbl(['Name', 'Values', 'File'], o.enums.map(([a, b, f]) => [a, b, s(f)]))),
    section('Reports', tbl(['Report', 'What', 'Fields', 'Tables', 'File'], o.reports.map((r) => [...r.slice(0, 4), s(r[4])]))));

  out['config.md'] = page(`${n}: settings`, 'Passwords and keys are hidden.',
    section('Feature flags', tbl(['Setting', 'Value', 'File'], o.flags.map(([a, b, f]) => [a, b, s(f)]))),
    section('Values in the repository', tbl(['Setting', 'Value', 'File'], o.config.map(([a, b, f]) => [a, b, s(f)]))),
    section('Settings the code reads', tbl(['Setting', 'Default', 'File'], o.reads.map(([a, b, f]) => [a, b, s(f)]))));

  // The words that almost every screen shares are said once.
  const w = o.screens, every = w.length > 5 ? uniq(w.flatMap((x) => x.who.split(', '))).filter((g) => g && w.filter((x) => x.who.split(', ').includes(g)).length > w.length * 0.8) : [];
  out['screens.md'] = page(`${n}: screens`, 'Every screen with its address, the class that draws it, the endpoints it calls and the fields on it.',
    gap('screens.md'),
    section('Screens', every.length ? `Almost all of them also need: ${every.join(', ')}.` : '', tbl(['Address', 'Title', 'Class', 'Needs', 'Calls', 'Fields', 'File'], w.map((x) => [x.path, x.title, x.comp, x.who.split(', ').filter((g) => !every.includes(g)).join(', '), some(x.calls, 12), some(x.fields, 20), x.file && s(x.file)]))));

  const l = o.looks;
  if (l) {
    out['components.md'] = page(`${n}: components`, 'Parts that screens are built from, and screens that are good to copy. Take one of these before you build a new one.',
      section('Screens to copy', l.copy.length ? 'For each kind of screen the ones that use most of the shared parts.' : '', tbl(['Kind', 'Screen', 'Shared parts in it', 'File'], l.copy.map(([a, b, c, f]) => [a, b, c, s(f)]))),
      section('Our own parts', l.more > 0 ? `Used in at least two other folders. ${l.more} more are used less often.` : 'Used in at least two other folders.'.repeat(l.own.length ? 1 : 0), tbl(['Name', 'Used in places', 'Takes', 'Tells', 'For example in', 'File'], l.own.map((x) => [...x.slice(0, 5), s(x[5])]))),
      section('Parts from libraries', tbl(['Name', 'Library', 'Files'], l.foreign)));
    out['styling.md'] = page(`${n}: styling`, 'The names this application has for colours, sizes and fonts, and what is written as a fixed value. New code uses the names.',
      section('Built with', tbl(['What', 'Version', 'File'], l.libs.map(([a, b, f]) => [a, b, s(f)]))),
      section('Names for colours, sizes and fonts', l.moreNames ? `The ${l.names.length} most used. ${l.moreNames} more are in the files.` : '', tbl(['Name', 'Value', 'Used', 'File'], l.names.map(([a, b, c, f]) => [a, b, c, s(f)]))),
      section('Fixed colours that have a name', l.twice.length ? 'The same colour as a name above. Use the name.' : '', tbl(['Colour', 'Times', 'Name', 'Most of them in'], l.twice.map(([a, b, c, f]) => [a, b, c, s(f)]))),
      section('Fixed colours without a name', l.loose.length ? `The most used of ${l.fixed} places with a fixed colour. Do not add new ones: ask which name to use.` : '', tbl(['Colour', 'Times', 'Most of them in'], l.loose.map(([a, b, f]) => [a, b, s(f)]))),
      section('Screen widths, spacing and fonts', tbl(['Kind', 'Value', 'Times'], [...l.widths.map(([a, b]) => ['Changes at', a, b]), ...l.spacing.map(([a, b]) => ['Spacing', a, b]), ...l.fonts.map(([a, b]) => ['Font', a, b])])));
  }

  const q = o.security, personal = names.map((x) => [x, Object.keys(o.tables[x].cols).filter((c) => PERSONAL.test(c)).join(', '), s(o.tables[x].file || o.tables[x].entityFile || '')]).filter((x) => x[1]);
  out['security.md'] = page(`${n}: security`, 'What the code shows about access, personal data and secrets. The places to look at are found by pattern: a person has to judge them.',
    gap('security.md'),
    section('How people and applications sign in', tbl(['What', 'Library'], q.signIn)),
    section('Access rules of the endpoints', tbl(['Rule', 'Endpoints', 'Which'], q.by.map(([a, l]) => [a, l.length, some(l, 6)]))),
    section('Endpoints without an access rule next to them', q.open.length ? `${q.open.length} of ${o.endpoints.length}. The rule can be in the settings of the framework, in a gateway, or missing.` : '', tbl(['Endpoint', 'File'], q.open.slice(0, 40).map((e) => [`${e.verb} ${e.path}`, s(e.file)]))),
    section('Classes that check access', tbl(['Class', 'How', 'Rules in it', 'File'], q.setup.map(([a, b, c, f]) => [a, b, c, s(f)]))),
    section('Columns that look like personal data', tbl(['Table', 'Columns', 'File'], personal)),
    section('Secret settings', q.secretSettings.length ? 'Their values are not shown here. They should come from outside the repository.' : '', tbl(['Setting', 'File'], q.secretSettings.map(([a, f]) => [a, s(f)]))),
    section('Possible secrets written into a file', tbl(['Name', 'Place'], q.keys)),
    section('Places to look at', tbl(['What', 'Place'], q.weak.concat(q.more ? [[`and ${q.more} more`, '']] : []))));

  const r = o.ops;
  out['operations.md'] = page(`${n}: operations`, 'How it is built, started, set up and watched, as far as the repository shows it.',
    section('Start and build', tbl(['What', 'How', 'File'], r.start.map(([a, b, f]) => [a, b, s(f)]))),
    section('Containers', tbl(['File', 'Base image', 'Ports', 'Starts with'], r.containers)),
    section('Where it runs', tbl(['Kind', 'Names', 'Details', 'File'], r.deploy.slice(0, 60))),
    section('Pipelines', tbl(['File', 'Runs for', 'Steps'], r.pipelines)),
    section('Settings that differ between environments', tbl(['Setting', ...r.envNames], r.envs.slice(0, 80))),
    section('Jobs that run by themselves', tbl(['Class', 'When', 'File'], r.jobs.map(([a, b, f]) => [a, b, s(f)]))),
    section('Health and measurements', tbl(['What', 'Kind', 'File'], r.health.map(([a, b, f]) => [a, b, s(f)]))),
    section('Logs', tbl(['What', 'Details', 'File'], r.logs.map(([a, b, f]) => [a, b, f]))),
    section('Instructions for people who run it', tbl(['File', 'Title'], r.runbooks)));

  const t = o.tests;
  out['testing.md'] = page(`${n}: tests`, 'Which tests exist, how to run them, and where they are missing. "Named" means that a test has the name of the class.',
    section('Tests', tbl(['Kind', 'Files', 'Test cases', 'Libraries', 'Example'], t.kinds)),
    section('Commands', tbl(['Name', 'Command', 'Runs'], t.commands.map(([a, b, c]) => [a, `\`${b}\``, c]))),
    section('Tests for each block', tbl(['Block', 'Classes that do something', 'Named by a test', 'Only used by a test', 'Neither'], t.blocks.map((x) => [...x, x[1] - x[2] - x[3]]))),
    section('Largest classes that no test names or uses', 'They can still be covered through the endpoints or the screen.'.repeat(t.big.length ? 1 : 0), tbl(['Class', 'Kind', 'Lines', 'File'], t.big.map(([a, b, c, , f]) => [a, b, c, s(f)]))),
    section('Tests that are switched off', tbl(['Place', 'Line'], t.off)),
    section('Test data and helpers', tbl(['Where'], t.data.map((f) => [f]))),
    section('Measuring coverage', tbl(['File'], t.cover.map((f) => [f]))));

  const h = o.problems, talk = {}; for (const [k, , f] of o.debt) { const y = (talk[f] ||= { n: 0, k: new Set() }); y.n++; y.k.add(k); }
  out['health.md'] = page(`${n}: problems in the code`, 'What makes changes here slower or riskier. Counted from the code, the most serious first. What to repair is decided by people, in `traps.md` under "To be repaired". Blocks that need each other and places that skip a layer are in `architecture.md`.',
    section('Versions and the last day of free support', tbl(['What', 'Version', 'Support ends', 'File'], h.support.map(([a, b, c, f]) => [a, b, c, s(f)]))),
    section('Tables of other applications that are read here', o.foreignTables.length ? `A change there breaks this application without a warning.${o.gaps.some((g) => g.area === 'Tables') ? ` ${OWN_TOO}` : ''}` : '', tbl(['Table', 'Files'], o.foreignTables.map(([a, f]) => [a, files(f)]))),
    section('Large files', tbl(['File', 'Lines', 'Used by files'], h.big.map(([f, a, b]) => [s(f), a, b]))),
    section('Two ways for the same thing', h.ways.length ? 'New code should follow one of them. Which one is a decision for `decisions.md`.' : '', tbl(['What', 'Ways', 'Example of the rarer one'], h.ways)),
    section('Same code in two places', tbl(['Place', 'Place', 'Lines'], h.copies)),
    section('Errors that are caught and dropped', h.silentAll > h.silent.length ? `${h.silentAll} in total.` : '', tbl(['Place'], h.silent)),
    section('Notes in the code', tbl(['Kind', 'Note', 'File'], o.debt.slice(0, 120).map(([a, b, f]) => [a, b, s(f)]).concat(o.debt.length > 120 ? [[`and ${o.debt.length - 120} more`, '', '']] : []))));
  return Object.fromEntries(Object.entries(out).filter(([, v]) => v));
}
// Below the columns of a table: what a change of it touches.
function tableNotes(o, u, name) {
  const t = o.tables[name], S = (h, about, x) => (x ? `\n\n#### ${h}\n\n${about ? `${about}\n\n` : ''}${x}` : ''), last = (t.changed || []).filter((f) => f !== t.file);
  return `${u.to.length ? `\n\nTables that point to it: ${some(u.to, 20)}.` : ''}${last.length ? `\n\nChanged later in ${some(last.map(o.short), 6)}.` : ''}${
    S('Code that uses the table', u.rows.some((r) => r[3]) ? '"Leaves out" are columns that this method does not fill. A new column belongs in most of these methods.' : '', tbl(['Where', 'Does', 'Columns', 'Leaves out'], u.rows))}${S('Rules about the table', '', tbl(['Id', 'Rule'], u.rules))}`;
}
// Rows that migrations put into a table. A long list is data, not knowledge: a few examples and the number are enough.
function seeds(l) {
  const by = new Map(); for (const x of l) { const k = `${x[0]}\0${x[3]}`; (by.get(k) || by.set(k, []).get(k)).push(x); }
  return [...by.values()].flatMap((g) => (g.length <= 12 ? g : [...g.slice(0, 3), [g[0][0], '', `and ${g.length - 3} more rows in this file`, g[0][3]]]));
}
const some = (l, n) => (l.length > n ? `${l.slice(0, n).join(', ')} and ${l.length - n} more` : l.join(', '));
// From the kinds of classes in it. What a block is for in the business is written below the table by the AI tool.
const FOR = [['controller', 'answers requests'], ['screen', 'screens'], ['listener', 'reacts to messages'], ['command handler', 'carries out changes'], ['service', 'business logic and reading'], ['job', 'runs on a schedule'], ['repository', 'reads and writes stored data'], ['entity', 'stored data'], ['state', 'state of the screens'], ['mapper', 'translates between types'], ['command', 'requests for a change'], ['guard', 'checks access'], ['event', 'messages'], ['settings', 'set-up']];
const purpose = (g) => FOR.filter(([k]) => g.kinds[k]).sort((a, b) => g.kinds[b[0]].length - g.kinds[a[0]].length).slice(0, 2).map((x) => x[1]).join(', ');

// One table row is one line that a lookup can find.
export function rows(app, file, src) {
  const out = []; let top = '', section = '', sub = '', head = null, prev = '', code = false, was = null;
  for (const l of src.split('\n')) {
    // What is written in a part, such as "What to know" of a table, must not move the lists after it to another section.
    const part = !was && l.match(/^<!-- written: (.+) -->/); if (part) was = { top, sub, section: section === part[1] ? top : section }; else if (was && /^<!-- \/written -->/.test(l)) { ({ top, sub, section } = was); was = null; code = false; }
    if (/^```/.test(l)) code = !code; if (code) continue; let m;
    if ((m = l.match(/^## (.+)/))) { top = section = m[1]; sub = ''; } else if ((m = l.match(/^### (.+)/))) { sub = m[1]; section = top; } else if ((m = l.match(/^#### (.+)/))) section = m[1];
    if (/^\|(?!-)/.test(l)) { const c = l.trim().replace(/^\||(?<!\\)\|$/g, '').split(/(?<!(?<!\\)\\)\|/).map((x) => x.replace(/\\([|\\])/g, '$1').trim()); if (!/^\|/.test(prev)) head = c; else if (!c.every((x) => /^:?-*:?$/.test(x) && x)) out.push({ app, file, section, sub, cells: Object.fromEntries(head.map((h, i) => [h, c[i] || ''])), line: l }); }
    prev = l;
  }
  return out;
}
// Made by the program. The others are written by people and their AI tool, and checked by rules.mjs and written.mjs.
export const MADE = ['application.md', 'architecture.md', 'api.md', 'screens.md', 'components.md', 'styling.md', 'events.md', 'data.md', 'config.md', 'security.md', 'operations.md', 'testing.md', 'health.md'], RULES = 'rules.md', WRITTEN = [RULES, 'traps.md', 'glossary.md', 'patterns.md', 'decisions.md', 'flows.md'], PAGE_FILES = [...MADE, ...WRITTEN];
