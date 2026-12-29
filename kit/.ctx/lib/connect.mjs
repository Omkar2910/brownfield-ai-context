// connections.md: the few facts about an application that others need when they do not have its code open. One short file, not a copy of all pages.
import { rows, page, tbl, section, PAGE_FILES } from './pages.mjs';

export const CONNECT = 'connections.md';
// What is offered to others and what is used from them. The rest stays in the repository of the application.
const KEEP = ['Not complete', 'Endpoints', 'Types in the endpoints', 'Client classes for other applications', 'Uses from our other repositories', 'Calls it makes', 'Topics', 'Sends', 'Listens to', 'Types in the messages', 'Tables of other applications that are read here', 'Modules', 'Libraries'];
const drop = { Libraries: ['File'], Endpoints: ['Access'] };

export function connections(name, pages) {
  const all = PAGE_FILES.flatMap((f) => (pages[f] ? rows(name, f, pages[f]) : [])), of = (s) => all.filter((r) => r.section === s), T = (s, l) => { if (!l.length) return ''; const h = Object.keys(l[0].cells).filter((k) => !(drop[s] || []).includes(k)); return section(s, tbl(h, l.map((r) => h.map((k) => r.cells[k])))); };
  const foreign = new Set(of('Tables of other applications that are read here').map((r) => r.cells.Table)), types = of('Types in the endpoints').map((r) => r.cells.Fields).join(' ');
  const count = (s, k) => new Set(of(s).map((r) => (k ? r.cells[k] : r.sub))).size, rules = all.filter((r) => r.file === 'rules.md' && r.cells.Rule).length;
  return page(`${name}: connections`, 'What other applications need to know about this one: what it offers, what it uses from others, and the tables it owns. Everything else is in its own repository, in `docs/catalog/`.',
    section('Inventory', tbl(['Field', 'Value'], [...of('Inventory').map((r) => [r.cells.Field, r.cells.Value]), ['Screens', count('Screens', 'Address')], ['Business rules', rules]])),
    ...KEEP.map((s) => T(s, of(s))),
    section('Tables it owns', tbl(['Table'], [...new Set(of('Tables').map((r) => r.sub))].map((t) => [t]))),
    T('Reports', of('Reports').filter((r) => (r.cells.Tables || '').split(', ').some((t) => foreign.has(t)))),
    T('Reference values in code', of('Reference values in code').filter((r) => new RegExp(`\\b${r.cells.Name}\\b`).test(types))));
}
