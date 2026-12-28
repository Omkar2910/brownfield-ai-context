// The pages beside application, API, events, data and settings: screens, security, operations, tests and problems in the code.
// Only what the files show. A finding is a place to look at, not a verdict.
import path from 'node:path';
import { isTest as testFile, isCode } from './repo.mjs';

const isTest = testFile, uniq = (a, key = JSON.stringify) => [...new Map(a.map((x) => [key(x), x])).values()];
const B = path.posix, base = (f) => B.basename(f), noTalk = (s) => s.replace(/\/\*[\s\S]*?\*\//g, (m) => m.replace(/[^\n]/g, ' ')).replace(/(^|[^:"'])\/\/.*$/gm, (m, a) => a + ' '.repeat(m.length - a.length));
const lineOf = (s, i) => s.slice(0, i).split('\n').length;

export function more(o, cfg, text) {
  return { ...screens(o, text), security: security(o, text), ops: operations(o, text), tests: tests(o, cfg, text), problems: problems(o, cfg, text), boundaries: boundaries(o) };
}

// ---------- screens ----------
// Reads a list of route objects: [{ path: 'a', component: A, children: [...] }]. Nested lists and objects are kept as text.
function objects(s, i) {
  const out = []; let d = 0, q = '', from = -1;
  for (; i < s.length; i++) {
    const c = s[i]; if (q) { if (c === '\\') i++; else if (c === q) q = ''; continue; } if (c === "'" || c === '"' || c === '`') { q = c; continue; }
    if ('[{('.includes(c)) { d++; if (c === '{' && d === 2) from = i; } else if (']})'.includes(c)) { d--; if (c === '}' && d === 1 && from >= 0) { out.push([from, s.slice(from, i + 1)]); from = -1; } if (!d) break; }
  }
  return out;
}
function props(s) { // top-level keys of one object
  const out = {}; let d = 0, q = '', key = '', at = 1;
  const close = (i) => { if (key) out[key] = s.slice(at, i).trim(); key = ''; at = i + 1; };
  for (let i = 0; i < s.length; i++) {
    const c = s[i]; if (q) { if (c === '\\') i++; else if (c === q) q = ''; continue; } if (c === "'" || c === '"' || c === '`') { q = c; continue; }
    if ('[{('.includes(c)) d++; else if (']})'.includes(c)) { d--; if (!d) { close(i); break; } } else if (d === 1 && c === ',') close(i); else if (d === 1 && c === ':' && !key) { key = s.slice(at, i).trim().replace(/^['"]|['"]$/g, ''); at = i + 1; }
  }
  return out;
}
const quoted = (s = '') => (s.match(/^['"`]([^'"`]*)['"`]/) || [])[1];
function screens(o, text) {
  const web = o.code.filter((f) => /\.(ts|tsx|js|jsx|mjs|vue)$/.test(f)), out = [], cls = new Map(); for (const f of web) for (const d of o.ix.files[f]?.decl || []) if (!cls.has(d)) cls.set(d, f);
  const lists = new Map(); // file -> route lists in it
  for (const f of web) {
    const s = text(f); if (!/\bpath\b/.test(s) || !/Routes?\b|createBrowserRouter|createRouter|useRoutes/.test(s)) continue; const c = noTalk(s), found = [];
    for (const m of c.matchAll(/(?:\bRoutes\s*=\s*|\broutes\s*(?::\s*[\w<>[\]]+)?\s*[=:]\s*|for(?:Root|Child)\s*\(\s*|createBrowserRouter\s*\(\s*|useRoutes\s*\(\s*)(?=\[)/g)) found.push(m.index + m[0].length);
    if (found.length) lists.set(f, { c, found });
  }
  const seen = new Set(), used = new Set();
  const target = (from, p) => { const b = p.replace(/#.*$/, ''); return [...(o.ix.uses.get(from) || [])].find((x) => x.replace(/\.\w+$/, '').endsWith(b.replace(/^[./]+/, ''))) || web.find((x) => x.replace(/\.\w+$/, '') === B.normalize(B.join(B.dirname(from), b))); };
  const listOf = (f) => (lists.has(f) ? f : [...(o.ix.uses.get(f) || [])].find((x) => lists.has(x) && /rout/i.test(x)) || [...(o.ix.uses.get(f) || [])].find((x) => lists.has(x)));
  // An address kept in a constant: paths.auth.login.path, with `export const paths = { auth: { login: { path: '/login' } } }`.
  const constant = (e) => { const [a, ...rest] = e.split('.'); for (const f of web) { const m = text(f).match(new RegExp(`\\bconst\\s+${a}\\b[^=\\n]*=\\s*(?=[{'"\`])`)); if (!m) continue; let v = text(f).slice(m.index + m[0].length); for (const k of rest) v = v?.startsWith('{') ? props(noTalk(v))[k] : undefined; if (quoted(v) !== undefined) return quoted(v); } return null; };
  const walk = (f, items, at, need, depth) => {
    for (const [, src] of items) {
      const p = props(src), own = quoted(p.path) ?? (/^[\w.]+$/.test(p.path || '') ? constant(p.path) ?? `{${p.path}}` : p.index ? '' : null); if (own === null && !p.children && !p.element && !p.component) continue;
      const full = `/${[at, own || ''].join('/').split('/').filter(Boolean).join('/')}`, perm = [...(p.data || p.meta || '').matchAll(/(?:permission|role|access|authorit)\w*\s*:\s*(\{[^}]*\}|\[[^\]]*\]|['"][^'"]*['"])/gi)].map((m) => [...m[1].matchAll(/['"]([^'"]+)['"]/g)].map((x) => x[1]).join(' ')).join(', ');
      const tags = [...(p.element || p.component || '').matchAll(/<\s*([A-Z]\w*)/g)].map((m) => m[1]), WRAP = /Protect|Require|Private|Guard|Auth(?:enticated)?(?:Route)?$|Provider$|Suspense|Boundary/;
      const guards = [p.canActivate, p.canActivateChild, p.canMatch, p.canLoad, p.beforeEnter].filter(Boolean).join(' ').match(/\b[A-Za-z]\w*(?:Guard|guard|Auth\w*)\b/g) || [], doors = tags.filter((t) => /Protect|Require|Private|Guard|Auth/.test(t) && tags.length > 1), who = uniq([...need, perm, ...guards, ...doors].filter(Boolean));
      const comp = (p.component || '').match(/^\w+$/)?.[0] || tags.find((t) => !WRAP.test(t)) || (p.loadComponent || p.component || '').match(/=>\s*\w+\.(\w+)/)?.[1] || (p.component || p.loadComponent || p.lazy || '').match(/import\(\s*['"]([^'"]+)/)?.[1]?.split('/').pop().replace(/\.\w+$/, '');
      const mod = (p.lazy || '').match(/import\(\s*['"]([^'"]+)/)?.[1], modFile = mod && target(f, mod); if (comp) out.push({ path: full, comp, ...(modFile ? { file: modFile } : {}), title: quoted((p.data || p.meta || '').match(/\btitle\s*:\s*(['"][^'"]*['"])/)?.[1]) || quoted(p.title) || '', who: who.join(', '), from: f });
      if (p.children) walk(f, objects(p.children, 0), full, who, depth);
      const lazy = (p.loadChildren || '').match(/['"]([^'"]+)['"]/)?.[1], to = lazy && target(f, lazy), l = to && listOf(to);
      if (l && depth < 8 && !seen.has(`${full}|${l}`)) { seen.add(`${full}|${l}`); used.add(l); for (const i of lists.get(l).found) walk(l, objects(lists.get(l).c, i), full, who, depth + 1); }
    }
  };
  // Start with the lists that no other list loads. What is left over then is a list the scripts could not place.
  const lazyOnly = new Set(); for (const [f, l] of lists) for (const m of l.c.matchAll(/loadChildren[^'"]*['"]([^'"]+)['"]/g)) { const t = target(f, m[1]), x = t && listOf(t); if (x && x !== f) lazyOnly.add(x); }
  // A list that a feature module brings in without a path of its own keeps its own paths.
  for (const f of lists.keys()) if (!lazyOnly.has(f)) { used.add(f); for (const i of lists.get(f).found) walk(f, objects(lists.get(f).c, i), '', [], 0); }
  for (const f of web) for (const m of text(f).matchAll(/<Route\b[^>]*?\bpath=["'{]+([^"'}]+)["'}]+[^>]*?(?:element|component)=\{\s*<?\s*([A-Z]\w*)/g)) out.push({ path: m[1].startsWith('/') ? m[1] : `/${m[1]}`, comp: m[2], title: '', who: '', from: f });
  for (const f of web) for (const m of text(f).matchAll(/\.(?:state|when)\(\s*['"]([^'"]+)['"]\s*,\s*(\{[\s\S]{0,600}?\n?\s*\})\s*\)/g)) { const p = props(m[2]); if (p.controller || p.templateUrl || p.component) out.push({ path: quoted(p.url) || m[1], comp: quoted(p.controller) || quoted(p.component) || base(quoted(p.templateUrl) || ''), title: quoted(p.title) || '', who: '', from: f }); }
  const next = o.main.filter((x) => /(?:^|\/)next\.config\.\w+$/.test(x)).map((x) => x.slice(0, -base(x).length)), inNext = (f) => { const d = next.filter((x) => f.startsWith(x)).sort((a, b) => b.length - a.length)[0]; return d === undefined ? '' : f.slice(d.length); };
  for (const f of o.main) { let m; if ((m = inNext(f).match(/^(?:src\/)?pages\/((?!api\/|_)[\w/[\].-]+)\.(?:tsx|jsx)$/))) out.push({ path: `/${m[1].replace(/\/?index$/, '')}`, comp: base(f), title: '', who: '', from: f, file: f }); if ((m = (inNext(f) || f).match(/(?:^|\/)(?:src\/)?app\/((?:[\w[\]().-]+\/)*)page\.(?:tsx|jsx)$/))) out.push({ path: `/${m[1].replace(/\([^)]*\)\//g, '').replace(/\/$/, '')}`, comp: base(f), title: '', who: '', from: f, file: f }); if ((m = f.match(/(?:^|\/)Views\/(?!Shared\/)(\w+)\/([A-Z]\w*)\.cshtml$/))) out.push({ path: `/${m[1]}/${m[2]}`, comp: base(f), title: '', who: '', from: f, file: f }); if ((m = f.match(/(?:^|\/)Pages\/((?:\w+\/)*[A-Z]\w*)\.cshtml$/)) && !/^_/.test(base(f))) out.push({ path: `/${m[1]}`, comp: base(f), title: '', who: '', from: f, file: f }); }
  // What a screen calls: from its own file and the parts it is made of, through services and through a store.
  const fnCalls = new Map(); for (const c of o.calls) if (c.fn) (fnCalls.get(c.file) || fnCalls.set(c.file, []).get(c.file)).push(c);
  const uses = (f) => [...(o.ix.uses.get(f) || [])], names = (s) => new Set([...s.matchAll(/[.\s](\w+)\s*\(/g)].map((m) => m[1])), through = (s, files) => { const n = names(s); return files.flatMap((u) => (fnCalls.get(u) || []).filter((c) => n.has(c.fn))); };
  // Where a name comes from: import { UPDATE } from './customer.actions', import * as actions from '...'
  const imports = (f) => { const m = new Map(); for (const x of text(f).matchAll(/import\s+(?:\*\s+as\s+(\w+)|\{([^}]*)\})\s*from\s*['"]([^'"]+)['"]/g)) { const to = uses(f).find((u) => u.replace(/(\/index)?\.\w+$/, '').endsWith(x[3].replace(/^[./]+/, '').replace(/\/index$/, ''))); if (to) for (const n of x[1] ? [x[1]] : x[2].split(',').map((y) => y.trim().split(/\s+as\s+/).pop())) if (n) m.set(n, to); } return m; };
  const effects = new Map(); // action file#NAME -> the calls it leads to
  for (const f of web) { const s = text(f), at = [...s.matchAll(/\bofType\s*(?:<[^>]*>)?\(([^)]*)\)/g)]; if (!at.length) continue; const im = imports(f), far = uses(f).filter((u) => fnCalls.has(u)); at.forEach((m, i) => { const got = through(s.slice(m.index + m[0].length, at[i + 1]?.index ?? s.length), far); if (got.length) for (const n of m[1].match(/[\w.]+/g) || []) { const [x, y] = n.split('.'), to = im.get(x); if (to) effects.set(`${to}#${y || x}`, [...(effects.get(`${to}#${y || x}`) || []), ...got]); } }); }
  const store = (f) => { const s = text(f), im = imports(f); return [...s.matchAll(/\btype\s*:\s*([\w.]+)|\bdispatch\(\s*(?:new\s+)?([\w.]+)/g)].flatMap((m) => { const [x, y] = (m[1] || m[2] || '').split('.'), to = im.get(x), n = y || x; return to ? effects.get(`${to}#${n}`) || effects.get(`${to}#${text(to).match(new RegExp(`class ${n}\\b[\\s\\S]{0,120}?type\\s*=\\s*(\\w+)`))?.[1]}`) || [] : []; }); };
  const count = (f) => new Set([...(o.ix.usedBy.get(f) || [])].filter((u) => /\.html$|\.[jt]sx$|\.vue$/.test(u))).size, comps = new Set((o.ix.comp || new Map()).values());
  const parts = (f, depth = 0, got = new Set()) => { if (got.has(f)) return got; got.add(f); const html = uses(f).filter((u) => /\.html$/.test(u)); html.forEach((h) => got.add(h)); if (depth < 2) for (const h of [f, ...html]) for (const u of uses(h)) if (comps.has(u) && u !== f && count(u) < 4) parts(u, depth + 1, got); if (/\.[jt]sx$/.test(f) && depth < 4) for (const u of uses(f)) if (/\.[jt]sx?$/.test(u) && !isTest(u) && (o.ix.usedBy.get(u) || new Set()).size < 5) parts(u, depth + 1, got); return got; };
  const calls = (fs) => uniq(fs.flatMap((f) => [...(fnCalls.get(f) || []), ...through(text(f), uses(f).filter((u) => fnCalls.has(u))), ...(/\.html$/.test(f) ? [] : store(f))]).map((c) => `${c.verb} ${c.path}`));
  const rows = uniq(out, (x) => `${x.path} ${x.comp}`).map((x) => { const f = x.file || cls.get(x.comp) || '', all = f ? [...parts(f)] : [], guards = x.who.split(', ').filter((g) => !/^(Protect|Require|Private)/.test(g)).map((g) => cls.get(g)).filter(Boolean); return { ...x, file: f, calls: calls([...all, ...guards]), fields: uniq(all.flatMap((h) => [...text(h).matchAll(/(?<!<partial[^>]*)\b(?:formControlName|controlName|name)=["']([\w.-]{2,40})["']/g)].map((m) => m[1]).filter((n) => !/^(button|submit)$/.test(n)))) }; }).sort((a, b) => (a.path < b.path ? -1 : a.path > b.path ? 1 : 0));
  // Building blocks that several places use. Use one of these before you make a new one.
  const shared = [...o.ix.comp || []].map(([tag, f]) => ({ tag, f, n: new Set([...(o.ix.usedBy.get(f) || [])].filter((u) => !isTest(u) && !/\.module\.\w+$/.test(u) && B.dirname(u) !== B.dirname(f)).map((u) => u.replace(/\.\w+$/, ''))).size })).filter((x) => x.n >= 3 && !isTest(x.f)).sort((a, b) => b.n - a.n || (a.tag < b.tag ? -1 : 1)).slice(0, 40);
  const look = o.main.filter((f) => /\.(s?css|less)$/.test(f) && (text(f).match(/^\s*(--[\w-]+|\$[\w-]+)\s*:/gm) || []).length >= 5).map((f) => [f, (text(f).match(/^\s*(--[\w-]+|\$[\w-]+)\s*:/gm) || []).length]);
  return { screens: rows, shared, look, lostRoutes: [...lists.keys()].filter((f) => !used.has(f)) };
}

// ---------- security ----------
const WEAK = [
  ['Web page text is not escaped', /bypassSecurityTrust\w+|\bdangerouslySetInnerHTML\b|\.innerHTML\s*=|\bv-html=|@Html\.Raw\(/], ['Any website may call this', /@CrossOrigin(?!\s*\()|@CrossOrigin\(\s*(?:origins\s*=\s*)?"\*"|allowedOrigins\(\s*"\*"|AllowAnyOrigin\(\)|Access-Control-Allow-Origin['"]\s*,\s*['"]\*/],
  ['Protection against forged requests is off', /csrf\(\)\s*\.disable\(\)|csrf\(\s*\w+\s*->\s*\w+\.disable|csrf\([^)]*::disable|IgnoreAntiforgeryToken/], ['Old hash or cipher', /getInstance\(\s*"(?:MD5|SHA-?1|DES|RC4)[/"]|\bMD5\.Create|\bSHA1\.Create|createHash\(\s*['"](?:md5|sha1)['"]|hashlib\.(?:md5|sha1)\(/],
  ['Database statement put together from text', /(?:createQuery|createNativeQuery|prepareStatement|executeQuery|execute|query|FromSqlRaw|ExecuteSqlRaw)\(\s*(?:"[^"\n]*(?:select|insert|update|delete)[^"\n]*"\s*\+\s*[a-z]|\$"[^"\n]*\{|`[^`\n]*\$\{)/i], ['Certificate check is switched off', /rejectUnauthorized\s*:\s*false|TrustAllCerts|NoopHostnameVerifier|ServerCertificateCustomValidationCallback\s*=|verify\s*=\s*False/],
  ['Text is run as code', /(?<![\w.])eval\(|new Function\(|ObjectInputStream\(|BinaryFormatter|yaml\.load\((?![^)]*Safe)|pickle\.loads?\(/],
];
const KEYED = /\b\w*(?:passw(?:or)?d|secret|api_?key|access_?key|private_?key|auth_?token)\w*\s*[:=]\s*["'](?!\s*["'])(?![<${*%])([^"'\s]{8,})["']/i;
function security(o, text) {
  const by = new Map(); for (const e of o.endpoints) if (e.access) (by.get(e.access) || by.set(e.access, []).get(e.access)).push(`${e.verb} ${e.path}`);
  const setup = [], weak = [], keys = [];
  for (const f of o.main) {
    if (!isCode(f) && !/\.(ya?ml|properties|json|xml)$/.test(f)) continue; const s = text(f); if (s.length > 600_000) continue;
    if (isCode(f) && /\.(java|kt|cs|ts|js|py|scala)$/.test(f)) {
      if (/WebSecurityConfigurerAdapter|SecurityFilterChain|@EnableWebSecurity|\bHttpSecurity\b|AddAuthentication\(|UseAuthorization\(|AddJwtBearer|passport\.use|HTTP_INTERCEPTORS|OAuth2|ResourceServerConfigurer|implements CanActivate|CanActivateFn|OncePerRequestFilter|HandlerInterceptor\b|extends AbstractAuthenticationProcessingFilter/.test(s)) setup.push([(o.ix.files[f]?.decl || [])[0] || base(f), uniq([...s.matchAll(/\b(WebSecurityConfigurerAdapter|SecurityFilterChain|AddJwtBearer|AddAuthentication|OAuth2\w*|CanActivate|OncePerRequestFilter|HandlerInterceptor|HTTP_INTERCEPTORS|ResourceServerConfigurer|UseAuthorization)\b/g)].map((m) => m[1])).slice(0, 4).join(', '), uniq([...s.matchAll(/(?:antMatchers|requestMatchers|mvcMatchers)\(([^)]*)\)\s*\.\s*(\w+)\(([^)]*)\)/g)].map((m) => `${m[1].replace(/["\s]/g, '')} ${m[2]}${m[3] ? ` ${m[3].replace(/"/g, '')}` : ''}`)).slice(0, 8).join('; '), f]);
      const l = noTalk(s).split('\n'); l.forEach((x, i) => { if (x.length > 600) return; const w = WEAK.find(([, re]) => re.test(x)); if (w) weak.push([w[0], `${f}:${i + 1}`]); });
    }
    if (!/(^|\/)(package-lock|i18n|locales?|translations?|lang)\b|messages[\w-]*\.(properties|json)$/i.test(f)) s.split('\n').forEach((x, i) => { const m = x.length < 400 && x.match(KEYED); if (m && !/example|changeme|placeholder|your[-_ ]|\bxxx|test|dummy|\.(get|read)|^[a-z]+([._-][a-z]+)+$|^[A-Za-z]+$/i.test(m[1])) keys.push([(x.match(/([\w.-]+)["']?\s*[:=]\s*["']/) || [, ''])[1], `${f}:${i + 1}`]); });
  }
  const signIn = [['Spring Security', /spring-(?:boot-starter-|cloud-starter-)?security/], ['OAuth 2 or OpenID Connect', /oauth2|openid|oidc|OpenIdConnect/i], ['Keycloak', /keycloak/i], ['JSON Web Tokens', /jjwt|jsonwebtoken|java-jwt|JwtBearer|jose\b|pyjwt/i], ['Microsoft Entra ID', /msal|azure-ad|Microsoft\.Identity/i], ['SAML', /saml/i], ['Auth0 or Okta', /auth0|okta/i], ['LDAP', /ldap/i]].map(([n, re]) => [n, o.libs.filter((x) => re.test(x[0])).map((x) => x[0]).slice(0, 4).join(', ')]).filter((x) => x[1]);
  return { by: [...by].sort((a, b) => b[1].length - a[1].length), open: o.endpoints.filter((e) => !e.access), setup, weak: weak.slice(0, 80), more: Math.max(0, weak.length - 80), keys, signIn, secretSettings: o.config.filter(([, v]) => v === '(hidden)').map(([k, , f]) => [k, f]) };
}

// ---------- operations ----------
function operations(o, text) {
  const out = { containers: [], deploy: [], pipelines: [], jobs: [], health: [], logs: [], runbooks: [], envs: [], start: [] }, any = o.all.filter((f) => !f.startsWith('.ctx/')); // also the files in hidden folders
  for (const f of any) {
    const b = base(f);
    if (/^(.+\.)?Dockerfile(\..+)?$/.test(b)) { const s = text(f), cmd = (s.match(/^(?:ENTRYPOINT|CMD)\s+(.+)$/gm) || []).pop() || ''; out.containers.push([f, [...s.matchAll(/^FROM\s+(\S+)/gm)].pop()?.[1] || '', [...s.matchAll(/^EXPOSE\s+(.+)$/gm)].map((m) => m[1].trim()).join(', '), cmd.replace(/^(?:ENTRYPOINT|CMD)\s+/, '').slice(0, 120)]); }
    if (/\.ya?ml$/.test(b) && !/^(application|bootstrap)/.test(b)) {
      const s = text(f); if (/^(docker-)?compose[\w.-]*\.ya?ml$/.test(b)) { const body = s.slice(Math.max(0, s.search(/^services:/m))), names = [...body.matchAll(/^ {2}([\w.-]+):\s*$/gm)].map((m) => m[1]); if (names.length) out.deploy.push(['Compose', names.slice(0, 20).join(', '), uniq([...body.matchAll(/^\s+image:\s*(\S+)/gm)].map((m) => m[1])).slice(0, 8).join(', '), f]); }
      else if (/^\s*apiVersion:/m.test(s) && /^kind:/m.test(s)) for (const d of s.split(/^---\s*$/m)) { const k = d.match(/^kind:\s*(\S+)/m)?.[1]; if (k) out.deploy.push([`Kubernetes ${k}`, d.match(/^metadata:\s*\n(?:\s+.*\n)*?\s+name:\s*(\S+)/m)?.[1] || '', [uniq([...d.matchAll(/^\s+-?\s*image:\s*(\S+)/gm)].map((m) => m[1])).join(', '), d.match(/^\s+replicas:\s*(\S+)/m) ? `${d.match(/^\s+replicas:\s*(\S+)/m)[1]} copies` : '', d.match(/^\s+schedule:\s*(.+)$/m)?.[1] || ''].filter(Boolean).join('; '), f]); }
      if (/(^|\/)\.github\/workflows\/|azure-pipelines|(^|\/)\.(azuredevops|pipelines|azure)\/|\.gitlab-ci|\.travis|bitbucket-pipelines|(^|\/)\.circleci\//.test(f) && b !== 'context.yml' && b !== 'azure-pipelines.context.yml') out.pipelines.push([f, uniq([...(s.match(/^(?:on|trigger|pr|schedules):[\s\S]*?(?=^\S)/gm) || []).join('\n').matchAll(/\b(push|pull_request|schedule|workflow_dispatch|main|master|develop|release\S*|none)\b/g)].map((m) => m[1])).join(', '), uniq([...s.matchAll(/^\s*-?\s*(?:displayName|name):\s*['"]?([^'"\n#]+)/gm)].map((m) => m[1].trim())).slice(0, 12).join(', ')]);
    }
    if (b === 'Jenkinsfile') out.pipelines.push([f, '', uniq([...text(f).matchAll(/stage\(\s*['"]([^'"]+)/g)].map((m) => m[1])).join(', ')]);
    if (b === 'Chart.yaml') out.deploy.push(['Helm chart', (text(f).match(/^name:\s*(\S+)/m) || [])[1] || '', '', f]);
    if (/\.(tf|bicep)$/.test(b)) { const n = [...text(f).matchAll(/^\s*resource\s+"?([\w@/.-]+)"?\s+["']?([\w-]+)/gm)]; if (n.length) out.deploy.push([/tf$/.test(b) ? 'Terraform' : 'Bicep', n.map((m) => m[2]).slice(0, 10).join(', '), uniq(n.map((m) => m[1])).slice(0, 10).join(', '), f]); }
    if (/\.(md|adoc|rst|txt)$/i.test(b) && /run-?book|operations?\b|troubleshoot|on-?call|incident|deploy/i.test(b)) out.runbooks.push([f, (text(f).match(/^#\s+(.+)$/m) || [])[1] || '']);
    if (/^(logback[\w-]*|log4j2?[\w-]*|nlog)\.(xml|properties|config)$/i.test(b)) out.logs.push(['Settings file', uniq([...text(f).matchAll(/class="[\w.]*\.(\w+Appender)"/g)].map((m) => m[1])).join(', '), f]);
  }
  for (const f of o.code) {
    const s = noTalk(text(f)), c = (o.ix.files[f]?.decl || [])[0] || base(f);
    for (const m of s.matchAll(/@Scheduled\s*\(([^)]*)\)|\bRecurringJob\.AddOrUpdate\w*(?:<\w+>)?\(([^;]{0,160})|\bcron\.schedule\(\s*(['"][^'"]+['"])|@Cron\(([^)]*)\)/g)) out.jobs.push([c, (m[1] || m[2] || m[3] || m[4] || '').replace(/\s+/g, ' ').trim().slice(0, 90), f]);
    if (/\b(HealthIndicator|MapHealthChecks|AddHealthChecks|MeterRegistry|@Timed|prom-client|opentelemetry|ActivitySource)\b/i.test(s)) out.health.push([c, uniq([...s.matchAll(/\b(HealthIndicator|MapHealthChecks|AddHealthChecks|MeterRegistry|Timed|prom-client|opentelemetry|ActivitySource)\b/gi)].map((m) => m[1])).join(', '), f]);
    if (/\bMDC\.put\(|correlation-?_?id/i.test(s)) out.logs.push(['Id that connects log lines', uniq([...s.matchAll(/MDC\.put\(\s*"?([\w.-]+)/g)].map((m) => m[1])).join(', '), f]);
  }
  for (const e of o.endpoints) if (/\/(health|healthz|ready|readiness|live|liveness|metrics|actuator)\b/i.test(e.path)) out.health.push([`${e.verb} ${e.path}`, 'endpoint', e.file]);
  for (const l of o.libs) if (/actuator|micrometer|prometheus|opentelemetry|applicationinsights|serilog|sleuth|newrelic|datadog|sentry/i.test(l[0])) out.health.push([l[0], 'library', l[2]]);
  // The same setting in the files of several environments: only what differs.
  const env = (f) => (base(f).match(/^(?:application|bootstrap|appsettings|environment|config|values)[-.]([\w-]+)\.(?:ya?ml|properties|json|ts)$/) || base(f).match(/^\.env\.([\w-]+)$/) || [])[1] || (/^(application|bootstrap|appsettings|environment|config|values)\.\w+$/.test(base(f)) || base(f) === '.env' ? 'default' : null);
  const set = new Map(), names = new Set(); for (const [k, v, f] of o.config) { const e = env(f); if (!e) continue; names.add(e); const key = `${B.dirname(f)}|${k}`; (set.get(key) || set.set(key, { k, v: {} }).get(key)).v[e] = v; }
  out.envNames = [...names].sort((a, b) => (a === 'default' ? -1 : b === 'default' ? 1 : a < b ? -1 : 1)); if (names.size > 1) out.envs = [...set.values()].filter((x) => Object.keys(x.v).some((e) => e !== 'default') && new Set(Object.values(x.v)).size + (Object.keys(x.v).length < names.size ? 1 : 0) > 1).map((x) => [x.k, ...out.envNames.map((e) => x.v[e] ?? '')]).sort((a, b) => (a[0] < b[0] ? -1 : 1));
  for (const f of o.main.filter((x) => x === 'package.json')) try { for (const [k, v] of Object.entries(JSON.parse(text(f)).scripts || {})) if (/^(start|serve|dev|build|test|lint|e2e)/.test(k)) out.start.push([`npm run ${k}`, v, f]); } catch { /* not valid JSON */ }
  for (const [k, v, f] of o.config) if (/^(server\.port|PORT|port)$/.test(k)) out.start.push([`Port ${v}`, k, f]);
  out.health = uniq(out.health); out.jobs = uniq(out.jobs); return out;
}

// ---------- tests ----------
const TESTKIND = (f, s) => (/(^|\/)(e2e|playwright|cypress|selenium)\//i.test(f) || /from ['"](@playwright\/test|cypress|protractor)/.test(s) ? 'through the screen' : /(^|\/)(integration-?tests?|component-test|it)\//i.test(f) || /IT\.\w+$|@SpringBootTest|WebApplicationFactory|Testcontainers|@DataJpaTest/.test(s + base(f)) ? 'with a running part (database, server, others)' : 'one class or function');
function tests(o, cfg, text) {
  const isTest = (f) => testFile(f) || /(^|\/)component-tests?\//.test(f), files = o.all.filter((f) => isTest(f) && isCode(f)), cases = (s) => (s.match(/@(?:Test|ParameterizedTest)\b|\[(?:Fact|Theory|Test|TestMethod)\b|^\s*(?:it|test)(?:\.each\([^)]*\))?\s*\(|^\s*(?:async\s+)?def test_/gm) || []).length;
  const frames = [['JUnit 5', /org\.junit\.jupiter/], ['JUnit 4', /import org\.junit\.(?!jupiter)/], ['Mockito', /org\.mockito/], ['TestNG', /org\.testng/], ['Spring test', /springframework\.(boot\.)?test/], ['Testcontainers', /testcontainers/i], ['xUnit', /using Xunit/], ['NUnit', /using NUnit/], ['MSTest', /TestMethod/], ['Playwright', /@playwright\/test/], ['Cypress', /\bcy\./], ['Vitest', /from ['"]vitest['"]/], ['Angular TestBed', /TestBed/], ['Testing Library', /@testing-library/], ['pytest', /import pytest/]];
  const kinds = new Map(), off = [], used = new Map();
  for (const f of files) { const s = text(f), n = cases(s); if (!n) continue; const k = TESTKIND(f, s), x = kinds.get(k) || kinds.set(k, { files: 0, cases: 0, eg: f, fr: new Set() }).get(k); x.files++; x.cases += n; for (const [a, re] of frames) if (re.test(s)) x.fr.add(a); s.split('\n').forEach((l, i) => { if (/@(?:Disabled|Ignore)\b|\b(?:it|test|describe)\.(?:skip|only)\(|\b(?:xit|xdescribe|fit|fdescribe)\(|pytest\.mark\.skip|\[Fact\(Skip|\[Ignore/.test(l)) off.push([`${f}:${i + 1}`, l.trim().slice(0, 100)]); }); }
  // A test belongs to a class when it has its name or uses it directly.
  const stem = (f) => base(f).replace(/\.(spec|test)?\.?\w+$/, '').replace(/(Tests?|IT|Spec|Impl)$/, '').toLowerCase(), named = new Set(files.map(stem)), direct = (f) => named.has(stem(f)) || named.has(base(f).replace(/\.\w+$/, '').toLowerCase()), via = (f) => [...(o.ix.usedBy.get(f) || [])].some(isTest), worth = o.classes.filter((c) => ['controller', 'service', 'command handler', 'listener', 'job', 'repository', 'screen', 'guard', 'state'].includes(c.kind));
  const blocks = o.groups.map((g) => { const w = worth.filter((c) => g.files.includes(c.file)); return [g.name, w.length, w.filter((c) => direct(c.file)).length, w.filter((c) => !direct(c.file) && via(c.file)).length]; }).filter((x) => x[1]);
  const big = worth.filter((c) => !direct(c.file) && !via(c.file)).map((c) => [c.name, c.kind, text(c.file).split('\n').length, (o.ix.usedBy.get(c.file) || new Set()).size, c.file]).filter((x) => x[2] > 60).sort((a, b) => b[2] - a[2]).slice(0, 25);
  const cover = o.all.filter((f) => /jacoco|coverlet|\.nycrc|karma\.conf|jest\.config|vitest\.config|sonar-project/i.test(base(f)) || (/\.(gradle|xml|csproj)$/.test(f) && /jacoco|coverlet/i.test(text(f)))).slice(0, 8);
  const data = o.all.filter((f) => /(^|\/)(test-?data|fixtures?|__fixtures__|mocks?)\//i.test(f) || (isTest(f) && /(Fixture|TestData|Builder|Generator|Factory|Mother|Stub|Fake)\w*\.\w+$/.test(f))).map((f) => (/(^|\/)(test-?data|fixtures?|__fixtures__|mocks?)\//i.test(f) ? `${f.replace(/^(.*?(?:test-?data|fixtures?|__fixtures__|mocks?))\/.*$/i, '$1')}/` : f));
  return { files, kinds: [...kinds].map(([k, x]) => [k, x.files, x.cases, [...x.fr].join(', '), x.eg]), off: off.slice(0, 40), blocks, big, cover, data: uniq(data).slice(0, 25), commands: [...cfg.checks.map((c) => [c.name, c.run, c.when === 'full' ? 'only with --full' : 'with each change']), ...cfg.tests.map((t) => [`tests ${t.match}`, t.run, 'the tests that belong to a change'])], worth: worth.length, covered: worth.filter((c) => direct(c.file) || via(c.file)).length };
}

// ---------- boundaries ----------
const LAYER = { controller: 'entry', listener: 'entry', job: 'entry', screen: 'screens', state: 'state', service: 'logic', 'command handler': 'logic', repository: 'storage', entity: 'storage' }, ORDER = ['screens', 'state', 'entry', 'logic', 'storage'];
function boundaries(o) {
  const kind = new Map(o.classes.map((c) => [c.file, LAYER[c.kind]])), name = new Map(o.classes.map((c) => [c.file, c.name])), m = new Map(), skip = [];
  for (const [f, a] of kind) if (a) for (const t of o.ix.uses.get(f) || []) { const b = kind.get(t); if (!b || a === b) continue; m.set(`${a}|${b}`, (m.get(`${a}|${b}`) || 0) + 1); const x = o.classes.find((c) => c.file === t); if ((a === 'entry' && x.kind === 'repository' && [...kind.values()].includes('logic')) || (ORDER.indexOf(b) < ORDER.indexOf(a) && ['entry', 'screens'].includes(b))) skip.push([name.get(f), a, name.get(t), b, f]); }
  return { links: [...m].map(([k, n]) => [...k.split('|'), n]).sort((a, b) => ORDER.indexOf(a[0]) - ORDER.indexOf(b[0]) || b[2] - a[2]), skip };
}

// ---------- problems ----------
// Last day of free support, from the projects' own release pages. Printed as a date, so the page stays the same until the version changes.
const SUPPORT = { // from endoflife.date, December 2026
  'Spring Boot': [['1.5', '2019-08-06'], ['1.', '2019-08-06'], ['2.0', '2019-03-01'], ['2.1', '2019-10-30'], ['2.2', '2020-10-16'], ['2.3', '2021-05-20'], ['2.4', '2021-11-18'], ['2.5', '2022-05-19'], ['2.6', '2022-11-24'], ['2.7', '2023-06-30'], ['3.0', '2023-12-31'], ['3.1', '2024-06-30'], ['3.2', '2024-12-31'], ['3.3', '2025-06-30'], ['3.4', '2025-12-31'], ['3.5', '2026-06-30'], ['4.0', '2026-12-31'], ['4.1', '2027-07-31'], ['4.2', '2027-12-31']],
  Angular: [['2', 'before 2021-08'], ['4', 'before 2021-08'], ['5', 'before 2021-08'], ['6', 'before 2021-08'], ['7', 'before 2021-08'], ['8', 'before 2021-08'], ['9', '2021-08-06'], ['10', '2021-12-24'], ['11', '2022-05-11'], ['12', '2022-11-12'], ['13', '2023-05-04'], ['14', '2023-11-18'], ['15', '2024-05-18'], ['16', '2024-11-08'], ['17', '2025-05-15'], ['18', '2025-11-21'], ['19', '2026-05-19'], ['20', '2026-11-28'], ['21', '2027-06-30'], ['22', '2028-06-30']],
  Node: [['6', '2019-04-30'], ['8', '2019-12-31'], ['10', '2021-04-30'], ['12', '2022-04-30'], ['14', '2023-04-30'], ['16', '2023-09-11'], ['18', '2025-04-30'], ['20', '2026-04-30'], ['22', '2027-04-30'], ['24', '2028-04-30'], ['26', '2029-04-30']],
  '.NET': [['netcoreapp2.1', '2021-08-21'], ['netcoreapp3.1', '2022-12-13'], ['net5', '2022-05-10'], ['net6', '2024-11-12'], ['net7', '2024-05-14'], ['net8', '2026-11-10'], ['net9', '2026-11-10'], ['net10', '2028-11-14'], ['net11', '2028-11-14']],
  Python: [['2.7', '2020-01-01'], ['3.6', '2021-12-23'], ['3.7', '2023-06-27'], ['3.8', '2024-10-07'], ['3.9', '2025-10-31'], ['3.10', '2026-10-01'], ['3.11', '2027-10-31'], ['3.12', '2028-10-31'], ['3.13', '2029-10-31'], ['3.14', '2030-10-31']], Vue: [['2', '2023-12-31']],
};
const WAYS = [ // two ways for the same thing in one repository
  ['Dates in the browser', [['moment', /from ['"]moment['"]|require\(['"]moment/], ['date-fns', /from ['"]date-fns/], ['dayjs', /from ['"]dayjs/], ['luxon', /from ['"]luxon/]]], ['HTTP client (Java)', [['RestTemplate', /\bRestTemplate\b/], ['WebClient', /\bWebClient\b/], ['Feign', /@FeignClient/], ['OkHttp', /okhttp3/], ['RestClient', /\bRestClient\b/]]],
  ['HTTP client (web)', [['axios', /from ['"]axios/], ['fetch', /\b(?:return|await|=)\s*fetch\(|\bfetch\([^)]*\)\s*\.then/], ['Angular HttpClient', /@angular\/common\/http/], ['old Angular Http', /from ['"]@angular\/http['"]/]]], ['Passing in dependencies (Java)', [['@Autowired on a field', /@Autowired\s*\n?\s*(?:private|protected)\s+[^(]*;/], ['constructor', /@Autowired\s*\n?\s*(?:public\s+)?\w+\s*\(|@RequiredArgsConstructor/]]],
  ['JSON (Java)', [['Gson', /com\.google\.gson/], ['Jackson', /com\.fasterxml\.jackson|tools\.jackson/]]], ['Dates (Java)', [['java.util.Date', /import java\.util\.(Date|Calendar)/], ['java.time', /import java\.time/], ['Joda', /org\.joda\.time/]]], ['Forms (Angular)', [['FormGroup', /\bFormGroup\b/], ['ngModel', /\[\(ngModel\)\]/]]], ['React components', [['class', /extends (?:React\.)?(?:Pure)?Component\b/], ['function', /\buse(?:State|Effect)\(/]]], ['JSON (.NET)', [['Newtonsoft', /Newtonsoft\.Json/], ['System.Text.Json', /System\.Text\.Json/]]], ['Test library (Java)', [['JUnit 4', /import org\.junit\.(?!jupiter)/], ['JUnit 5', /org\.junit\.jupiter/]]], ['Database access (.NET)', [['Entity Framework', /EntityFrameworkCore/], ['Dapper', /using Dapper/], ['SqlCommand', /\bSqlCommand\b/]]],
];
function problems(o, cfg, text) {
  const support = o.stack.map(([what, v, f]) => { const n = what === '.NET' ? v.split(';')[0].toLowerCase() : v.replace(/^[^\d]*/, ''), hit = (SUPPORT[what] || []).find(([p]) => (p.endsWith('.') ? n.startsWith(p) : n === p || n.startsWith(`${p}.`))); return hit && [what, v, hit[1], f]; }).filter(Boolean);
  if (o.libs.some((l) => l[0] === 'angular')) support.push(['AngularJS', o.libs.find((l) => l[0] === 'angular')[1], '2021-12-31', 'package.json']);
  const src = o.code.filter((f) => !isTest(f)), big = src.map((f) => [f, text(f).split('\n').length]).filter((x) => x[1] > 400).sort((a, b) => b[1] - a[1]).slice(0, 15).map(([f, n]) => [f, n, (o.ix.usedBy.get(f) || new Set()).size]);
  const silent = []; for (const f of src) { const s = noTalk(text(f)); for (const m of s.matchAll(/\bcatch\s*(?:\([^)]*\))?\s*\{\s*\}|\bexcept[^\n:]*:\s*\n\s*pass\b/g)) silent.push([`${f}:${lineOf(s, m.index)}`]); }
  const ways = WAYS.map(([what, l]) => [what, l.map(([n, re]) => [n, (/Test library/.test(what) ? o.all : /ngModel/.test(re.source) ? o.main.filter((f) => /\.(html|ts)$/.test(f)) : src).filter((f) => isCode(f) && re.test(text(f)))]).filter((x) => x[1].length)]).filter((x) => x[1].length > 1).map(([what, l]) => [what, l.sort((a, b) => b[1].length - a[1].length).map(([n, fs]) => `${n}: ${fs.length} files`).join('; '), l.at(-1)[1].slice(0, 2).map(o.short).join(', ')]);
  const copies = same(src, text), cycles = o.links.filter(([a, b]) => a < b && o.links.some(([x, y]) => x === b && y === a)).map(([a, b, n]) => [a, b, `${n} and ${o.links.find(([x, y]) => x === b && y === a)[2]}`]);
  return { support, big, silent: silent.slice(0, 40), silentAll: silent.length, ways, copies, cycles };
}
// Blocks of at least 12 equal code lines in two places. Imports, short lines and generated code do not count.
function same(files, text, min = 12) {
  const at = new Map(), pairs = new Map();
  for (const f of files) {
    const s = text(f); if (/generated/i.test(f) || /@Generated\b|DO NOT EDIT/i.test(s.slice(0, 600)) || s.length > 400_000 || /\.(sql|html)$/.test(f) || /(Entity|Dto|DTO|Config\w*)\.\w+$|\.config\.\w+$|\.module\.\w+$|migrations?\//i.test(f)) continue;
    const l = noTalk(s).split('\n').map((x, i) => [x.trim(), i + 1]).filter(([x]) => x.length > 3 && !/^(import|package|using|from|export \*|@\w+$)\b/.test(x));
    for (let i = 0; i + min <= l.length; i++) { const k = l.slice(i, i + min).map((x) => x[0]).join('\n'), was = at.get(k); if (!was) { at.set(k, [f, l[i][1]]); continue; } if (was[0] === f && Math.abs(was[1] - l[i][1]) < min * 2) continue; const p = `${was[0]}|${f}`, x = pairs.get(p) || pairs.set(p, { a: was[0], b: f, la: was[1], lb: l[i][1], n: 0, last: -9 }).get(p); x.n += x.last === i - 1 ? 1 : min; x.last = i; }
  }
  return [...pairs.values()].sort((a, b) => b.n - a.n).slice(0, 20).map((x) => [`${x.a}:${x.la}`, `${x.b}:${x.lb}`, x.n]);
}
