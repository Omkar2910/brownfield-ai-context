// Reads one repository into plain facts for the catalogue. No AI, no network, only what the code and its settings show.
import fs from 'node:fs';
import path from 'node:path';
import { contract, isContract } from './contract.mjs';
import { read, listFiles, isTest, isAside, isCode, noComments, COMMENTED } from './repo.mjs';
import { gaps, unread } from './gaps.mjs';
import { buildIndex, cleanPath } from './index.mjs';
import { schema } from './schema.mjs';
import { pathMatch } from './map.mjs';
import { more } from './more.mjs';
import { structure } from './structure.mjs';
import { looks } from './looks.mjs';
import { census } from './census.mjs';
import { graphql } from './graphql.mjs';

const uniq = (a, key = JSON.stringify) => [...new Map(a.map((x) => [key(x), x])).values()];
const SECRET = /passw|pwd|secret|token|api[-_.]?key|credential|private|connection-?string|sid$/i;
const HARMLESS = /days$|expir|length|path$|ttl|timeout|issuer|algorithm/i;
export const mask = (key, value) => ((SECRET.test(key) && !HARMLESS.test(key) && value !== '') || /:\/\/[^/@\s]+:[^/@\s]+@/.test(value) || /-----BEGIN|^(AKIA|gh[pousr]_|xox|sk-)/.test(value) ? '(hidden)' : value);

// What a class is for, from the names most teams use. Order matters.
const KINDS = [
  ['test', /(Test|Spec|IT)$/], ['controller', /(Controller|Resource|Endpoint|Router)$/], ['repository', /(Repository|Dao|DAO|Store)$/], ['entity', /(Entity|Entity_)$/],
  ['command handler', /(CommandHandler|Aggregate|Handler|UseCase)$/], ['listener', /(Listener|Consumer|Subscriber)$/], ['service', /(Service|ServiceImpl|Facade|Manager)$/],
  ['screen', /(Component|Page|View|Screen)$/], ['mapper', /(Mapper|Converter|Assembler)$/], ['command', /Command$/], ['event', /Event$/], ['job', /(Job|Task|Scheduler|Tasklet)$/],
  ['guard', /(Guard|Filter|Interceptor|Middleware)$/], ['settings', /(Config|Configuration|Properties|Module)$/], ['state', /(Reducer|Effects|Actions|Selectors)$/],
];
// A TypeScript class called CustomerPage can be a list of customers: only a component is a screen.
const noScreen = (f, src) => /\.ts$/.test(f) && !/@Component\b|LitElement|HTMLElement/.test(src);
const kindOf = (n, f) => (KINDS.find(([k, re]) => re.test(n) && (k !== 'screen' || /\.(tsx?|jsx?|vue|svelte)$/.test(f))) || ['other'])[0];

