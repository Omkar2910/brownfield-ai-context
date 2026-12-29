// What the scripts did not read, by kind of file and folder. A page can only be trusted when it says what is missing from it.
import path from 'node:path';
import { git, globRe, SKIP, BINARY, generatedDocs, isGenerated } from './repo.mjs';
import { INDEXED, MAX } from './index.mjs';
import { queries } from './declared.mjs';

const NAME = { '.proto': 'Protocol Buffers', '.wsdl': 'WSDL', '.xsd': 'XML schema', '.avsc': 'Avro messages', '.go': 'Go', '.rb': 'Ruby', '.php': 'PHP', '.cbl': 'COBOL', '.cob': 'COBOL', '.cpy': 'COBOL copybook', '.rs': 'Rust', '.vb': 'Visual Basic', '.asp': 'ASP', '.aspx': 'ASP.NET page', '.jsp': 'JSP', '.jspf': 'JSP', '.tag': 'JSP tag', '.xhtml': 'JSF page', '.swift': 'Swift', '.dart': 'Dart', '.groovy': 'Groovy', '.ftl': 'FreeMarker template', '.vm': 'Velocity template', '.mustache': 'Mustache template', '.hbs': 'Handlebars template', '.cshtml': 'Razor page', '.razor': 'Blazor component, with its screens and calls', '.c': 'C', '.cpp': 'C++', '.h': 'C or C++ header', '.pl': 'Perl', '.sh': 'Shell script', '.bat': 'Windows script', '.cmd': 'Windows script', '.ps1': 'PowerShell', '.rpt': 'Crystal report', '.jrxml': 'JasperReports report', '.rdl': 'SQL Server report', '.drl': 'Drools rules', '.bpmn': 'BPMN process', '.dtsx': 'SSIS package', '.ksh': 'Shell script', '.jcl': 'JCL', '.feature': 'Cucumber test', '.less': 'LESS style', '.sass': 'Sass style', '.xslt': 'XSL transformation', '.xsl': 'XSL transformation' };
// Read for some keys, or text for people: not a gap.
const PARTLY = /\.(md|adoc|txt|rst|json|ya?ml|properties|gradle|toml|csproj|sln|slnx|env|cfg|ini|conf|lock|pls|plsql|pkb|pks|prc|fnc|trg|graphqls?|gqls?|raml|puml|csv|imports|editorconfig|gitignore|gitattributes|cnf|config|d\.ts)$|(^|\/)(\.[\w.-]+|[A-Z][\w-]*)$|(^|\/)(gradlew|mvnw|LICENSE|NOTICE)[^/]*$/;
const top = (l, n = 3) => { const m = new Map(); for (const f of l) { const d = f.split('/').slice(0, -1).slice(0, 3).join('/') || '(top folder)'; m.set(d, (m.get(d) || 0) + 1); } const s = [...m].sort((a, b) => b[1] - a[1]); return `${s.slice(0, n).map(([d, c]) => `${d} (${c})`).join(', ')}${s.length > n ? ` and ${s.length - n} more folders` : ''}`; };

export function census(root, cfg, text, sizeOf) {
  const all = [...new Set(git(root, ['ls-files', '-co', '--exclude-standard', '-z']).split('\0').filter(Boolean))].filter((f) => !f.startsWith(`${cfg.catalog.folder}/`) && !/^\.(ctx|claude|github|agents)\//.test(f)), ig = (cfg.ignore || []).map(globRe), out = [], by = new Map(), add = (k, f, x) => { const g = by.get(k) || by.set(k, { files: [], names: new Map() }).get(k); g.files.push(f); for (const [n, c] of x || []) g.names.set(n, (g.names.get(n) || 0) + c); };
  const docs = generatedDocs(all);
  for (const f of all) {
    if (isGenerated(f, docs)) { add('Documentation made from the code is not read', f); continue; }
    if (/^\.mvn\//.test(f)) continue;
    if (ig.some((r) => r.test(f))) { add('Left out by "ignore" in .ctx/config.json', f); continue; }
    if (BINARY.test(f)) continue; const skip = f.match(SKIP); if (skip) { if (skip[2]) add(`Folders called "${skip[2]}" are not read, they usually hold results of a build`, f); continue; }
    const ext = path.posix.extname(f).toLowerCase();
    if (ext === '.xml') { const s = text(f), x = declared(s); if (!/^(project|databaseChangeLog|entitymodel|hibernate-mapping)$/.test(x.root) && !queries(s)) add(`XML <${x.root || 'unknown'}>`, f, x.names); continue; }
    if (INDEXED.test(f)) { if (sizeOf(f) > MAX) add(`Files over ${MAX / 1000} KB are not read`, f); continue; }
    if (/(^|\/)META-INF\/services\//.test(f)) continue; if (NAME[ext]) add(`${NAME[ext]} files (${ext})`, f); else if (!PARTLY.test(f)) { add('Other files', f, [[ext || 'no ending', 1]]); }
  }
  const weight = ([k, g]) => (/^XML|^(Groovy|COBOL|JSP|PHP|Go|Ruby|Rust|C|ASP)/.test(k) ? 1e4 : 0) + (k === 'Other files' ? 0 : [...g.names.values()].reduce((a, c) => a + c, 0) * 10 + g.files.length);
  for (const [k, g] of [...by].sort((a, b) => weight(b) - weight(a))) out.push([`${k}${/not read|Left out/.test(k) ? '' : ': not read'}`, `${g.files.length} file${g.files.length > 1 ? 's' : ''}${g.names.size ? `, with ${[...g.names].sort((a, b) => b[1] - a[1]).slice(0, 4).map(([n, c]) => `${c} ${k === 'Other files' ? n : `<${n}>`}`).join(', ')}` : ''}: ${top(g.files)}`]);
  return out;
}
// The first element of an XML file, and which named things it declares.
export function declared(s) {
  const x = s.replace(/<!--[\s\S]*?-->/g, '').replace(/<\?[\s\S]*?\?>|<!DOCTYPE[^>[]*(?:\[[\s\S]*?\])?>/g, ''), root = (x.match(/<([\w.:-]+)/) || [])[1] || '', n = new Map();
  for (const m of x.matchAll(/<([\w.:-]+)\s[^<>]*?\b(?:name|id|uri|entity-name|path)="[^"]+"/g)) if (m[1] !== root) n.set(m[1], (n.get(m[1]) || 0) + 1);
  return { root: root.split(':').pop(), names: n };
}
