// The code index: what each file declares, uses, serves and calls. Cached in .git/ctx, rebuilt per changed file.
import fs from 'node:fs';
import path from 'node:path';
import { listFiles, readJson, writeJson, stateDir, git, isTest, read, noComments, COMMENTED } from './repo.mjs';
import { contract } from './contract.mjs';

const VERSION = 15;
export const MAX = 600_000;
const uniq = (a) => [...new Set(a)];
const lineAt = (s, i) => { let n = 1; for (let k = s.indexOf('\n'); k >= 0 && k < i; k = s.indexOf('\n', k + 1)) n++; return n; };

export function cleanPath(p) {
  let s = p.trim().replace(/^https?:\/\/[^/]+/, '').replace(/\$?\{[^{}]*\}/g, '{}').replace(/\{+\}+/g, '{}').replace(/(\w)\{\}$/, '$1').replace(/:[A-Za-z_]\w*/g, '{}').replace(/<[^>]+>/g, '{}');
  // `${server}api/orders`: a base address that ends with a slash.
  s = s.replace(/^\{\}(?=[A-Za-z][\w-]{2})/, '/').split(/[?#]/)[0].replace(/\/+/g, '/').replace(/\/$/, '');
  return s.startsWith('/') ? s : `/${s}`;
}
const join = (a, b) => cleanPath(`/${a || ''}/${b || ''}`);

// Reads a JS/TS/Java string expression ('a' + x + `b${y}`) as one path with {} for the parts that vary.
function stringExpr(src, i) {
  let out = '', part = false, lit = false;
  for (; i < src.length;) {
    const c = src[i];
    if (/\s/.test(c)) { i++; continue; }
    if (c === '+') { part = false; i++; continue; }
    if (part) break;
    if (c === '"' || c === "'" || c === '`') {
      let j = i + 1, t = '';
      while (j < src.length && src[j] !== c) {
        if (src[j] === '\\') { t += src[j + 1]; j += 2; continue; }
        if (c === '`' && src[j] === '$' && src[j + 1] === '{') {
          let d = 1, k = j + 2; while (k < src.length && d) { if (src[k] === '{') d++; if (src[k] === '}') d--; k++; }
          t += '{}'; j = k; continue;
        }
        t += src[j++];
      }
      out += t; i = j + 1; part = true; lit = true;
    } else if (/[\w$(.]/.test(c)) {
      let d = 0, j = i;
      while (j < src.length) { const x = src[j]; if (x === '(' || x === '[') d++; if (x === ')' || x === ']') { if (!d) break; d--; } if (!d && (x === ',' || x === '+' || x === ';' || x === '\n')) break; j++; }
      if (j === i) break;
      out += '{}'; i = j; part = true;
    } else break;
  }
  return lit ? out : null;
}

// Annotation arguments may hold brackets inside strings or one level of nested brackets.
const STR = '"(?:[^"\\\\\\n]|\\\\.)*"', ARGS = `\\(((?:${STR}|[^()"]|\\((?:${STR}|[^()"])*\\))*)\\)`;
const anno = (names, flags = 'g') => new RegExp(`@(?:[a-z][\\w]*\\.)*(${names})\\b(?!\\s*\\.)\\s*(?:${ARGS})?`, flags);
// Splits at commas that are not inside a string or a bracket.
const split = (s) => { const out = []; let d = 0, q = false, from = 0; for (let i = 0; i < s.length; i++) { const c = s[i]; if (q) { if (c === '\\') i++; else if (c === '"') q = false; } else if (c === '"') q = true; else if ('({['.includes(c)) d++; else if (')}]'.includes(c)) d--; else if (c === ',' && !d) { out.push(s.slice(from, i)); from = i + 1; } } out.push(s.slice(from)); return out.map((x) => x.trim()).filter(Boolean); };
const strExpr = (e) => (e.match(/"(?:[^"\\]|\\.)*"|[A-Za-z_][\w.]*/g) || []).map((t) => (t[0] === '"' ? t.slice(1, -1) : `%${t}%`)).join('');
// A path in an annotation: "text", CONST, Other.CONST, "a" + CONST, or { "a", "b" }. Constants stay as %Name% until all files are read.
const annVal = (args) => {
  const parts = split(args || ''), named = parts.map((x) => x.match(/^(\w+)\s*=\s*([\s\S]*)$/)), v = named.find((m) => m && /^(value|path)$/.test(m[1])), e = v ? v[2] : parts.length && !named[0] ? parts[0] : '';
  return !e ? [''] : e[0] === '{' ? split(e.slice(1, e.lastIndexOf('}'))).map(strExpr) : [strExpr(e)];
};

function jvm(src, f, r) {
  r.pkg = (src.match(/^\s*package\s+([\w.]+)/m) || [])[1] || '';
  r.imports = uniq([...src.matchAll(/^\s*import\s+(?:static\s+)?([\w.]+)/gm)].map((m) => m[1].replace(/\.$/, '')));
  const code = src.replace(/"""[\s\S]*?"""/g, (m) => `"${m.slice(2, -2).replace(/[^\n]/g, ' ')}"`).replace(/\/\*[\s\S]*?\*\//g, (m) => m.replace(/[^\n]/g, ' ')).replace(/(^|\s)\/\/.*$/gm, (m) => ' '.repeat(m.length));
  r.decl = uniq([...code.matchAll(/\b(?:class|interface|enum|record|object)\s+([A-Z]\w*)/g)].map((m) => m[1]));
  r.refs = uniq([...code.matchAll(/\b[A-Z][A-Za-z0-9_]{2,}\b/g)].map((m) => m[0])).filter((n) => !r.decl.includes(n));
  // String constants with the class they are in, also when they are put together from other constants.
  const types = [...code.matchAll(/\b(?:class|interface|enum|record)\s+([A-Z]\w*)/g)];
  for (const m of code.matchAll(/\bString\s+([A-Z_a-z]\w*)\s*=\s*((?:"(?:[^"\\\n]|\\.)*"|[\w.\s+])+);/g)) { const e = strExpr(m[2]); if (e.length < 160 && (/[/%]/.test(e) || /path|url|id$|resource/i.test(m[1]) || /@\w*(?:Mapping|Path|Exchange)\b/.test(code))) r.consts.push([m[1], e, types.filter((t) => t.index < m.index).pop()?.[1] || '']); }
  r.supers = uniq([...code.matchAll(/\b(?:implements|extends)\s+([^{]+)\{/g)].flatMap((m) => m[1].match(/\b[A-Z]\w+/g) || []));
  if (/@(?:[a-z]\w*\.)*(Path|RequestMapping|GetMapping|PostMapping|PutMapping|DeleteMapping|PatchMapping|FeignClient|HttpExchange|GetExchange|PostExchange)\b/.test(code)) {
    const feign = /@(FeignClient|HttpExchange|RegisterRestClient)\b/.test(code);
    const head = code.search(/\b(class|interface|record)\s+[A-Z]/);
    const top = head < 0 ? '' : code.slice(0, head);
    const cls = top.match(anno('Path|RequestMapping|HttpExchange', '')), fc = top.match(anno('FeignClient', ''));
    if (cls) r.root = annVal(cls[2]);
    const roots = cls ? annVal(cls[2]) : fc && /path\s*=\s*"([^"]*)"/.test(fc[2]) ? [fc[2].match(/path\s*=\s*"([^"]*)"/)[1]] : [''];
    const body = head < 0 ? code : code.slice(head), off = Math.max(head, 0);
    const add = (method, sub, at) => { for (const a of roots) for (const b of sub) (feign ? r.calls : r.serves).push([method, join(a, b), lineAt(src, at)]); };
    for (const m of body.matchAll(anno('(?:Get|Post|Put|Delete|Patch)(?:Mapping|Exchange)'))) add(m[1].replace(/Mapping|Exchange/, '').toUpperCase(), annVal(m[2]), off + m.index);
    for (const m of body.matchAll(anno('RequestMapping'))) for (const v of ((split(m[2] || '').find((x) => /^method\s*=/.test(x)) || 'ANY').replace(/^method\s*=/, '').match(/\b[A-Z]{3,}\b/g) || ['ANY'])) add(v, annVal(m[2]), off + m.index);
    if (cls && /@(?:[a-z]\w*\.)*Path\b/.test(top)) for (const m of body.matchAll(/@(GET|POST|PUT|DELETE|PATCH)\b/g)) {
      // JAX-RS: the @Path of this method sits in the same block of annotations.
      const a = Math.max(body.lastIndexOf(';', m.index), body.lastIndexOf('}\n', m.index), body.indexOf('{'));
      const rest = body.slice(m.index); const end = rest.search(/\b(public|private|protected)\b|\)\s*\{|;\s*\n/);
      const p = `${body.slice(a, m.index)}${rest.slice(0, end < 0 ? 400 : end)}`.match(anno('Path', ''));
      add(m[1], p ? annVal(p[2]) : [''], off + m.index);
    }
  }
  for (const m of code.matchAll(/\b(getForObject|getForEntity|postForObject|postForEntity|exchange|patchForObject)\s*\(/g)) {
    const p = stringExpr(code, m.index + m[0].length); if (p && p.includes('/')) r.calls.push([m[1].startsWith('get') ? 'GET' : m[1].startsWith('post') ? 'POST' : 'ANY', cleanPath(p.replace(/^\{\}/, '')), lineAt(src, m.index)]); else if (!/^\s*\)/.test(code.slice(m.index + m[0].length))) r.missed++;
  }
  for (const m of code.matchAll(/\b\w*[rR]est(?:Template|Operations)\w*\s*\.\s*(put|delete)\s*\(/g)) { const p = stringExpr(code, m.index + m[0].length); if (p && p.includes('/')) r.calls.push([m[1].toUpperCase(), cleanPath(p.replace(/^\{\}/, '')), lineAt(src, m.index)]); else r.missed++; }
  r.missed += (code.match(/\.method\([^()]*\)\s*\.uri\s*\(/g) || []).length;
  for (const m of code.matchAll(/\.(get|post|put|delete|patch)\(\)\s*\.uri\s*\(/g)) { const p = stringExpr(code, m.index + m[0].length); if (p) r.calls.push([m[1].toUpperCase(), cleanPath(p.replace(/^\{\}/, '')), lineAt(src, m.index)]); else r.missed++; }
  if (/@Entity\b/.test(code)) { const t = code.match(/@Table\s*\([^)]*?name\s*=\s*"([^"]+)"/); r.tables.push([(t ? t[1] : snake(r.decl[0] || '')).toLowerCase(), 'entity']); }
  for (const m of code.matchAll(/@(?:JoinTable|CollectionTable|SecondaryTable)\s*\([^)]*?name\s*=\s*"([^"]+)"/g)) r.tables.push([m[1].toLowerCase(), 'entity']);
  sqlTables([...src.matchAll(/"((?:[^"\\\n]|\\.)*)"/g)].map((m) => m[1]).join(' '), r, 'query', true);
  for (const m of code.matchAll(/@KafkaListener\s*\([^)]*?topics\s*=\s*\{?\s*"([^"]+)"/g)) r.topics.push(['reads', m[1]]);
  for (const m of code.matchAll(/@(?:RabbitListener|JmsListener)\s*\([^)]*?(?:queues|destination)\s*=\s*\{?\s*"([^"]+)"/g)) r.topics.push(['reads', m[1]]);
  for (const m of code.matchAll(/\b(?:kafkaTemplate|rabbitTemplate|jmsTemplate|streamBridge)\s*\.\s*(?:send|convertAndSend)\s*\(\s*"([^"]+)"/gi)) r.topics.push(['writes', m[1]]);
}
const snake = (s) => s.replace(/([a-z0-9])([A-Z])/g, '$1_$2').toLowerCase();

function csharp(src, f, r) {
  r.pkg = (src.match(/^\s*namespace\s+([\w.]+)/m) || [])[1] || '';
  r.imports = uniq([...src.matchAll(/^\s*using\s+([\w.]+)\s*;/gm)].map((m) => m[1]));
  r.decl = uniq([...src.matchAll(/\b(?:class|interface|enum|record|struct)\s+([A-Z]\w*)/g)].map((m) => m[1]));
  r.refs = uniq([...src.matchAll(/\b[A-Z][A-Za-z0-9_]{2,}\b/g)].map((m) => m[0])).filter((n) => !r.decl.includes(n));
  r.supers = uniq([...src.matchAll(/\b(?:class|record|interface)\s+\w+(?:<[^{>]*>)?(?:\([^)]*\))?\s*:\s*([^{;]+)[{;]/g)].flatMap((m) => m[1].match(/\b[A-Z]\w+/g) || []));
  // Several controllers can stand in one file. Each has its own address.
  const at = [...src.matchAll(/((?:^[ \t]*\[[^\n]*\n)*)^[ \t]*(?:(?:public|internal|abstract|sealed|partial)\s+)*class\s+(\w+)/gm)].map((m) => ({ i: m.index, name: m[2], base: (m[1].match(/\bRoute\(\s*"([^"]*)"/) || [])[1] })), here = (i) => at.filter((x) => x.i <= i).pop();
  const head = src.search(/\bclass\s+[A-Z]/); const name = (r.decl[0] || '').replace(/Controller$/, '');
  const rt = head < 0 ? null : src.slice(0, head).match(/\bRoute\(\s*"([^"]*)"/);
  const base0 = rt ? rt[1] : '', ctl0 = (src.match(/class\s+(\w+)Controller\b/) || [, name])[1], many = at.filter((x) => /Controller$/.test(x.name)).length > 1, baseAt = (i) => (many ? here(i)?.base || '' : base0), ctlAt = (i) => (many ? here(i)?.name.replace(/Controller$/, '') : ctl0);
  for (const m of src.matchAll(/\[Http(Get|Post|Put|Delete|Patch)(?:\(\s*(?:"([^"]*)")?[^)]*\))?\s*[\],]/g)) {
    const base = baseAt(m.index), ctl = ctlAt(m.index);
    // Without a route, the default is /Controller/Action.
    const act = !m[2] && !/\[Route\(/.test(src) ? src.slice(m.index).match(/public\s+(?:async\s+)?(?:virtual\s+)?[\w<>[\],.? ]+?\s+(\w+)\s*\(/)?.[1] : '', c = /class\s+\w+Controller\b/.test(src) ? ctl : '';
    // [controller] and [action] stand for the names of the class and the method. A route on the method, or one that starts with /, replaces the one of the class.
    const after = src.slice(m.index + m[0].length), fn = (after.match(/\bpublic\s+[^;{=]*?\b(\w+)\s*\(/) || [, ''])[1], own = m[2] ?? (after.slice(0, Math.max(0, after.search(/\bpublic\b/))).match(/\bRoute\(\s*"([^"]*)"/) || [])[1];
    const p = act && c ? `/${c}/${act}` : /^~?\//.test(own || '') ? cleanPath(own.replace(/^~/, '')) : join(base, own);
    r.serves.push([m[1].toUpperCase(), p.replace(/\[controller\]/gi, ctl).replace(/\[action\]/gi, fn.replace(/Async$/, '')), lineAt(src, m.index)]);
  }
  // MVC actions without a verb answer every verb, at /Class/Method.
  if (/class\s+\w+Controller\b/.test(src)) for (const m of src.matchAll(/((?:^[ \t]*\[[^\n]*\n)*)^[ \t]*public\s+(?:(?:async|virtual|override)\s+)*(?:Task<)?(?:I?ActionResult|ViewResult|JsonResult|FileResult)(?:<[^\n(]*>)?>?\s+(\w+)\s*\(/gm)) {
    if (/\b(Http(Get|Post|Put|Delete|Patch|Head|Options)|NonAction|AcceptVerbs)\b/.test(m[1])) continue; const base = baseAt(m.index), ctl = ctlAt(m.index), own = (m[1].match(/\bRoute\(\s*"([^"]*)"/) || [])[1], act = m[2].replace(/Async$/, ''), p = /^~?\//.test(own || '') ? cleanPath(own.replace(/^~/, '')) : own !== undefined || /\[action\]/i.test(base) ? join(base, own) : base ? '' : `/${ctl}/${act}`;
    if (p) r.serves.push(['ANY', p.replace(/\[controller\]/gi, ctl).replace(/\[action\]/gi, act), lineAt(src, m.index + m[0].length)]);
  }
  const group = new Map(); for (const m of src.matchAll(/\b(\w+)\s*=\s*(\w+)\s*\.MapGroup\(\s*"([^"]*)"/g)) group.set(m[1], join(group.get(m[2]) || '', m[3]));
  for (const m of src.matchAll(/(\w+)?\s*\.Map(Get|Post|Put|Delete|Patch)\(\s*"([^"]*)"/g)) r.serves.push([m[2].toUpperCase(), group.has(m[1]) ? join(group.get(m[1]), m[3]) : cleanPath(m[3]), lineAt(src, m.index + m[0].indexOf('.Map'))]);
  for (const m of src.matchAll(/\b(Get|Post|Put|Delete|Patch)(?:AsJson|FromJson|String)?Async(?:<[^>]*>)?\(\s*\$?/g)) { const p = stringExpr(src, m.index + m[0].length); if (p && p.includes('/')) r.calls.push([m[1].toUpperCase(), cleanPath(p), lineAt(src, m.index)]); else if (/\w*(?:[hH]ttp|[cC]lient)\w*\s*[?!]?\.\s*$/.test(src.slice(Math.max(0, m.index - 60), m.index))) r.missed++; }
  r.missed += (src.match(/\b\w*(?:[hH]ttp|[cC]lient)\w*\s*\.\s*SendAsync\s*\(/g) || []).length;
  for (const m of src.matchAll(/\[Table\("([^"]+)"/g)) r.tables.push([m[1].toLowerCase(), 'entity']);
  for (const m of src.matchAll(/DbSet<\w+>\s+(\w+)/g)) r.tables.push([m[1].toLowerCase(), 'entity']);
}

const TEXT = /'[^'\n]*'|"[^"\n]*"|`[^`$\n]*`/.source, FORK = new RegExp(`^((?:${TEXT}|[\\w.\\s+])*?)(\\(\\s*)?((?:[\\w.!=&|<>\\s]|\\?\\.|\\([^()?:]*\\)|(?<=[=]\\s*)(?:${TEXT}))+?)\\?(?!\\.)\\s*(${TEXT})\\s*:\\s*(${TEXT})(\\s*\\))?`);
// get('/articles' + (own ? '/feed' : '')) calls two addresses. Gives the text once for each of them, with the position kept.
function forks(src, i) {
  const s = src.slice(i, i + 500), m = s.match(FORK); if (!m || (m[2] && !m[6]) || !(m[4] + m[5]).includes('/')) return null;
  const from = i + m[1].length, to = i + m[0].length - (m[2] ? 0 : (m[6] || '').length); return [m[4], m[5]].map((x) => src.slice(0, from) + x + src.slice(to));
}
function web(src, f, r) {
  r.imports = uniq([...src.matchAll(/(?:\bfrom\s*|\bimport\s*\(\s*|\brequire\s*\(\s*|^\s*import\s+)['"]([^'"]+)['"]/gm)].map((m) => m[1]));
  for (const m of src.matchAll(/\b(?:templateUrl|styleUrls?)\s*:\s*\[?\s*['"]([^'"]+)['"]/g)) r.imports.push(m[1]);
  r.decl = uniq([...src.matchAll(/\bexport\s+(?:default\s+)?(?:abstract\s+)?(?:async\s+)?(?:class|function|const|let|interface|enum|type)\s+(\w+)/g)].map((m) => m[1]));
  for (const m of src.matchAll(/@(?:Component|Directive)\s*\(\s*\{[\s\S]*?selector\s*:\s*['"]([^'"]+)['"]/g)) r.comps.push(m[1].replace(/[[\]]/g, ''));
  for (const m of src.matchAll(/@Pipe\s*\(\s*\{[\s\S]*?name\s*:\s*['"]([^'"]+)['"]/g)) r.comps.push(m[1]);
  if (/\.[jt]sx$/.test(f)) for (const d of r.decl) if (/^[A-Z][a-z]/.test(d)) r.comps.push(d);
  // Path constants of this file, so `${this.ordersPath}/open` is read as /orders/open.
  const known = new Map([...src.matchAll(/\b(\w+)\s*(?::\s*string)?\s*=\s*(['"`])((?:(?!\2)[^\n])*)\2/g)].filter((m) => /[/]/.test(m[3])).map((m) => [m[1], m[3]]));
  const fill = (p, at, d = 0, src_ = src) => {
    if (!p || !p.startsWith('{}')) return p; const x = src_.slice(at, at + 400).match(/^\s*(?:`\$\{\s*((?:\w+\.)*\w+)\s*(?:\([^)}]*\)\s*)?\}|((?:\w+\.)*\w+)\s*\+)/); if (!x) return p;
    const all = x[1] || x[2], n = all.split('.').pop(), own = /^(?:this\.|[A-Z]\w*\.)?\w+$/.test(all), v = own && known.get(n), rest = p.slice(2);
    if (v) return v.replace(/\$\{[^}]*\}/g, '{}').replace(/^\{\}(?=\/)/, '') + rest;
    const e = own && given(n, at, d); if (e) return e + rest;
    if (/url|base|host|server|api|origin|environment/i.test(own ? n : all)) return /^[\w-]/.test(rest) ? `/${rest}` : rest;
    return own ? `/…${rest}` : p;
  };
  // What a name was given in this file, for example url = environment.API + 'orders'. The last place before its use counts, for a field of the class the first one.
  const given = (n, at, d = 0) => {
    if (d > 3) return null; const l = [...src.matchAll(new RegExp(`(?:(?<=this\\.)|(?<![\\w$.]))${n.replace(/\$/g, '\\$')}\\s*(?::\\s*string)?\\s*=(?![=>])\\s*`, 'g'))], m = l.filter((y) => y.index < at).pop() || l[0]; if (!m) return null;
    const i = m.index + m[0].length, p = fill(stringExpr(src, i), i, d + 1); return p && /[a-z]/i.test(p.replace(/\{\}/g, '')) ? p : null;
  };
  for (const m of src.matchAll(/\b(\w*http\w*|axios|api|client|request)\s*(?:\.\s*disableApiPrefix\(\))?\s*\.\s*(get|post|put|delete|patch)\s*(?:<(?:[^<>]|<(?:[^<>]|<[^<>]*>)*>)*>)?\s*\(/gi)) {
    let i = m.index + m[0].length; while (/[\s(]/.test(src[i] || '')) i++;
    const two = forks(src, i); if (two) { const l = two.map((s) => fill(stringExpr(s, i), i, 0, s)).filter((x) => x && /[a-z]/i.test(x.replace(/\{\}/g, ''))); if (l.length === 2) { for (const x of l) r.calls.push([m[2].toUpperCase(), cleanPath(x.replace(/^\{\}(?=\/)/, '')), lineAt(src, m.index)]); continue; } }
    let p = fill(stringExpr(src, i), i);
    if (!p) { const v = src.slice(i).match(/^\s*(?:this\.)?(\w+)\s*[,)]/); if (v) p = known.get(v[1])?.replace(/\$\{[^}]*\}/g, '{}') || given(v[1], m.index); }
    if (p && /[a-z]/i.test(p.replace(/\{\}/g, ''))) r.calls.push([m[2].toUpperCase(), cleanPath(p.replace(/^\{\}(?=\/)/, '')), lineAt(src, m.index)]);
    else { r.unknown++; if (!/param|header|context|mock|testing/i.test(m[1])) r.missed++; }
  }
  r.missed += (src.match(/\b(?:axios|got|ky|\$http)\s*\((?!\s*\))|\b(?:axios\w*|\w*[hH]ttp(?:Client)?|\$http)\s*\.\s*request\s*[<(]/g) || []).length;
  for (const m of src.matchAll(/\bfetch\s*\(/g)) { const at = m.index + m[0].length, p = fill(stringExpr(src, at), at); if (p && p.includes('/')) r.calls.push([(src.slice(m.index, m.index + 300).match(/method\s*:\s*['"](\w+)/) || [, 'GET'])[1].toUpperCase(), cleanPath(p.replace(/^\{\}(?=\/)/, '')), lineAt(src, m.index)]); else if (!/^\s*\)/.test(src.slice(at)) && !/(?:\bfunction\s*|\basync\s+|(?<!window|globalThis|self)\.)$/.test(src.slice(Math.max(0, m.index - 30), m.index))) r.missed++; }
  for (const m of src.matchAll(/\b(?:app|router|server)\s*\.\s*(get|post|put|delete|patch)\s*\(\s*['"`](\/[^'"`]*)['"`]\s*,/g)) r.serves.push([m[1].toUpperCase(), cleanPath(m[2]), lineAt(src, m.index)]);
  if (/\b(Routes|RouterModule|createBrowserRouter|Route)\b/.test(src)) for (const m of src.matchAll(/\bpath\s*[:=]\s*['"]([^'"]+)['"]/g)) r.screens.push(m[1]);
}
function python(src, f, r) {
  r.imports = uniq([...src.matchAll(/^\s*from\s+([\w.]+)\s+import\s+([^\n(]+|\([^)]*\))/gm)].flatMap((m) => [m[1], ...m[2].replace(/[()\n]/g, ' ').split(',').map((x) => `${m[1]}.${x.trim().split(/\s/)[0]}`)]).concat([...src.matchAll(/^\s*import\s+([\w.]+)/gm)].map((m) => m[1])));
  r.decl = uniq([...src.matchAll(/^(?:class|def|async def)\s+(\w+)/gm)].map((m) => m[1]));
  const pre = (src.match(/APIRouter\s*\([^)]*prefix\s*=\s*["']([^"']+)/) || [, ''])[1];
  for (const m of src.matchAll(/@\w+\.(get|post|put|delete|patch)\(\s*["']([^"']*)["']/g)) r.serves.push([m[1].toUpperCase(), join(pre, m[2]), lineAt(src, m.index)]);
  for (const m of src.matchAll(/@\w+\.route\(\s*["']([^"']*)["'](?:[^)]*methods\s*=\s*\[([^\]]*)\])?/g)) for (const v of (m[2] || 'GET').replace(/["'\s]/g, '').split(',')) r.serves.push([v, cleanPath(m[1]), lineAt(src, m.index)]);
  for (const m of src.matchAll(/\b(?:requests|httpx|client|session)\.(get|post|put|delete|patch)\(\s*f?/g)) { const p = stringExpr(src, m.index + m[0].length); if (p && p.includes('/')) r.calls.push([m[1].toUpperCase(), cleanPath(p.replace(/^\{[^}]*\}/, '')), lineAt(src, m.index)]); else if (/^(requests|httpx)/.test(m[0])) r.missed++; }
  for (const m of src.matchAll(/__tablename__\s*=\s*["']([^"']+)/g)) r.tables.push([m[1].toLowerCase(), 'entity']);
}
const SQLWORD = new Set('select set where on and or the a an if as not null values into only table dual lateral unnest information_schema'.split(' '));
function sqlTables(src, r, kind, strict) {
  if (strict && !/\b(select|insert\s+into|update|delete\s+from)\b/i.test(src)) return;
  const re = strict ? /\b(?:from|join|insert\s+into|update|delete\s+from)\s+[`"[]?([a-z][a-z0-9]*(?:_[a-z0-9]+)+)\b/gi : /\b(?:create\s+table(?:\s+if\s+not\s+exists)?|alter\s+table|from|join|into|update)\s+[`"[]?(?:\w+\.)?([a-z_][\w]*)/gi;
  const seen = new Set();
  for (const m of src.matchAll(re)) { const t = m[1].toLowerCase(); if (!SQLWORD.has(t) && !seen.has(t)) { seen.add(t); r.tables.push([t, kind]); } }
}

export function extract(f, src) {
  const r = { decl: [], refs: [], imports: [], supers: [], pkg: '', serves: [], calls: [], tables: [], topics: [], comps: [], screens: [], consts: [], root: [], unknown: 0, missed: 0 }; // missed: calls whose address could not be read
  if (src.length > MAX) return r; if (COMMENTED.test(f)) src = noComments(src);
  if (/\.(java|kt|kts|scala)$/.test(f)) jvm(src, f, r);
  else if (/\.cs$/.test(f)) csharp(src, f, r);
  else if (/\.(ts|tsx|js|jsx|mjs|cjs|vue|svelte)$/.test(f)) web(src, f, r);
  else if (/\.py$/.test(f)) python(src, f, r);
  else if (/\.sql$/.test(f)) sqlTables(src, r, 'migration');
  else if (/\.html$/.test(f)) { r.refs = uniq([...src.matchAll(/<([a-z][\w]*-[\w-]+)/g)].map((m) => m[1]).concat([...src.matchAll(/\s\*?([a-z]\w*[A-Z]\w*)(?=[\s=>])/g)].map((m) => m[1]), [...src.matchAll(/\|\s*([a-zA-Z]\w+)/g)].map((m) => m[1]))); }
  else if (/\.xml$/.test(f) && /<databaseChangeLog|<changeSet/.test(src)) for (const t of uniq([...src.matchAll(/(?:tableName|baseTableName|referencedTableName)="([^"$]+)"/g)].map((m) => m[1].toLowerCase()))) r.tables.push([t, 'migration']);
  for (const k of ['serves', 'calls', 'tables', 'topics']) r[k] = [...new Map(r[k].map((x) => [JSON.stringify(x), x])).values()];
  return r;
}

export const INDEXED = /\.(java|kt|kts|scala|cs|ts|tsx|js|jsx|mjs|cjs|vue|svelte|py|sql|html|scss|css)$|\.xml$/i;
export function buildIndex(root, cfg, { cache = true } = {}) {
  const cf = `${stateDir(root)}/index.json`;
  const old = (cache && readJson(cf)) || {};
  const prev = old.v === VERSION ? old.files : {};
  const files = {}; let dirty = Object.keys(prev).length === 0;
  const all = listFiles(root, cfg);
  for (const f of all) {
    if (!INDEXED.test(f)) continue;
    let st; try { st = fs.statSync(path.join(root, f)); } catch { continue; }
    if (!st.isFile()) continue;
    const sig = `${Math.round(st.mtimeMs)}:${st.size}`;
    if (prev[f]?.s === sig) { files[f] = prev[f]; continue; }
    dirty = true;
    const e = extract(f, st.size > MAX ? '' : fs.readFileSync(path.join(root, f), 'utf8'));
    const o = { s: sig }; for (const [k, v] of Object.entries(e)) if (Array.isArray(v) ? v.length : v) o[k] = v;
    files[f] = o;
  }
  if (cache && (dirty || Object.keys(prev).length !== Object.keys(files).length)) writeJson(cf, { v: VERSION, files });
  fromContract(root, all, files); resolveConsts(files);
  return { root, all, files, ...link(root, files, all) };
}
// The interface of a controller can be generated from an OpenAPI file, so its addresses stand in no class. The method has the name of the operation.
function fromContract(root, all, files) {
  const declared = new Set(Object.values(files).flatMap((e) => e.decl || [])), made = Object.entries(files).filter(([f, e]) => /\.(java|kt)$/.test(f) && !isTest(f) && (e.supers || []).some((s) => /Api(Delegate|Service)?$/.test(s) && !declared.has(s))); if (!made.length) return;
  const camel = (s) => s.replace(/[^A-Za-z0-9]+(\w)/g, (m, c) => c.toUpperCase()).replace(/^[A-Z]/, (c) => c.toLowerCase()), ops = all.filter((f) => /\.(ya?ml|json)$/.test(f)).flatMap((f) => contract(f, (x) => read(root, x))).filter((x) => x[3]);
  if (ops.length) for (const [f, e] of made) {
    const l = read(root, f).split('\n'), add = [];
    for (const [verb, p, , id] of ops) { const i = l.findIndex((x) => new RegExp(`\\b(?:public|override fun|fun)\\b.*\\b${camel(id)}\\s*\\(`).test(x)); if (i >= 0) for (const a of e.root || ['']) add.push([verb, join(a, p), i + 1]); }
    if (add.length) files[f] = { ...e, serves: [...(e.serves || []), ...add] };
  }
}
// Puts the text of string constants into paths. A constant is looked up in its own class, then in static imports, then by class name, then by a name that has one value everywhere.
function resolveConsts(files) {
  const need = Object.values(files).filter((e) => ['serves', 'calls'].some((k) => e[k]?.some((x) => x[1].includes('%')))); if (!need.length) return;
  const by = new Map(), bare = new Map(); for (const e of Object.values(files)) for (const [k, v, c] of e.consts || []) { by.set(`${c}.${k}`, { v, c, e }); bare.set(k, bare.has(k) && bare.get(k)?.v !== v ? null : { v, c, e }); }
  const find = (n, c, e) => {
    const p = n.split('.'), k = p.at(-1); if (p.length > 1) return by.get(p.slice(-2).join('.'));
    const own = [c, ...(e.decl || []), ...(e.supers || [])].map((x) => by.get(`${x}.${k}`)).find(Boolean); if (own) return own;
    const st = (e.imports || []).map((i) => i.split('.')).map((i) => (i.at(-1) === k ? by.get(`${i.at(-2)}.${k}`) : by.get(`${i.at(-1)}.${k}`))).find(Boolean); return st || bare.get(k);
  };
  const fill = (s, c, e, d = 0) => s.replace(/%([\w.]+)%/g, (m, n) => { const h = d < 6 && find(n, c, e); return h ? fill(h.v, h.c, h.e, d + 1) : '{}'; });
  for (const e of need) for (const k of ['serves', 'calls']) if (e[k]) e[k] = e[k].map(([v, p, l]) => [v, p.includes('%') ? cleanPath(fill(p, (e.decl || [])[0], e)) : p, l]);
}

// Edges: uses[f] = files f depends on; usedBy = the reverse.
function link(root, files, all) {
  const byDecl = new Map(), comp = new Map(), set = new Set(all);
  for (const [f, e] of Object.entries(files)) {
    if (/\.(java|kt|kts|scala|cs)$/.test(f)) for (const d of e.decl || []) (byDecl.get(d) || byDecl.set(d, []).get(d)).push(f);
    for (const c of e.comps || []) comp.set(c, f);
  }
  const bases = tsBases(root, all);
  const pyIndex = new Map(all.filter((f) => f.endsWith('.py')).map((f) => [f.replace(/(\/__init__)?\.py$/, '').replace(/\//g, '.'), f]));
  const uses = new Map(), usedBy = new Map();
  const add = (a, b) => { if (!b || a === b) return; (uses.get(a) || uses.set(a, new Set()).get(a)).add(b); (usedBy.get(b) || usedBy.set(b, new Set()).get(b)).add(a); };
  for (const [f, e] of Object.entries(files)) {
    if (/\.(java|kt|kts|scala|cs)$/.test(f)) {
      const imp = e.imports || [], cs = f.endsWith('.cs');
      for (const n of e.refs || []) {
        const c = byDecl.get(n); if (!c) continue;
        for (const t of c) { const p = files[t].pkg || ''; if (p === (e.pkg || '') || (cs ? imp.includes(p) || (e.pkg || '').startsWith(p) : imp.some((i) => i === `${p}.${n}` || i === p || i.startsWith(`${p}.${n}.`)))) add(f, t); }
      }
    } else if (/\.(ts|tsx|js|jsx|mjs|cjs|vue|svelte)$/.test(f)) for (const i of e.imports || []) add(f, resolveWeb(f, i, set, bases));
    else if (f.endsWith('.py')) for (const i of e.imports || []) { let m = i.replace(/^\.+/, (d) => `${path.posix.dirname(f).split('/').slice(0, d.length > 1 ? 1 - d.length : undefined).join('.')}.`); for (const pre of ['', 'src.']) if (pyIndex.has(pre + m)) { add(f, pyIndex.get(pre + m)); break; } }
    else if (f.endsWith('.html')) for (const n of e.refs || []) if (comp.has(n)) add(f, comp.get(n));
  }
  return { uses, usedBy, comp };
}
function tsBases(root, all) {
  const out = [{ base: '', paths: {} }];
  for (const f of all.filter((x) => /(^|\/)(tsconfig[\w.-]*|jsconfig)\.json$/.test(x)).slice(0, 40)) {
    try {
      const j = JSON.parse(fs.readFileSync(path.join(root, f), 'utf8').replace(/("(?:[^"\\]|\\.)*")|\/\/[^\n]*|\/\*[\s\S]*?\*\//g, (m, q) => q || '').replace(/,(\s*[}\]])/g, '$1'));
      const o = j.compilerOptions || {}; if (!o.baseUrl && !o.paths) continue;
      out.push({ base: path.posix.join(path.posix.dirname(f), o.baseUrl || '.'), paths: o.paths || {} });
    } catch { /* not readable: relative imports still work */ }
  }
  return out;
}
function resolveWeb(from, spec, set, bases) {
  const tryP = (p) => { p = path.posix.normalize(p); for (const s of ['', '.ts', '.tsx', '.js', '.jsx', '.vue', '/index.ts', '/index.tsx', '/index.js', '.d.ts']) if (set.has(p + s)) return p + s; return null; };
  if (spec.startsWith('.') || /\.(html|s?css|less)$/.test(spec)) return tryP(path.posix.join(path.posix.dirname(from), spec));
  for (const { base, paths } of bases) {
    for (const [k, v] of Object.entries(paths)) { const pre = k.replace(/\*$/, ''); if (spec === k || (k.endsWith('*') && spec.startsWith(pre))) for (const t of v) { const h = tryP(path.posix.join(base, t.replace(/\*$/, '') + spec.slice(pre.length))); if (h) return h; } }
    const h = tryP(path.posix.join(base || '.', spec)); if (h) return h;
  }
  return null;
}

// Which files change together, from Git history.
export function history(root, cfg, head = 'HEAD') {
  const id = git(root, ['rev-parse', head]).trim(), n = cfg.limits.historyCommits;
  const cf = `${stateDir(root)}/history.json`; const old = readJson(cf);
  if (old?.id === id && old.n === n) return old;
  const commits = git(root, ['log', '--no-merges', '--no-renames', '--name-only', '--format=%x01', '-n', String(n), head]).split('\x01').slice(1).map((c) => c.split('\n').filter(Boolean)).filter((c) => c.length);
  const h = { id, n, commits }; writeJson(cf, h); return h;
}
// Earlier changes with their message: what was asked then, and which files it took.
export function past(root, cfg, head = 'HEAD') {
  const id = git(root, ['rev-parse', head]).trim(), n = cfg.limits.historyCommits, cf = `${stateDir(root)}/past.json`, old = readJson(cf); if (old?.id === id && old.n === n) return old.commits;
  const commits = git(root, ['log', '--no-merges', '--no-renames', '--name-only', '--format=%x01%h%x02%s%x02%b%x02', '-n', String(n), head]).split('\x01').slice(1).map((c) => { const [h, s, b, f] = c.split('\x02'); return { h, s, b: b.slice(0, 400), f: (f || '').split('\n').filter(Boolean) }; }).filter((c) => c.f.length && c.f.length <= 25);
  writeJson(cf, { id, n, commits }); return commits;
}
export { isTest };