const SYSTEMS = [
  ['Twilio (SMS)', /com\.twilio|['"]twilio['"]/], ['Email server', /javax\.mail|jakarta\.mail|springframework\.mail|['"]nodemailer['"]|System\.Net\.Mail|\bsmtplib\b/], ['SendGrid', /sendgrid/i], ['Stripe', /com\.stripe|['"]stripe['"]/],
  ['Amazon S3', /amazonaws\.services\.s3|awssdk\.services\.s3|client-s3/], ['Amazon SQS or SNS', /services\.(sqs|sns)|client-(sqs|sns)/], ['Azure Storage', /com\.azure\.storage|Azure\.Storage|@azure\/storage/], ['Azure Service Bus', /azure\.messaging\.servicebus|Azure\.Messaging|@azure\/service-bus/],
  ['Google Cloud', /com\.google\.cloud|@google-cloud\//], ['LDAP directory', /springframework\.ldap|javax\.naming\.ldap|ldapjs/], ['Elasticsearch', /org\.elasticsearch|co\.elastic|@elastic\/elasticsearch/], ['Redis', /redis\.clients|data\.redis|lettuce|['"]ioredis['"]|['"]redis['"]/],
  ['MongoDB', /com\.mongodb|data\.mongodb|['"]mongo(ose|db)['"]/], ['Cassandra', /com\.datastax|data\.cassandra/], ['SFTP', /com\.jcraft\.jsch|ssh2-sftp/],
];

const IN_SETTINGS = [['Cassandra', /^(spring\.(data\.)?)?cassandra\./], ['Redis', /^(spring\.(data\.)?)?redis\./], ['MongoDB', /^(spring\.data\.)?mongodb?\./], ['Kafka', /^(spring\.)?kafka\./], ['RabbitMQ', /^(spring\.)?rabbitmq\./], ['ActiveMQ', /^(spring\.)?activemq\./], ['Elasticsearch', /^(spring\.)?elasticsearch\./]];

export function scan(root, cfg, extra = {}) {
  const ix = buildIndex(root, cfg), folder = `${cfg.catalog.folder}/`;
  const all = listFiles(root, cfg).filter((f) => !f.startsWith(folder) && !f.startsWith('.ctx/')), main = all.filter((f) => !isTest(f) && !isAside(f));
  // An annotation of the team's own that clearly gives access, such as @Permittable or @RequiresPermission, is read like the known ones.
  const own = new Map(); for (const f of main) if (/\.(java|kt|cs|ts)$/.test(f)) for (const m of noComments(read(root, f)).matchAll(/^\s*[@[](\w*(?:Permitt|Permission|RequiresRole|HasRole|HasAuthority)\w*)\b/gm)) if (!/^(Json|Uses)/.test(m[1])) own.set(m[1], (own.get(m[1]) || 0) + 1);
  const cat = { ...cfg.catalog, access: uniq([...cfg.catalog.access, ...[...own].filter(([, n]) => n > 1).map(([a]) => a)]) };
  const base = new Map(); for (const f of main) { const b = path.posix.basename(f); base.set(b, (base.get(b) || 0) + 1); }
  const short = (f) => (base.get(path.posix.basename(f)) === 1 ? path.posix.basename(f) : f); // a full path only where two files share a name
  const src = new Map(), text = (f) => { if (!src.has(f)) src.set(f, read(root, f)); return src.get(f); };
  // What is commented out does nothing, so everything but the notes in the code is read without it.
  const bareText = new Map(), clean = (f) => { if (!COMMENTED.test(f)) return text(f); if (!bareText.has(f)) bareText.set(f, noComments(text(f))); return bareText.get(f); };
  const code = main.filter((f) => ix.files[f] && isCode(f) && !/\.(html|sql)$/.test(f));
  const o = { root, ix, all, main, code, short, name: cfg.application.name || path.basename(root), about: cfg.application, unread: [] };

  const consts = constants(code.filter((f) => /\.(java|kt|scala)$/.test(f)), clean, ix);
  Object.assign(o, inventory(root, main, text), { stack: stack(main, text), libs: libraries(main, text) });
  o.modules = modules(main, text);
  // A MyBatis mapper holds the queries. It is no translator between two types.
  const sqlMaps = new Set(main.filter((f) => /\.xml$/.test(f)).flatMap((f) => [...text(f).matchAll(/<mapper\s+namespace="(?:[\w.]*\.)?(\w+)"/g)].map((m) => m[1])));
  o.classes = code.flatMap((f) => (ix.files[f].decl || []).slice(0, 1).map((name) => { const kind = kindOf(name, f); return { name, file: f, kind: kind === 'screen' && noScreen(f, text(f)) ? 'other' : kind === 'mapper' && (sqlMaps.has(name) || /org\.apache\.ibatis\.annotations/.test(text(f))) ? 'repository' : kind }; }));
  Object.assign(o, api(code, ix, clean, cat, main));
  o.graphql = graphql(main, code, clean, (s, line, f) => method(s, line, cat.access, f.endsWith('.cs')).access);
  o.uses = inHouse(code, ix, clean);
  Object.assign(o, events(code, ix, clean, cat, consts, o));
  Object.assign(o, settings(main, text, consts));
  Object.assign(o, schema(main, clean, ix, consts, cat.schema));
  o.enums = code.flatMap((f) => enums(clean(f), f));
  o.reports = reports(main, text, cat, ix, o.routines); for (const r of o.routines) r.calledIn = code.filter((f) => new RegExp(`\\b${r.name}\\b`, 'i').test(text(f)));
  o.systems = uniq(code.flatMap((f) => { const t = text(f).split('\n').filter((l) => l.length < 500 && /import|using|require|from/.test(l)).join('\n'); return SYSTEMS.filter(([, re]) => new RegExp(`(import|using|require|from)[^\\n]*(${re.source})`, re.flags).test(t)).map(([s]) => [s, f]); }));
  // Used through a library of our own, so that only the settings name them.
  for (const [k, , f] of o.config) { const s = IN_SETTINGS.find(([, re]) => re.test(k)); if (s && !o.systems.some(([n]) => n === s[0])) o.systems.push([s[0], f]); }
  o.debt = main.filter((f) => isCode(f) || /\.(gradle|ya?ml|xml)$/.test(f)).flatMap((f) => debt(text(f), f));
  Object.assign(o, groups(o));
  o.patterns = patterns(o);
  o.unread.push(...counts(o, clean, cat));
  o.adr = all.filter((f) => /(^|\/)(adrs?|decisions?|architecture-decisions)\/.*\.(md|adoc)$/i.test(f)).length;
  Object.assign(o, more(o, cfg, text, clean)); o.rules = extra.rules || []; o.structure = structure(o, clean); o.looks = looks(o, text); if (o.onlyContract?.length) o.unread.push(['Endpoints that are in a contract, with no place in the code found (see api.md)', o.onlyContract.length]); for (const f of o.lostRoutes) o.unread.push(['Screen addresses that could not be placed', f]);
  // Files that belong to another repository and were not fetched: whatever stands in them is on no page.
  if (fs.existsSync(path.join(root, '.gitmodules'))) for (const m of read(root, '.gitmodules').matchAll(/^\s*path\s*=\s*(.+?)\s*$/gm)) { let n = 0; try { n = fs.readdirSync(path.join(root, m[1])).length; } catch { /* not there */ } o.unread.push([`Git submodule "${m[1]}": not read`, n ? 'it is a repository of its own. Install the kit there as well if the team changes it' : 'its files are not on this computer: git submodule update --init']); }
  o.gaps = gaps(o, clean); o.unread.unshift(...o.gaps.map(unread));
  o.unread.push(...census(root, cfg, text, (f) => { try { return fs.statSync(path.join(root, f)).size; } catch { return 0; } }));
  return o;
}

function inventory(root, main, text) {
  const readme = main.find((f) => /^readme(\.\w+)?$/i.test(f)), bs = main.find((f) => /^catalog-info\.ya?ml$/.test(f)), y = bs ? text(bs) : '';
  const g = (k) => (y.match(new RegExp(`^\\s+${k}:\\s*(.+)$`, 'm')) || [])[1]?.trim().replace(/^["']|["']$/g, '') || '';
  const owners = main.find((f) => /^(\.github\/|docs\/)?CODEOWNERS$/.test(f)), star = owners && (text(owners).match(/^\*\s+(.+)$/m) || [])[1];
  let purpose = g('description'), from = purpose ? bs : '';
  if (!purpose && main.includes('package.json')) try { purpose = JSON.parse(text('package.json')).description || ''; from = 'package.json'; } catch { /* not valid JSON */ }
  if (!purpose && readme) { const p = text(readme).split('\n').map((l) => l.replace(/\[([^\]]*)\]\([^)]*\)/g, '$1').trim()).find((l) => /^[A-Z][^#|!<`]{25,}/.test(l) && !/licen[cs]e|badge|contribut|copyright|\.\.\.$|:$|^(See|Run|Click|Please|Note)\b/i.test(l)); if (p) { purpose = p.split(/(?<=\.)\s/)[0].slice(0, 220); from = readme; } }
  return { purpose, purposeFrom: from, owner: g('owner') || star || '', ownerFrom: g('owner') ? bs : star ? owners : '', lifecycle: g('lifecycle') };
}

function stack(main, text) {
  const out = []; const add = (what, version, f) => { if (version && !out.some((x) => x[0] === what)) out.push([what, String(version).trim(), f]); };
  for (const f of main) {
    if (/\.gradle(\.kts)?$/.test(f)) {
      const s = text(f); add('Spring Boot', (s.match(/org\.springframework\.boot["')]*\s*version\s*["']([^"']+)/) || s.match(/spring-boot-gradle-plugin:([\w.-]+)/) || [])[1], f); add('Spring Cloud', (s.match(/spring-cloud-dependencies:([\w.]+)/) || [])[1], f);
      add('Java', (s.match(/sourceCompatibility\s*=?\s*(?:JavaVersion\.VERSION_)?["']?([\d._]+)/) || s.match(/JavaLanguageVersion\.of\((\d+)/) || [])[1]?.replace('_', '.'), f);
    } else if (/(^|\/)pom\.xml$/.test(f)) {
      const s = text(f); add('Spring Boot', (s.match(/spring-boot-starter-parent<\/artifactId>\s*<version>([^<]+)/) || [])[1], f); add('Java', (s.match(/<(?:java\.version|maven\.compiler\.(?:source|release))>([^<]+)/) || [])[1], f);
    } else if (/(^|\/)package\.json$/.test(f)) {
      let j; try { j = JSON.parse(text(f)); } catch { continue; } const d = { ...j.devDependencies, ...j.dependencies };
      for (const [k, n] of [['@angular/core', 'Angular'], ['react', 'React'], ['vue', 'Vue'], ['svelte', 'Svelte'], ['next', 'Next.js'], ['express', 'Express'], ['@nestjs/core', 'NestJS'], ['typescript', 'TypeScript'], ['@ngrx/store', 'NgRx'], ['redux', 'Redux'], ['rxjs', 'RxJS']]) add(n, d[k], f);
      add('Node', j.engines?.node, f);
    } else if (/gradle-wrapper\.properties$/.test(f)) add('Gradle', (text(f).match(/gradle-([\d.]+)-/) || [])[1], f);
    else if (/(^|\/)Dockerfile$/.test(f)) add('Container base image', [...text(f).matchAll(/^FROM\s+(\S+)/gm)].pop()?.[1], f);
    else if (/\.csproj$|(^|\/)Directory\.\w+\.props$/.test(f)) add('.NET', (text(f).match(/<TargetFrameworks?>([^<]+)/) || [])[1], f);
    else if (/(^|\/)pyproject\.toml$/.test(f)) add('Python', (text(f).match(/requires-python\s*=\s*"([^"]+)/) || text(f).match(/^python\s*=\s*"([^"]+)/m) || [])[1], f);
    else if (/(^|\/)\.nvmrc$/.test(f)) add('Node', text(f), f);
  }
  return out;
}

export function libraries(main, text) {
  const out = [], gradle = main.filter((f) => /\.gradle(\.kts)?$/.test(f)), vars = new Map();
  for (const f of gradle) for (const m of text(f).matchAll(/\b([\w-]+)\s*[:=]\s*['"]([\w.+-]*\d[\w.+-]*)['"]/g)) if (!/^(version|name|group|module)$/.test(m[1])) vars.set(m[1], m[2]);
  const val = (v = '') => vars.get(v.replace(/^\$\{?|\}$/g, '').split('.').pop()) || (/^[\w.]*[a-z]\w*$/i.test(v) && !/\d/.test(v) ? '' : v);
  for (const f of gradle) {
    const s = text(f).replace(/^\s*\/\/.*$/gm, '');
    for (const m of s.matchAll(/group:\s*['"]([^'"]+)['"],\s*name:\s*['"]([^'"]+)['"](?:,\s*version:\s*['"]?([\w.${}-]+)['"]?)?/g)) out.push([`${m[1]}:${m[2]}`, val(m[3]), f]);
    for (const m of s.matchAll(/^\s*(?:api|implementation|compile|runtimeOnly|compileOnly|annotationProcessor|runtime)\b[\s(]*(?:platform\()?['"]([\w.-]+):([\w.-]+)(?::([^'"]+))?['"]/gm)) out.push([`${m[1]}:${m[2]}`, val(m[3]), f]);
  }
  for (const f of main) {
    if (/(^|\/)pom\.xml$/.test(f)) { const s = text(f), prop = (v = '') => v.replace(/\$\{([^}]+)\}/g, (m, k) => (s.match(new RegExp(`<${k.replace(/\./g, '\\.')}>([^<]+)`)) || [, m])[1]); for (const m of s.matchAll(/<dependency>\s*<groupId>([^<]+)<\/groupId>\s*<artifactId>([^<]+)<\/artifactId>(?:\s*<version>([^<]+)<\/version>)?/g)) out.push([`${m[1]}:${m[2]}`, prop(m[3]), f]); }
    if (/(^|\/)package\.json$/.test(f)) try { for (const [k, v] of Object.entries(JSON.parse(text(f)).dependencies || {})) out.push([k, v, f]); } catch { /* not valid JSON */ }
    if (/\.csproj$/.test(f)) for (const m of text(f).matchAll(/<PackageReference\s+Include="([^"]+)"(?:\s+Version="([^"]+)")?/g)) out.push([m[1], m[2] || '', f]);
    if (/(^|\/)requirements[\w-]*\.txt$/.test(f)) for (const m of text(f).matchAll(/^([\w.[\]-]+)\s*(?:[=~><]=\s*([\w.]+))?/gm)) out.push([m[1], m[2] || '', f]);
  }
  return uniq(out, (x) => x[0]).sort((a, b) => (a[0] < b[0] ? -1 : 1));
}

function modules(main, text) {
  const out = [], set = main.find((f) => /^settings\.gradle(\.kts)?$/.test(f)), rootName = (set && text(set).match(/rootProject\.name\s*=\s*['"]([^'"]+)/) || [, ''])[1];
  // Gradle: the group is in the build file, in a file it applies, or in the root build file.
  const near = (f) => [f, ...[...text(f).matchAll(/apply from:\s*['"]([^'"$]+)/g)].map((m) => path.posix.join(path.posix.dirname(f), m[1])), 'build.gradle', 'build.gradle.kts'];
  const groupIn = (f) => { for (const x of near(f)) { const m = main.includes(x) && text(x).match(/^\s*group\s*=?\s*['"]([^'"]*\.[^'"]*)/m); if (m) return m[1]; } return ''; };
  const versionIn = (f) => { if (/package\.json$/.test(f)) try { return JSON.parse(text(f)).version || ''; } catch { return ''; } if (/pom\.xml$/.test(f)) return (text(f).replace(/<parent>[\s\S]*?<\/parent>/, '').match(/^\s*<version>([^<$]+)/m) || text(f).match(/<parent>[\s\S]*?<version>([^<$]+)/) || [, ''])[1]; for (const x of [...near(f), 'gradle.properties']) { const m = main.includes(x) && text(x).match(/^\s*version\s*=?\s*['"]?([\w.+-]*\d[\w.+-]*)['"]?\s*$/m); if (m) return m[1]; } return ''; };
  const builds = main.filter((f) => /(^|\/)(build\.gradle(\.kts)?|pom\.xml|package\.json|[^/]+\.csproj)$/.test(f));
  for (const f of builds) {
    const dir = path.posix.dirname(f), files = main.filter((x) => isCode(x) && (dir === '.' || x.startsWith(`${dir}/`)));
    let id = '';
    if (/pom\.xml$/.test(f)) { const s = text(f).replace(/<parent>[\s\S]*?<\/parent>/, ''), g = (s.match(/<groupId>([^<]+)/) || text(f).match(/<groupId>([^<]+)/) || [])[1]; const a = (s.match(/<artifactId>([^<]+)/) || [])[1]; id = g && a ? `${g}:${a}` : a || ''; } else if (/gradle/.test(f)) { const g = groupIn(f); id = g ? `${g}:${dir === '.' ? rootName : path.posix.basename(dir)}` : ''; } else if (/package\.json$/.test(f)) try { id = JSON.parse(text(f)).name || ''; } catch { /* not valid JSON */ }
    if (files.length) out.push([dir === '.' ? '(root)' : dir, id.replace(/:$/, ''), files.length, f, versionIn(f)]);
  }
  return out.length > 1 ? out.filter((m) => m[0] !== '(root)' || !/gradle|pom/.test(m[3])) : out;
}

// String constants, also the ones that are put together from other constants.
function constants(files, text, ix) {
  const raw = new Map(); // Class.NAME -> expression
  for (const f of files) { const cls = (ix.files[f].decl || [])[0]; for (const m of text(f).matchAll(/\bString\s+(\w+)\s*=\s*([^;]+);/g)) raw.set(`${cls}.${m[1]}`, { cls, expr: m[2] }); }
  const memo = new Map();
  const get = (key, depth = 0) => {
    if (memo.has(key)) return memo.get(key); const r = raw.get(key); if (!r || depth > 5) return null; let out = '';
    for (const t of r.expr.match(/"(?:[^"\\]|\\.)*"|[A-Za-z_][\w.]*/g) || []) { if (t[0] === '"') out += t.slice(1, -1); else { const v = get(t.includes('.') ? t.split('.').slice(-2).join('.') : `${r.cls}.${t}`, depth + 1); if (v === null) return null; out += v; } }
    memo.set(key, out); return out;
  };
  return { get, keys: () => [...raw.keys()], resolve: (ref, cls) => (ref[0] === '"' ? ref.slice(1, -1) : get(ref.includes('.') ? ref.split('.').slice(-2).join('.') : `${cls}.${ref}`)) };
}

// The method that follows an annotation: its access rule, what it takes and what it returns.
const ACCESS = ['PreAuthorize', 'Secured', 'RolesAllowed', 'PermitAll', 'DenyAll', 'Authorize', 'AllowAnonymous', 'UseGuards'];
// The access rules above the class around a line, or of the class that this file is about.
function aboveClass(l, line, names) {
  let i = line - 1; while (i >= 0 && !/^\s*(?:(?:export|default|public|internal|abstract|sealed|final|static|partial|open)\s+)*class\s+\w/.test(l[i])) i--; if (i < 0) return [];
  let a = i; while (a > 0 && i - a < 30 && !/^\s*(?:import|using|package|namespace)\b|[;{}]\s*(?:\/\/.*)?$/.test(l[a - 1])) a--;
  return found(l.slice(a, i).map((x) => x.replace(/^\s*(?:\/\/|\*|\/\*).*/, '')).join('\n'), names);
}
const found = (s, names) => [...s.matchAll(new RegExp(`(?:[@[]|(?<=\\[[^\\]\\n]*),\\s*)(${names.join('|')})\\b\\s*(?:\\(((?:[^()]|\\([^()]*\\))*)\\))?`, 'g'))].map((m) => (m[2] ? m[2].replace(/\w+\s*=\s*/g, '').replace(/\b(?:\w+\.)+(\w+)/g, '$1').replace(/["{}\n]/g, '').replace(/\s+/g, ' ').trim() : m[1]));
// An address given in one statement: app.MapPost("/orders", (CreateOrder request) => ...).RequireAuthorization()
function mapped(l, line, names) {
  let s = '', d = 0; for (let i = line - 1; i < Math.min(l.length, line + 80); i++) { s += `${l[i]}\n`; const t = l[i].replace(/"(?:\\.|[^"\\])*"/g, ''); d += (t.match(/[({]/g) || []).length - (t.match(/[)}]/g) || []).length; if (d <= 0 && /;\s*$/.test(l[i])) break; }
  const head = s.slice(0, s.indexOf('=>') >>> 0), rules = [...found(s, names), ...[...s.matchAll(/\.((?!RequireCors|RequireRateLimiting|RequireHost|RequireAntiforgery)Require[A-Z]\w*|AllowAnonymous)\s*\(([^()]*)\)/g)].map((m) => (m[2].trim() ? `${m[1]} ${m[2].replace(/"/g, '').trim()}` : m[1]))];
  return { name: '', takes: (head.match(/(?:\(|,)\s*(?:\[FromBody\]\s*)?([A-Z]\w*(?:Model|Request|Dto|DTO|Command|Input|Body))\s+\w+/) || [])[1] || '', returns: (s.match(/\.Produces<([^>]+>?)>\s*\(/) || [])[1] || '', access: uniq(rules).join('; ') };
}
// up: the lines of the class above, for rules that a class hands down.
function method(s, line, access, cs = false, up = () => null) {
  const names = [...ACCESS, ...access];
  const l = s.split('\n'); if (cs && /\.Map(Get|Post|Put|Delete|Patch)\s*\(/.test(l[line - 1])) return mapped(l, line, names); let a = line - 1; while (a > 0 && !/[;{}]\s*$/.test(l[a - 1])) a--;
  const block = l.slice(a, line + 45).join('\n'), end = block.search(/\b[\w<>[\],.? ]+\s+\w+\s*\((?=[^)]*(?:\)|@|\n))[^;{]*[;{]/m);
  const sig = block.slice(Math.max(0, end)).replace(/\[FromBody\]/g, ' BODY ').replace(/@\w+(?:\((?:[^()]|\([^()]*\))*\))?/g, (m) => (/^@RequestBody|^@Body|FromBody/.test(m) ? ' BODY ' : ' ')).match(/(?:public|protected|private)?\s*(?:static\s+|final\s+|async\s+)*([\w.]+(?:<[^;{(]*>)?(?:\[\])?)\s+(\w+)\s*\(([\s\S]*?)\)\s*(?:throws[^{;]*)?[{;]/);
  const rules = found(block.slice(0, sig ? block.indexOf(`${sig[2]}(`) >>> 0 : 600), names);
  // What stands above the class counts for all its methods. A rule of the method replaces it, in C# both count.
  const own = rules.some((x) => /^(PermitAll|AllowAnonymous|permitAll)/.test(x)); if (!own && (!rules.length || cs)) for (let c = { l, line }, n = 0; c && n < 5; c = up(c), n++) { const got = aboveClass(c.l, c.line, names); rules.push(...got); if (got.length && !cs) break; }
  const body = sig && ((sig[3].match(/BODY\s*\]?\s*(?:final\s+)?([\w<>.,\s]+?)\s+\w+\s*(?:,|$)/) || [])[1] || (cs && (sig[3].match(/(?:^|,)\s*([A-Z]\w*(?:Model|Request|Dto|DTO|Command|Input|Body))\s+\w+/) || [])[1])), ret = sig && sig[1].replace(/^Task<(.*)>$/, '$1').replace(/^(?:ResponseEntity|ActionResult|Mono|CompletableFuture)<(.*)>$/, '$1');
  return { name: sig?.[2] || '', takes: (body || '').replace(/\s+/g, ' ').trim(), returns: !ret || /^(void|Void|\?|Object|return|new|await|var|const|let)$/.test(ret) ? '' : ret, access: uniq(rules).join('; ') };
}

function api(code, ix, text, cat, main) {
  const owner = new Map(); for (const f of code) for (const d of ix.files[f].decl || []) if (!owner.has(d)) owner.set(d, f);
  const up = ({ l, line }) => { let i = line - 1; while (i >= 0 && !/\bclass\s+\w/.test(l[i])) i--; const n = i >= 0 && (l.slice(i, i + 3).join(' ').split('{')[0].match(/\bclass\s+\w+(?:<[^>]*>)?(?:\([^)]*\))?\s*(?::|extends)\s*(\w+)/) || [])[1], f = n && owner.get(n); if (!f) return null; const x = text(f).split('\n'), k = x.findIndex((y) => new RegExp(`\\bclass\\s+${n}\\b`).test(y)); return k < 0 || (x === l && k === i) ? null : { l: x, line: k + 1 }; };
  const endpoints = [], clients = [], calls = []; let notRead = 0;
  for (const f of code) {
    const e = ix.files[f], s = text(f), who = targetName(s); notRead += e.unknown || 0;
    for (const [v, p, l] of e.serves || []) endpoints.push({ verb: v, path: p, file: f, ...method(s, l, cat.access, f.endsWith('.cs'), up) });
    const feign = /@(FeignClient|HttpExchange|RegisterRestClient)\b/.test(s);
    for (const [v, p, l] of e.calls || []) { if (feign) clients.push({ cls: (e.decl || [])[0], verb: v, path: p, file: f, target: who, method: method(s, l, []).name }); else { const fn = functionAt(s, l); calls.push({ verb: v, path: p, target: who, file: f, fn, usedIn: usedIn(f, fn, code, ix, text) }); } }
  }
  // Contracts say what the application offers when the code is generated from them. A contract that no endpoint here fits may be the one of another application.
  const plain = (p) => p.replace(/\{[^}]*\}/g, '{}').replace(/\/$/, '') || '/', have = new Set(endpoints.map((e) => `${e.verb} ${plain(e.path)}`)), contracts = main.filter((f) => /\.(raml|ya?ml|json)$/.test(f) && !/(^|\/)(node_modules|raml-util|target|build|dist)\//.test(f) && isContract(text(f)));
  for (const f of contracts) for (const [v, p] of contract(f, text)) if (!have.has(`${v} ${plain(p)}`) && (!endpoints.length || !endpoints.some((e) => e.verb === v && (pathMatch(plain(p), e.path, []) || (e.path.length > 2 && plain(p).endsWith(e.path)) || (plain(p).length > 2 && plain(e.path).endsWith(plain(p))))))) { have.add(`${v} ${plain(p)}`); (endpoints.contract ||= []).push({ verb: v, path: plain(p), file: f, takes: '', returns: '', access: '', name: '', contract: true }); }
  if (!endpoints.length && endpoints.contract) endpoints.push(...endpoints.contract); const onlyContract = endpoints.some((e) => e.contract) ? [] : endpoints.contract || [];
  // A client class for our own endpoints is a library that other applications use. Any other client class is a call we make.
  const prefixes = uniq(code.flatMap((f) => [...text(f).matchAll(/@FeignClient\s*\([^)]*?path\s*=\s*"([^"]+)"/g)].map((m) => m[1])));
  for (const c of clients) c.own = endpoints.filter((e) => e.verb === c.verb || e.verb === 'ANY').map((e) => [pathMatch(c.path, e.path, prefixes), e.path]).filter(([n]) => n).sort((a, b) => b[0] - a[0])[0]?.[1];
  const offered = new Set(clients.filter((c) => c.own).map((c) => c.cls)); for (const c of clients) if (c.own) c.path = c.own;
  for (const c of clients) if (!offered.has(c.cls)) calls.push({ verb: c.verb, path: c.path, target: c.target, file: c.file });
  const specs = uniq([...contracts, ...[...ix.all].filter((f) => /\.(ya?ml|json)$/.test(f) && /openapi|swagger|asyncapi/i.test(f))]);
  const types = typeRows(endpoints.flatMap((e) => (`${e.takes} ${e.returns}`.match(/\b[A-Z]\w*/g) || []).map((n) => [n, e.file])), code, ix, text);
  return { endpoints, clients: clients.filter((c) => offered.has(c.cls)), calls: uniq(calls), callsNotRead: notRead, specs, types, onlyContract };
}
// The fields of the classes with these names. list: names, or pairs of a name and the file that uses it.
function typeRows(list, code, ix, text) {
  const names = new Map(); for (const x of list) { const [n, f] = [x].flat(); (names.get(n) || names.set(n, new Set()).get(n)).add(f); }
  const first = new Map(), all = new Map(), types = []; for (const f of code) (ix.files[f].decl || []).forEach((n, i) => { if (!i) first.set(n, f); if (!all.has(n)) all.set(n, f); });
  // With the fields of the class above, because they are part of the answer as well.
  const full = (n, f, depth = 0) => { const s = text(f), up = depth < 4 && (bare(s).match(new RegExp(`\\b(?:class|record|interface)\\s+${n}\\b(?:<[^{]*?>)?(?:\\([^)]*\\))?\\s*(?:extends\\s+|:\\s*)(\\w+)`)) || [])[1], from = up && up !== n && (ix.files[f].decl?.includes(up) ? f : first.get(up) || all.get(up)); return [...new Set([...fieldsOf(s, n, f), ...(from ? full(up, from, depth + 1) : [])])]; };
  for (const f of code) for (const [i, n] of (ix.files[f].decl || []).entries()) {
    // A second class of a file counts where that file uses it, or when no other file is about it.
    if (!names.has(n) || (i && !names.get(n).has(f) && (first.has(n) || all.get(n) !== f))) continue; const l = full(n, f); if (l.length) types.push([n, l.join(', '), f]);
  }
  return types;
}
const bare = (s) => s.replace(/"(?:[^"\\\n]|\\.)*"|'(?:[^'\\\n]|\\.)*'/g, '""').replace(/\/\*[\s\S]*?\*\/|\/\/.*$/gm, '');
const MODS = '(?:(?:private|protected|public|internal|final|readonly|required|virtual|override|transient|volatile|var|val|vararg|new|init)\\s+)*';
export function fieldsOf(src, name, f = '') {
  const s = bare(src).replace(/@(?!interface)(?:field:|get:)?\w+(?:\.\w+)*(?:\s*\((?:[^()]|\((?:[^()]|\([^()]*\))*\))*\))?/g, ' '), m = s.match(new RegExp(`\\b(?:class|record|struct|interface)\\s+${name}\\b(?:<[^{(]*>)?\\s*`)); if (!m) return [];
  let i = m.index + m[0].length; const out = [], kt = /\.kts?$/.test(f), cs = /\.cs$/.test(f);
  const parts = (x) => { const l = []; let d = 0, from = 0; for (let k = 0; k < x.length; k++) { if ('<([{'.includes(x[k])) d++; else if ('>)]}'.includes(x[k])) d--; else if (x[k] === ',' && !d) { l.push(x.slice(from, k)); from = k + 1; } } l.push(x.slice(from)); return l; };
  // What the head lists: record Point(int x, int y), data class Point(val x: Int)
  if (s[i] === '(') { let d = 0, k = i; for (; k < s.length; k++) { if (s[k] === '(') d++; if (s[k] === ')' && !--d) break; } for (const x of parts(s.slice(i + 1, k))) { const t = x.replace(/\s+/g, ' ').replace(/^\s*\[[^\]]*\]/, '').trim(), a = kt ? t.match(/^(?:.*\b)?(?:val|var)\s+(\w+)\s*:\s*([^=]+)/) : t.match(/^([\w.]+(?:<.*>)?(?:\[\])?\??)\s+(\w+)/); if (a && (kt || /\brecord\b/.test(m[0]))) out.push(kt ? `${a[1]}: ${a[2].trim()}` : `${a[2]}: ${a[1]}`); } i = k + 1; }
  const open = s.slice(i).search(/[{;]/); if (open < 0 || s[i + open] === ';' || (kt && /\b(class|object|interface|fun)\b/.test(s.slice(i, i + open)))) return out; i += open + 1;
  // Only what stands directly in this class: the inside of methods and of classes in it is skipped.
  let d = 0, body = ''; for (; i < s.length; i++) { const c = s[i]; if (c === '{') { if (!d++) body += '{'; continue; } if (c === '}') { if (!d) break; if (!--d) body += '}\n'; continue; } if (!d) body += c; }
  if (kt) { for (const x of body.matchAll(/^\s*(?:(?:override|lateinit|private|public|internal|protected)\s+)*(?:val|var)\s+(\w+)\s*:\s*([^=\n{]+)/gm)) out.push(`${x[1]}: ${x[2].trim()}`); return out; }
  for (const x of body.split(/;|(?<=\{\})/)) {
    const t = x.replace(/\s+/g, ' ').replace(/^(?:\s*\[[^\]]*\]\s*)+/, '').trim(), prop = cs && /\{\}$/.test(t); if (!t || (cs && !/^(?:public|internal|required)\b/.test(t)) || /\bstatic\b|\bconst\b|^(?:abstract |public |private |protected |internal |sealed |final )*(?:class|interface|enum|record|struct|event|delegate|return|package|import)\b/.test(t) || (/\{\}$/.test(t) && !prop && !/=/.test(t))) continue;
    const a = t.replace(/\s*(?:=(?!>).*|\{\})$/, '').match(new RegExp(`^${MODS}([\\w.]+(?:<.*>)?(?:\\[\\])?\\??)\\s+(\\w+)((?:\\s*,\\s*\\w+)*)$`)); if (a && !/^(return|throw|new|else|using|case)$/.test(a[1])) for (const n of [a[2], ...a[3].split(',').map((y) => y.trim()).filter(Boolean)]) out.push(`${n}: ${a[1]}`);
  }
  return out;
}
// The function around a line.
// Also a method that is written in one line.
export function functionAt(s, line) { const one = (s.split('\n')[line - 1] || '').match(/^\s*(?:(?:public|private|protected|async|static|export|function)\s+)*(\w+)\s*\([^()]*\)\s*(?::\s*[^={]+)?\{.*\}\s*;?\s*$/)?.[1]; return one && !/^(if|for|while|switch|catch|constructor)$/.test(one) ? one : s.split('\n').slice(0, line).reverse().map((l) => l.match(/^\s*(?:(?:public|private|protected|async|static|export|function|const)\s+)*(\w+)\s*(?:=\s*(?:async\s*)?)?\(.*[{>]\s*$/)?.[1]).find((n) => n && !/^(if|for|while|switch|catch|constructor)$/.test(n)) || ''; }
// From a function up to the screens, endpoints, jobs and listeners that lead to it: what a person retests when the called application changes.
const ENTRY = new Set(['screen', 'controller', 'listener', 'job']);
// Files that call a method of this name. All files are read once, because many calls ask for this.
const callers = new WeakMap();
function callersOf(fn, code, text) {
  let m = callers.get(code); if (!m) { callers.set(code, m = new Map()); for (const u of code) for (const n of new Set([...text(u).matchAll(/\.(\w+)\s*\(/g)].map((x) => x[1]))) (m.get(n) || m.set(n, []).get(n)).push(u); }
  return m.get(fn) || [];
}
// Many classes have a method of the same name. The ones that name this file are meant, when there are any.
const near = (l, f, ix) => { const n = l.filter((u) => ix.uses.get(u)?.has(f)); return n.length ? n : l; };
// A screen and a service in one repository often have methods of the same name. They do not call each other by it.
const family = (f) => (/\.([cm]?[jt]sx?|vue|svelte|html)$/.test(f) ? 'web' : /\.py$/.test(f) ? 'py' : 'back');
function usedIn(f, fn, code, ix, text) {
  const by = fn ? near(callersOf(fn, code, text).filter((u) => u !== f && family(u) === family(f)), f, ix) : [], out = [], seen = new Set([f]); let edge = by.length ? by : fn ? [] : [...(ix.usedBy.get(f) || [])], far = 0;
  while (edge.length && far++ < 5 && out.length < 6) { const next = []; for (const u of edge) { if (seen.has(u) || isTest(u)) continue; seen.add(u); const n = (ix.files[u]?.decl || [])[0]; if (n && ENTRY.has(kindOf(n, u))) out.push(n); else next.push(...(ix.usedBy.get(u) || [])); } edge = next; }
  if (!out.length) for (const u of by) if ((ix.files[u]?.decl || [])[0]) out.push(ix.files[u].decl[0]);
  return uniq(out).sort().slice(0, 6);
}
// The name of the base address in a file, for example ordersBaseUrl or @FeignClient(name = "orders").
function targetName(s) {
  const m = s.match(/@FeignClient\s*\([^)]*?(?:name|value|url)\s*=\s*"\$?\{?([\w.-]+)/) || s.match(/@FeignClient\s*\(\s*"([\w.-]+)"/) || s.match(/@Inject\(\s*['"](\w+)['"]\s*\)[^,)]*(?:url|uri|host|base)/i) || s.match(/\b(?:environment|config|process\.env|settings)\.([\w.]*(?:url|uri|host|endpoint)\w*)/i) || s.match(/\b(\w+?(?:Base)?(?:Url|URL|Uri|_URL|_HOST))\b/);
  return (m ? m[1] : '').replace(/[._-]?(service)?[._-]?(base)?[._-]?(url|uri|host|endpoint)$/i, '').replace(/^(this|base|api|current|request|redirect|(get|set|is|to|has)[A-Z]\w*)$/, '');
}

// Classes from our own organisation that are not in this repo, with the methods used on them.
function inHouse(code, ix, text) {
  const roots = new Map(); for (const f of code) { const p = (ix.files[f].pkg || '').split('.'); if (p.length > 2) { const k = p.slice(0, 3).join('.'); roots.set(k, (roots.get(k) || 0) + 1); } }
  const root = [...roots].sort((a, b) => b[1] - a[1])[0]?.[0]; if (!root) return [];
  const own = new Set(code.flatMap((f) => (ix.files[f].decl || []).map((d) => `${ix.files[f].pkg}.${d}`))), out = new Map();
  for (const f of code) for (const i of ix.files[f].imports || []) {
    if (!i.startsWith(`${root}.`) || own.has(i) || !/\.[A-Z]\w+$/.test(i)) continue; const cls = i.split('.').pop(), s = text(f);
    const vars = uniq([...s.matchAll(new RegExp(`\\b${cls}\\s+(\\w+)`, 'g'))].map((m) => m[1])).filter((v) => !/^(implements|extends)$/.test(v)); if (!vars.length) continue;
    const ops = uniq([...s.matchAll(new RegExp(`\\b(?:${vars.join('|')})\\s*\\.\\s*(\\w+)\\s*\\(`, 'g'))].map((m) => m[1])).filter((m) => !/^(get|set|is)[A-Z]|^(equals|hashCode|toString|name|stream|build)$/.test(m) || /(Manager|Client|Api)$/.test(cls)); if (!ops.length) continue;
    const o = out.get(i) || out.set(i, { cls, full: i, ops: new Set(), files: new Set() }).get(i); ops.forEach((x) => o.ops.add(x)); o.files.add(f);
  }
  return [...out.values()].map((x) => ({ ...x, ops: [...x.ops].sort(), files: [...x.files].sort(), usedIn: uniq([...x.files].flatMap((f) => { const n = (ix.files[f].decl || [])[0]; return n && ENTRY.has(kindOf(n, f)) ? [n] : usedIn(f, '', code, ix, text); })).sort().slice(0, 6) })).sort((a, b) => (a.full < b.full ? -1 : 1));
}

function events(code, ix, text, cat, consts, o) {
  const sends = [], listens = [], strip = (s) => s.replace(/\/\*[\s\S]*?\*\//g, (m) => m.replace(/[^\n]/g, ' ')).replace(/^\s*\/\/.*$/gm, ''), inQuotes = (v) => (v?.match(/=\s*'([^']+)'/) || [, v])[1];
  const appName = code.length && (o.main.filter((f) => /application[\w-]*\.ya?ml$|application\.properties$/.test(f)).map((f) => text(f).match(/spring\.application\.name\s*=\s*(\S+)|application:\s*\n\s+name:\s*(\S+)/)).find(Boolean) || []).slice(1).find(Boolean);
  // Every constant that stands for this event, so another repo that listens through the constant can be linked.
  const aliases = (v, ref) => { if (!v) return ref; const cls = ref.includes('.') ? ref.split('.').slice(-2)[0] : ''; return consts.keys().filter((k) => (!cls || k.startsWith(`${cls}.`)) && inQuotes(consts.get(k)) === v).map((k) => k).join(', ') || ref; };
  for (const f of code) {
    const s = strip(text(f)), cls = (ix.files[f].decl || [])[0], arg = (args, names) => { const m = args.match(new RegExp(`\\b(?:${names})\\s*=\\s*\\{?\\s*("[^"]*"|[\\w.]+)`)); return m && m[1]; };
    for (const own of cat.events) for (const m of s.matchAll(new RegExp(`@${own.annotation}\\s*\\(((?:[^()]|\\([^()]*\\))*)\\)`, 'g'))) {
      const ref = arg(m[1], own.event) || '', v = ref && consts.resolve(ref, cls), k = ref.split('.').slice(-2)[0];
      const topic = own.topic && consts.get(`${k}.${own.topic}`) || (appName || o.name).replace(/\/(v\d+)$/, '-$1');
      sends.push([topic, v || ref, aliases(v, ref), f, method(s, s.slice(0, m.index).split('\n').length, []).returns.replace(/^String$/, 'text')]);
    }
    for (const m of s.matchAll(/\b\w*(?:kafka|rabbit|jms|sns|sqs|bus|producer|publisher|streamBridge|eventBus)\w*\s*\.\s*(?:send|convertAndSend|publish|publishEvent|sendMessage|SendAsync|Publish)\s*\(\s*("[^"]*"|'[^']*'|[A-Z][\w.]+)((?:[^;()]|\((?:[^()]|\([^()]*\))*\))*)/gi)) {
      if (/publisher\w*\s*\.\s*publishEvent\s*\(/i.test(m[0])) continue; // stays inside the application
      const ref = m[1].replace(/^'|'$/g, '"'), v = consts.resolve(ref, cls); if (v || ref[0] === '"') { sends.push([v || ref, '', ref[0] === '"' ? '' : ref, f, sentType(s, m[2])]); continue; }
      // Not a text: an event object, or a name that is only known while the program runs.
      const cl = eventClass(s, `${ref}${m[2]}`), set = s.match(new RegExp(`@Value\\(\\s*"(\\$\\{[^"]+)"\\s*\\)[^;=]*\\b${ref}\\b`))?.[1];
      if (/Event$|Message$|Command$/.test(cl)) sends.push([cl, '', '', f, cl]); else if (/^[A-Z]/.test(ref) && ref.includes('.') && !/\.(builder|of|create)$/.test(ref)) sends.push([ref, '', ref, f, sentType(s, m[2])]); else if (!/^(event|evt|logEvt)/i.test(ref)) sends.push([set || `(set while running: ${ref})`, '', ref, f, sentType(s, m[2])]);
    }
    // Message libraries of .NET: the event is a class, and the class is the name on the bus.
    if (/\.cs$/.test(f)) {
      for (const m of s.matchAll(/\bnew\s+(\w+(?:IntegrationEvent|Event|Message|Command))\s*\(/g)) if (/IntegrationEvent$/.test(m[1]) || /\b(IBus|IPublishEndpoint|IMessageSession|IMessageBus|IEventBus|ISendEndpoint\w*|ServiceBusSender)\b/.test(s)) sends.push([m[1], '', '', f, m[1]]);
      for (const m of s.matchAll(/\b(?:I\w*EventHandler|IConsumer|IHandleMessages|IMessageHandler)<(\w+)>/g)) if (/\b(class|record)\b/.test(s) && /[a-z]/.test(m[1]) && !/DomainEvent$/.test(m[1]) && !/\binterface\s+I\w*Handler/.test(s)) listens.push([m[1], '(all)', '', f, m[1]]);
    }
    for (const m of s.matchAll(/@(Jms|Kafka|Rabbit|Sqs|Pulsar)Listener\s*\(((?:[^()]|\([^()]*\))*)\)/g)) {
      const d = arg(m[2], 'destination|topics|queues|value|queueNames') || (m[2].match(/^\s*("[^"]*")/) || [])[1] || '', e = arg(m[2], 'selector');
      const dv = d && consts.resolve(d, cls), ev = e && consts.resolve(e, cls);
      listens.push([dv || d, e ? inQuotes(ev) || e : '(all)', [dv ? '' : d, e && !ev ? e : ''].filter(Boolean).join(', '), f, readType(s.slice(m.index + m[0].length))]);
    }
  }
  // Topic names and the constants for them.
  const topics = uniq(sends.map((x) => x[0]).filter(Boolean)).map((t) => [t, consts.keys().filter((k) => consts.get(k) === t).join(', ')]);
  const messages = typeRows([...sends, ...listens].flatMap((x) => (x[4] || '').match(/\b[A-Z]\w+/g) || []), code, ix, text).filter(([n]) => !o.types.some(([t]) => t === n));
  return { sends: uniq(sends), listens: uniq(listens), topics, messages, seen: { sends: sends.length, listens: listens.length } };
}

// What a message carries: the class of the last argument of a send, and what a listener takes or turns the text into.
function eventClass(s, a) { const n = a.match(/^new\s+(\w+)/)?.[1] || a.match(/^(\w+)\.builder/)?.[1]; if (n) return n; const v = a.match(/^@?(\w+)/)?.[1]; return (v && (s.match(new RegExp(`\\b${v}\\s*=\\s*new\\s+(\\w+)`)) || s.match(new RegExp(`\\b([A-Z]\\w*)(?:<[^;(){}]*>)?\\s+${v}\\b`)))?.[1]) || ''; }
function sentType(s, args) {
  const a = args.split(',').pop().trim(), n = a.match(/^new\s+(\w+)/); if (n) return n[1]; const inner = a.match(/(?:toJson|writeValueAsString|stringify|serialize)\w*\(\s*(\w+)/)?.[1] || a.match(/^(\w+)$/)?.[1]; if (!inner || /^\d/.test(inner)) return '';
  const t = s.match(new RegExp(`\\b([A-Z]\\w*(?:<[^;(){}]*>)?)\\s+${inner}\\b`)); return t ? t[1].replace(/^String$/, 'text') : '';
}
function readType(rest) {
  const m = rest.replace(/@\w+(?:\((?:[^()]|\([^()]*\))*\))?/g, (x) => (/^@Header/.test(x) ? ' HEADER ' : ' ')).match(/\w+\s*\(([^)]*)\)[^{;]*\{([\s\S]{0,1500})/); if (!m) return '';
  const p = m[1].split(/,(?![^<]*>)/).filter((x) => x.trim() && !/HEADER/.test(x)).map((x) => x.trim().replace(/^final\s+/, '').replace(/\s+\w+$/, '')); const own = p.find((x) => /^[A-Z]/.test(x) && !/^(String|Integer|Long|Object|Message|TextMessage|Acknowledgment)\b/.test(x)); if (own) return own.replace(/^(?:ConsumerRecord|Message)<(?:[^,<>]+,\s*)?(.+)>$/, '$1');
  return m[2].split(/\n\s*@/)[0].match(/(?:fromJson|readValue|Deserialize\w*|parse)\s*\([^;]*?(\w+)\.class/)?.[1] || (p.some((x) => /^String/.test(x)) ? 'text' : '');
}

function settings(main, text, consts) {
  const out = [], reads = [];
  for (const f of main) {
    if (/(^|\/)(application|bootstrap|appsettings|config|values)[\w.-]*\.ya?ml$/.test(f)) { const st = []; for (const l of text(f).split('\n')) { const m = l.match(/^(\s*)([\w./-]+):(?:\s+(.*))?$/); if (!m || /^\s*#/.test(l)) continue; while (st.length && st.at(-1)[0] >= m[1].length) st.pop(); st.push([m[1].length, m[2]]); const v = (m[3] || '').replace(/\s+#.*/, '').trim(); if (v) { const k = st.map((x) => x[1]).join('.'); out.push([k, mask(k, v), f]); } } }
    else if (/(^|\/)(application|bootstrap|messages?)[\w-]*\.properties$|(^|\/)\.env[\w.-]*$/.test(f) && !/messages/.test(f)) for (const m of text(f).matchAll(/^\s*([\w.-]+)\s*=\s*(.*)$/gm)) out.push([m[1], mask(m[1], m[2].trim()), f]);
    else if (/(^|\/)appsettings[\w.]*\.json$/.test(f)) try { const walk = (o, k) => { for (const [a, v] of Object.entries(o)) v && typeof v === 'object' ? walk(v, [...k, a]) : out.push([[...k, a].join('.'), mask(a, String(v)), f]); }; walk(JSON.parse(text(f)), []); } catch { /* has comments: not read */ }
    else if (/(^|\/)environments?\/[\w.-]+\.ts$/.test(f)) for (const m of text(f).matchAll(/^\s*(\w+)\s*:\s*(['"`]?)([^'"`\n,{]+)\2\s*,?\s*$/gm)) out.push([m[1], mask(m[1], m[3].trim()), f]);
    if (/\.(java|kt|scala|cs|ts|js|py)$/.test(f)) { const s = text(f); for (const m of s.matchAll(/@Value\(\s*"\$\{([^:}]+)(?::([^}]*))?\}"/g)) reads.push([m[1], m[2] === undefined ? '' : mask(m[1], m[2]), f]); for (const m of s.matchAll(/process\.env\.(\w+)|os\.(?:environ(?:\.get)?|getenv)[[(]\s*["'](\w+)|GetEnvironmentVariable\("(\w+)|System\.getenv\("(\w+)/g)) reads.push([m.slice(1).find(Boolean), '', f]); }
  }
  const flags = uniq([...out, ...reads].filter(([k]) => /feature|toggle|(^|[._-])flags?([._-]|$)|\.enabled$/i.test(k)));
  const hosts = uniq(out.flatMap(([k, v, f]) => [...String(v).matchAll(/https?:\/\/([\w.-]+)/g)].filter((m) => !/^(localhost|127\.|0\.0|\$)/.test(m[1]) && m[1].includes('.')).map((m) => [m[1], k, f])));
  return { config: uniq(out), reads: uniq(reads), flags, hosts };
}

function enums(s, f) {
  const out = []; if (!/\.(java|kt|cs|ts)$/.test(f)) return out;
  for (const m of s.matchAll(/\benum\s+(\w+)\s*(?:implements [\w<>, ]+\s*)?\{([^}]*)/g)) { const v = uniq(m[2].split(';')[0].replace(/\/\*[\s\S]*?\*\/|\/\/.*/g, '').replace(/\([^)]*\)/g, '').split(',').map((x) => x.trim().match(/^([A-Za-z_]\w*)/)?.[1]).filter(Boolean)); if (v.length) out.push([m[1], v.join(', '), f]); }
  return out;
}

function reports(main, text, cat, ix, routines) {
  const out = [];
  for (const f of main) {
    if (/\.(jrxml|rdlc?|pbix|twbx?|rpt|prpt)$/i.test(f)) out.push([path.posix.basename(f).replace(/\.\w+$/, ''), 'report file', '', '', f]);
    if (/\.sql$/.test(f)) for (const m of text(f).matchAll(/create\s+(?:or\s+replace\s+)?(?:materialized\s+)?view\s+["`[]?([\w.]+)/gi)) out.push([m[1], 'database view', '', (routines.find((r) => r.name === m[1].split('.').pop().toLowerCase())?.reads || []).join(', '), f]);
    for (const r of cat.reports) if (isCode(f)) { const s = text(f), m = s.match(new RegExp(`@${r.annotation}\\s*\\(([^)]*)\\)`)); if (m) out.push([[...m[1].matchAll(/"([^"]*)"/g)].map((x) => x[1]).join(' / '), (s.match(/etDescription\("([^"]*)"/) || [])[1] || '', uniq([...s.matchAll(/String [A-Z_]+ = "([^"]+)"/g)].map((x) => x[1])).join(', '), uniq((ix.files[f]?.tables || []).map((t) => t[0]).concat([...s.matchAll(/(?:FROM|JOIN)\s+(\w+_\w+)/gi)].map((x) => x[1].toLowerCase()))).join(', '), f]); }
  }
  return out;
}

function debt(s, f) {
  const l = s.split('\n'), out = [];
  l.forEach((x, i) => { const t = x.match(/(?:\/\/|\*|#|<!--|--)\s*(TODO|FIXME|HACK|XXX)\b[:\s]*(.*)/); if (t) out.push([t[1], t[2].replace(/\*\/|-->/, '').trim().slice(0, 140), f]); else if (/^\s*(@Deprecated\b|\[Obsolete)/.test(x)) out.push(['Deprecated', (l.slice(i + 1, i + 4).find((y) => y.trim() && !/^\s*@/.test(y)) || '').trim().slice(0, 110), f]); });
  return out;
}

// Folders or packages as building blocks. The largest one is split until the picture has a useful amount of detail.
function groups(o, max = 12) {
  const keyOf = (f) => { const p = o.ix.files[f]?.pkg; return p ? p.split('.') : path.posix.dirname(f).split('/').filter((x) => x !== '.'); };
  let files = o.code.map((f) => [f, keyOf(f)]).filter(([, k]) => k.length); if (!files.length) return { groups: [], links: [] };
  if (files.some(([f]) => /\.(tsx?|jsx?|vue)$/.test(f))) files = files.filter(([f]) => !/(^|\/)(scripts?|config|\w+\.config\.\w+)$|\.conf(ig)?\.\w+$/.test(f));
  let pre = files[0][1]; for (const [, k] of files) { let i = 0; while (i < pre.length && pre[i] === k[i]) i++; pre = pre.slice(0, i); }
  const depth = new Map([['', 0]]); const at = (k) => { let n = 0, key = ''; const rest = k.slice(pre.length); while (depth.has(key) && depth.get(key) === n && n < rest.length) { n++; key = rest.slice(0, n).join('.'); } return key; };
  let g; for (let step = 0; step < 60; step++) {
    g = new Map(); for (const [f, k] of files) { const a = at(k); (g.get(a) || g.set(a, []).get(a)).push(f); }
    const split = [...g].filter(([a, fs]) => !depth.has(a) && fs.length > 3 && files.some(([f, k]) => fs.includes(f) && k.slice(pre.length).length > a.split('.').length)).sort((a, b) => b[1].length - a[1].length)[0];
    if (!split || (g.size >= max && step)) break; depth.set(split[0], split[0].split('.').length);
  }
  const where = new Map(); for (const [a, fs] of g) for (const f of fs) where.set(f, a || pre.at(-1) || '(root)');
  const list = [...new Set(where.values())].map((name) => { const fs = [...where].filter(([, v]) => v === name).map(([f]) => f), k = {}; for (const f of fs) for (const c of o.classes.filter((c) => c.file === f)) (k[c.kind] ||= []).push(c.name); return { name, files: fs, kinds: k }; }).sort((a, b) => (a.name < b.name ? -1 : 1));
  const link = new Map(); for (const [f, a] of where) for (const t of o.ix.uses.get(f) || []) { const b = where.get(t); if (b && b !== a) link.set(`${a}\0${b}`, (link.get(`${a}\0${b}`) || 0) + 1); }
  return { groups: list, links: [...link].map(([k, n]) => [...k.split('\0'), n]).sort((a, b) => b[2] - a[2] || (a.join() < b.join() ? -1 : 1)) };
}

// Only patterns with evidence in the code, and the evidence next to them.
function patterns(o) {
  const n = (k) => o.classes.filter((c) => c.kind === k).length, out = [], add = (ok, name, why) => ok && out.push([name, why]);
  add(n('controller') && n('service') && n('repository'), 'Layers: controller, service, repository', `${n('controller')} controllers, ${n('service')} services, ${n('repository')} repositories`);
  add(n('command') > 2 && n('command handler'), 'Commands and handlers: writes go through a command', `${n('command')} commands, ${n('command handler')} handlers`);
  add(o.sends.length || o.listens.length, 'Events between applications', `sends ${o.sends.length}, listens to ${o.listens.length}`);
  add(o.clients.length, 'Client library: other applications call this one through a published class', uniq(o.clients.map((c) => c.cls)).join(', '));
  add(o.migrations && o.all.some((f) => /(^|\/)[VR][\d_.]*__\w+\.(sql|java|kt)$|changelog|(^|\/)(db-?)?migrat(e|ions?)\/|(^|\/)alembic\//i.test(f) && !isTest(f)), 'Versioned database changes', `${o.migrations} migration files`);
  add(n('state') > 2, 'Shared state in a store', `${n('state')} reducers, effects or actions`);
  add(n('mapper') > 2, 'Separate API and database types, joined by mappers', `${n('mapper')} mappers`);
  return out;
}

// Second, simpler count of the same things. When it finds more than the reader did, the page says so.
function counts(o, text, cat) {
  const out = [], c = { ep: 0, ls: 0, tb: 0, ev: 0 };
  for (const f of o.main) {
    if (!isCode(f)) continue; const s = text(f).replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*(\/\/|--|#).*$/gm, '');
    if (/\.(java|kt|scala)$/.test(f)) { if (!/@(FeignClient|HttpExchange)\b/.test(s)) c.ep += (s.match(/@(Get|Post|Put|Delete|Patch)Mapping\b|@RequestMapping\s*\([^)]*method\s*=/g) || []).length; c.ls += (s.match(/@(Jms|Kafka|Rabbit|Sqs|Pulsar)Listener\b/g) || []).length; for (const e of cat.events) c.ev += (s.match(new RegExp(`@${e.annotation}\\s*\\(`, 'g')) || []).length; }
    if (/\.cs$/.test(f)) c.ep += (s.match(/\[Http(Get|Post|Put|Delete|Patch)\b/g) || []).length;
    if (/\.sql$/.test(f)) c.tb += new Set([...s.matchAll(/create\s+table\s+(?:if\s+not\s+exists\s+)?([\w."`]+)/gi)].map((m) => m[1])).size - new Set([...s.matchAll(/drop\s+table\s+(?:if\s+exists\s+)?([\w."`]+)/gi)].map((m) => m[1])).size;
  }
  const say = (what, seen, got) => seen > got && out.push([what, `${seen} in the code, ${got} in this catalogue`]);
  say('Endpoints', c.ep, o.endpoints.length); say('Listeners', c.ls, o.seen.listens); say('Events sent', c.ev, o.seen.sends); say('Tables', c.tb, Object.keys(o.tables).length);
  if (o.callsNotRead) out.push(['Calls whose address is built while the program runs', String(o.callsNotRead)]);
  // An annotation of the team's own that looks like an event, a report or an access rule. Someone has to say what it means.
  const known = new Set([...cat.events, ...cat.reports].map((x) => x.annotation).concat(cat.access, 'EventListener', 'EntityListeners')), odd = new Map();
  for (const f of o.code) for (const m of text(f).matchAll(/^\s*@(\w*(?:Event|Emit|Publish|Topic|Message|Report|Permi|Allow|Authoriz)\w*)\s*\(/gm)) if (!known.has(m[1]) && !ACCESS.includes(m[1]) && !/^(PostAuthorize|MessageMapping|JsonPermi)/.test(m[1])) odd.set(m[1], (odd.get(m[1]) || 0) + 1);
  for (const [a, n] of odd) if (n > 1) out.push([`Annotation @${a} is not known. If it marks events, reports or access, add it to "catalog" in .ctx/config.json`, String(n)]);
  if (o.sqlAside) out.push(['SQL files in folders for samples, backups or old versions: not used for the tables', String(o.sqlAside)]);
  if (o.sqlNotRead) out.push(['Database statements not understood', String(o.sqlNotRead)]);
  return out;
}
