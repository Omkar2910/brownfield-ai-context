'use strict';
/*
 * code-map.cjs: the generated code map. Plain Node 18+, no dependencies. Used by context-tools.cjs ("map",
 * "pages-for", "readiness", "check"); not run on its own.
 *
 * It reads the code with patterns, never with an AI, and writes what the code literally shows, with file and line:
 *   symbols     classes, functions and methods of every file (any language, pattern-based), and the tests that cover them
 *   endpoints   HTTP endpoints (Spring MVC and JAX-RS): method, path, handler, permission check, services, repositories
 *   screens     UI routes (Angular): route, component, resolvers, injected services, the HTTP calls behind them
 *   data        entities (JPA): table, columns, the repositories that read and write them, the table page if one exists
 *   calls       outgoing HTTP calls (Angular HttpClient, Feign, RestTemplate, WebClient) and events (Kafka, RabbitMQ, JMS)
 *   links       calls matched to endpoints: exact, prefix (after a rule), ambiguous or unmatched. Never guessed.
 *
 * Adapters: each framework is one small extractor that writes the same shapes. To add one (.NET, React, ...), add a
 * function to ADAPTERS that takes a file's text and returns facts, and a join step if it links to other facts.
 *
 * Output (not committed, rebuilt by the git hooks and on demand): .ai-kit/map/map.json and .ai-kit/map/cache.json.
 * Committed: .ai-kit/map/contract.json, this repo's side of its contracts with other repos (endpoints it provides,
 * HTTP calls it makes, events, tables, libraries and versions). Other repos read it without cloning this code.
 */
const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');

const MAP_VERSION = 1;
// The cache is thrown away when this file changes, so a kit upgrade re-parses every file.
const TOOL_HASH = (() => { try { return require('crypto').createHash('sha1').update(fs.readFileSync(__filename)).digest('hex').slice(0, 12); } catch { return 'x'; } })();
const MAP_DIR = path.join('.ai-kit', 'map');
const MAX_FILE_BYTES = 1024 * 1024;
const SKIP_RE = /(^|\/)(node_modules|target|build|dist|out|\.angular|coverage|\.gradle|\.idea|\.vscode|graphify-out|\.ai-kit|\.git|vendor|bower_components|generated|gen)\//;
const TEST_RE = /(^|\/)(src\/test|src\/it|src\/integrationTest|src\/testFixtures|test|tests|__tests__|e2e|cypress|playwright)\/|(Test|Tests|IT|Spec)\.(java|kt)$|\.(spec|test)\.[jt]sx?$|(^|\/)test_[^/]+\.py$|_test\.(py|go)$/;
const LANG = { java: 'java', kt: 'kotlin', kts: 'kotlin', ts: 'ts', tsx: 'tsx', js: 'js', jsx: 'js', mjs: 'js', cjs: 'js', py: 'python', cs: 'csharp', go: 'go', rb: 'ruby', php: 'php', scala: 'scala', swift: 'swift', rs: 'rust' };
const langOf = rel => /\.d\.ts$/.test(rel) ? null : LANG[(/\.([a-z]+)$/i.exec(rel) || [])[1]] || null;
const HTTP_METHODS = ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'HEAD', 'OPTIONS'];

// ------------------------------------------------------------------ text helpers
// Blank comments (code) and also string contents (skel), keeping every offset and line, so braces and parens can be
// matched on skel and values read from code at the same offsets.
function skipTemplate(s, i) { const n = s.length; while (i < n) { const c = s[i]; if (c === '\\') { i += 2; continue; } if (c === '`') return i + 1; if (c === '$' && s[i + 1] === '{') { i = skipExpr(s, i + 2); continue; } i++; } return n; }
function skipExpr(s, i) {
  let depth = 1; const n = s.length;
  while (i < n) {
    const c = s[i];
    if (c === '`') { i = skipTemplate(s, i + 1); continue; }
    if (c === '"' || c === "'") { let j = i + 1; while (j < n && s[j] !== c && s[j] !== '\n') { if (s[j] === '\\') j++; j++; } i = j + 1; continue; }
    if (c === '{') depth++; else if (c === '}' && !--depth) return i + 1;
    i++;
  }
  return n;
}
function regexStart(s, i) { let j = i - 1; while (j >= 0 && /\s/.test(s[j])) j--; return j < 0 || '(,=:[!&|?{};+-*%<>~^'.includes(s[j]) || /\b(return|typeof|case|in|of)$/.test(s.slice(Math.max(0, j - 6), j + 1)); }
function mask(src, lang) {
  const n = src.length, code = src.split(''), skel = src.split('');
  const blank = (arr, a, b) => { for (let k = a; k < b && k < n; k++) if (arr[k] !== '\n' && arr[k] !== '\r') arr[k] = ' '; };
  const java = lang === 'java' || lang === 'kotlin' || lang === 'csharp';
  let i = 0;
  while (i < n) {
    const c = src[i], d = src[i + 1];
    if (c === '/' && d === '/') { let j = src.indexOf('\n', i); if (j < 0) j = n; blank(code, i, j); blank(skel, i, j); i = j; continue; }
    if (c === '/' && d === '*') { let j = src.indexOf('*/', i + 2); j = j < 0 ? n : j + 2; blank(code, i, j); blank(skel, i, j); i = j; continue; }
    if (c === '"' && src.startsWith('"""', i) && java) { let j = src.indexOf('"""', i + 3); j = j < 0 ? n : j + 3; blank(skel, i + 3, j - 3); i = j; continue; }
    if (c === '`' && !java) { const j = skipTemplate(src, i + 1); blank(skel, i + 1, j - 1); i = j; continue; }
    if (c === '"' || (c === "'" && !(java && lang !== 'java' && false))) {
      let j = i + 1; while (j < n && src[j] !== c && src[j] !== '\n') { if (src[j] === '\\') j++; j++; }
      blank(skel, i + 1, j); i = j + 1; continue;
    }
    if (c === '/' && !java && regexStart(src, i)) {
      let j = i + 1, cls = false;
      while (j < n && src[j] !== '\n') { if (src[j] === '\\') { j += 2; continue; } if (src[j] === '[') cls = true; else if (src[j] === ']') cls = false; else if (src[j] === '/' && !cls) break; j++; }
      if (src[j] === '/') { blank(skel, i + 1, j); i = j + 1; continue; }
    }
    i++;
  }
  return { code: code.join(''), skel: skel.join('') };
}
function lineIndex(src) { const starts = [0]; for (let i = 0; i < src.length; i++) if (src.charCodeAt(i) === 10) starts.push(i + 1); return off => { let lo = 0, hi = starts.length - 1; while (lo < hi) { const mid = (lo + hi + 1) >> 1; if (starts[mid] <= off) lo = mid; else hi = mid - 1; } return lo + 1; }; }
const OPEN = { '{': '}', '(': ')', '[': ']' };
function matchClose(skel, i) { const o = skel[i], c = OPEN[o]; let depth = 0; for (let j = i; j < skel.length; j++) { if (skel[j] === o) depth++; else if (skel[j] === c && !--depth) return j; } return skel.length - 1; }
// Split a region on top-level separators (commas by default).
function splitTop(code, skel, s, e, sep = ',') {
  const out = []; let depth = 0, start = s;
  for (let i = s; i < e; i++) { const c = skel[i]; if ('([{'.includes(c)) depth++; else if (')]}'.includes(c)) depth--; else if (c === sep && depth === 0) { out.push([start, i]); start = i + 1; } }
  if (start < e) out.push([start, e]);
  return out.map(([a, b]) => ({ s: a, e: b, text: code.slice(a, b).trim(), skel: skel.slice(a, b) })).filter(x => x.text);
}
// The text outside any parentheses or brackets (annotation arguments, parameters).
function topLevel(t) { let out = '', depth = 0; for (const c of t) { if (c === '(' || c === '[') depth++; else if (c === ')' || c === ']') depth--; else if (depth === 0) out += c; } return out; }
// Members of a class or file body: header text, then a body in braces or a ';'.
function members(skel, start, end) {
  const out = []; let hs = start, depth = 0;
  for (let i = start; i < end; i++) {
    const c = skel[i];
    if (c === '(' || c === '[') depth++;
    else if (c === ')' || c === ']') depth--;
    else if (c === '{' && depth === 0) {
      const header = topLevel(skel.slice(hs, i));
      const close = matchClose(skel, i);
      // a type, not a body: `Observable<{ id: number }>` or `foo(): { id: number } {`
      const angles = (header.replace(/=>/g, '').match(/</g) || []).length - (header.replace(/=>/g, '').match(/>/g) || []).length;
      if (angles > 0 || /\)\s*:\s*$/.test(header) || /:\s*$/.test(header) && !/[=]/.test(header)) { i = close; continue; }
      if (/[^=!<>]=[^=>]/.test(header) && !/=>\s*$/.test(header)) { i = close; continue; } // initializer block of a field
      out.push({ hs, he: i, bs: i, be: close }); i = close; hs = close + 1;
    } else if (c === ';' && depth === 0) { out.push({ hs, he: i, bs: null, be: null }); hs = i + 1; }
  }
  return out;
}
const unquote = s => { const m = /^\s*(["'`])([\s\S]*)\1\s*$/.exec(s); return m ? m[2] : null; };
// A string expression: literals joined with +, constant names resolved with `resolve`. Unknown parts → null.
function evalStr(expr, resolve) {
  if (!String(expr).trim()) return '';
  const parts = []; let depth = 0, start = 0, q = null;
  for (let i = 0; i < expr.length; i++) {
    const c = expr[i];
    if (q) { if (c === '\\') i++; else if (c === q) q = null; continue; }
    if (c === '"' || c === "'") q = c; else if ('([{'.includes(c)) depth++; else if (')]}'.includes(c)) depth--;
    else if (c === '+' && depth === 0) { parts.push(expr.slice(start, i)); start = i + 1; }
  }
  parts.push(expr.slice(start));
  let out = '';
  for (const p of parts.map(x => x.trim())) {
    const u = unquote(p);
    if (u !== null) { out += u; continue; }
    if (/^[A-Za-z_$][\w$.]*$/.test(p) && resolve) { const v = resolve(p); if (v !== null && v !== undefined) { out += v; continue; } }
    return null;
  }
  return out;
}
// Annotations at the start of a member header: @Name or @Name(args), args balanced on skel.
function annotations(code, skel, s, e) {
  const list = []; const re = /@([A-Za-z_$][\w$.]*)/g; re.lastIndex = 0;
  const hdr = skel.slice(s, e); let m, prevEnd = s;
  while ((m = re.exec(hdr))) {
    const at = s + m.index;
    if (/[(=<{]/.test(skel.slice(prevEnd, at))) break; // past the declaration: parameter annotations are not the member's
    let j = at + m[0].length; while (j < e && /\s/.test(skel[j])) j++;
    let args = null, end = at + m[0].length;
    if (skel[j] === '(') { const close = matchClose(skel, j); args = { s: j + 1, e: close, text: code.slice(j + 1, close) }; end = close + 1; }
    if (m[1] === 'interface') continue;
    list.push({ name: m[1].split('.').pop(), at, end, args }); prevEnd = end;
    re.lastIndex = end - s;
  }
  return list;
}
// Annotation arguments: { value: [...exprs], key: [...exprs] }, arrays in braces flattened.
function annArgs(code, skel, a) {
  if (!a.args) return {};
  const out = {};
  for (const part of splitTop(code, skel, a.args.s, a.args.e)) {
    const m = /^([A-Za-z_]\w*)\s*=(?!=)/.exec(part.text);
    const key = m ? m[1] : 'value';
    let vs = part.s + (m ? part.text.indexOf('=') + 1 + (code.slice(part.s, part.e).length - code.slice(part.s, part.e).trimStart().length) : 0);
    while (vs < part.e && /\s/.test(skel[vs])) vs++;
    let vals;
    if (skel[vs] === '{') { const close = matchClose(skel, vs); vals = splitTop(code, skel, vs + 1, close).map(x => x.text); }
    else vals = [code.slice(vs, part.e).trim()];
    out[key] = (out[key] || []).concat(vals);
  }
  return out;
}
const stripGenerics = t => { let s = t, prev; do { prev = s; s = s.replace(/<[^<>]*>/g, ''); } while (s !== prev); return s.replace(/\[\]|\.\.\./g, '').trim(); };
const simpleType = t => stripGenerics(t).split('.').pop().trim();

// ------------------------------------------------------------------ path helpers
const normPath = p => {
  let s = String(p).split('?')[0].split('#')[0];
  s = s.replace(/\{[^}]*\}/g, '{}').replace(/\$\{[^}]*\}/g, '{}').replace(/(^|\/):[A-Za-z_]\w*/g, '$1{}').replace(/\/+/g, '/');
  if (s.length > 1) s = s.replace(/\/$/, '');
  if (!s.startsWith('/') && s) s = '/' + s;
  return s || '/';
};
const joinPath = (...ps) => normPath(ps.filter(x => x !== null && x !== undefined && x !== '').join('/'));
const rawJoin = (...ps) => ('/' + ps.filter(Boolean).join('/')).replace(/\/+/g, '/').replace(/(.)\/$/, '$1');

// ------------------------------------------------------------------ adapter: symbols for any language
const SYMBOL_RES = {
  python: [[/^[ \t]*class\s+([A-Za-z_]\w*)/gm, 'class'], [/^[ \t]*(?:async\s+)?def\s+([A-Za-z_]\w*)/gm, 'function']],
  csharp: [[/\b(?:class|interface|record|struct|enum)\s+([A-Za-z_]\w*)/g, 'class'], [/^[ \t]*(?:public|private|protected|internal)[^=;(\n]*?\s([A-Za-z_]\w*)\s*\(/gm, 'method']],
  go: [[/^type\s+([A-Za-z_]\w*)\s+(?:struct|interface)/gm, 'class'], [/^func\s+(?:\([^)]*\)\s*)?([A-Za-z_]\w*)/gm, 'function']],
  js: [[/^[ \t]*(?:export\s+(?:default\s+)?)?(?:abstract\s+)?class\s+([A-Za-z_$][\w$]*)/gm, 'class'], [/^[ \t]*(?:export\s+(?:default\s+)?)?(?:async\s+)?function\s*\*?\s*([A-Za-z_$][\w$]*)/gm, 'function'], [/^[ \t]*export\s+(?:const|let|var)\s+([A-Za-z_$][\w$]*)/gm, 'const']],
  kotlin: [[/\b(?:class|interface|object)\s+([A-Za-z_]\w*)/g, 'class'], [/\bfun\s+(?:<[^>]*>\s*)?(?:[\w.]+\.)?([A-Za-z_]\w*)\s*\(/g, 'method']],
  ruby: [[/^[ \t]*(?:class|module)\s+([A-Z][\w:]*)/gm, 'class'], [/^[ \t]*def\s+(?:self\.)?([\w?!]+)/gm, 'method']],
  php: [[/\b(?:class|interface|trait)\s+([A-Za-z_]\w*)/g, 'class'], [/\bfunction\s+([A-Za-z_]\w*)/g, 'function']],
  scala: [[/\b(?:class|object|trait)\s+([A-Za-z_]\w*)/g, 'class'], [/\bdef\s+([A-Za-z_]\w*)/g, 'method']],
  swift: [[/\b(?:class|struct|protocol|enum)\s+([A-Za-z_]\w*)/g, 'class'], [/\bfunc\s+([A-Za-z_]\w*)/g, 'function']],
  rust: [[/\b(?:struct|enum|trait)\s+([A-Za-z_]\w*)/g, 'class'], [/\bfn\s+([A-Za-z_]\w*)/g, 'function']],
};
SYMBOL_RES.tsx = SYMBOL_RES.js;
function genericFacts(src, lang) {
  const res = SYMBOL_RES[lang]; if (!res) return { symbols: [] };
  const { code } = mask(src, lang === 'python' || lang === 'ruby' ? 'none' : lang);
  const text = lang === 'python' || lang === 'ruby' ? src : code;
  const line = lineIndex(src); const symbols = [];
  for (const [re, kind] of res) { re.lastIndex = 0; let m; while ((m = re.exec(text))) { if (/^(if|for|while|switch|catch|return|new)$/.test(m[1])) continue; symbols.push([m[1], kind, line(m.index + m[0].lastIndexOf(m[1]))]); } }
  symbols.sort((a, b) => a[2] - b[2]);
  const imports = [];
  if (lang === 'js' || lang === 'tsx') for (const m of src.matchAll(/(?:import\s[^'"]*?from\s*|import\s*\(\s*|require\s*\(\s*)['"]([^'"]+)['"]/g)) imports.push(m[1]);
  return { symbols, imports };
}

// ------------------------------------------------------------------ adapter: Java (classes, Spring MVC, JAX-RS, JPA, clients, events)
const MAPPING = { GetMapping: 'GET', PostMapping: 'POST', PutMapping: 'PUT', DeleteMapping: 'DELETE', PatchMapping: 'PATCH' };
const JAXRS = new Set(['GET', 'POST', 'PUT', 'DELETE', 'PATCH', 'HEAD', 'OPTIONS']);
const PERM_ANN = new Set(['PreAuthorize', 'PostAuthorize', 'Secured', 'RolesAllowed', 'PermitAll', 'DenyAll']);
const PERM_CALL_RE = /\b(validateHas\w*|hasPermission|checkPermission|hasAuthority|hasAnyAuthority|hasRole|hasAnyRole|isGranted|authorize|assert\w*Permission\w*|check\w*Permission\w*|require\w*Permission\w*|validate\w*Permission\w*|ensure\w*Permission\w*)\s*\(/g;
const LISTEN_ANN = { KafkaListener: ['topics', 'topicPattern', 'value'], RabbitListener: ['queues', 'value'], JmsListener: ['destination', 'value'], SqsListener: ['value', 'queueNames'], StreamListener: ['value', 'target'], JmsListeners: [] };
const PUBLISH_RE = /\b(\w*(?:kafkaTemplate|KafkaTemplate|rabbitTemplate|amqpTemplate|jmsTemplate|streamBridge|sqsTemplate|kafkaProducer|producer))\s*\.\s*(send|convertAndSend|sendDefault|convertSendAndReceive)\s*\(/gi;
const REST_CALL_RE = /\b(\w+)\s*\.\s*(getForObject|getForEntity|postForObject|postForEntity|postForLocation|put|delete|patchForObject|exchange)\s*\(/g;
const WEBCLIENT_RE = /\.\s*(get|post|put|patch|delete)\s*\(\s*\)\s*\.\s*uri\s*\(/g;

function javaFacts(src) {
  const { code, skel } = mask(src, 'java');
  const line = lineIndex(src);
  const pkg = (/\bpackage\s+([\w.]+)\s*;/.exec(code) || [])[1] || '';
  const imports = {}; const staticImports = [];
  for (const m of code.matchAll(/\bimport\s+(static\s+)?([\w.]+?)(\.\*)?\s*;/g)) {
    if (m[1]) staticImports.push(m[2]); else if (!m[3]) imports[m[2].split('.').pop()] = m[2];
  }
  const classes = [];
  function walk(s, e, outer) {
    for (const mem of members(skel, s, e)) {
      const anns = annotations(code, skel, mem.hs, mem.he);
      let declS = mem.hs; for (const a of anns) declS = Math.max(declS, a.end);
      const decl = code.slice(declS, mem.he).replace(/\s+/g, ' ').trim();
      const km = /(?:^|\s)(class|interface|enum|record|@interface)\s+([A-Za-z_$][\w$]*)/.exec(decl);
      if (!km || mem.bs === null) continue;
      const nameAt = declS + code.slice(declS, mem.he).indexOf(km[2]);
      const ext = (/\bextends\s+([\w$.<>, ?]+?)(?:\s+implements\b|\s*$|\s*\()/.exec(decl) || [])[1];
      const impl = (/\bimplements\s+([\s\S]+)$/.exec(decl) || [])[1];
      const splitTypes = t => t ? stripGenerics(t).split(',').map(x => x.trim().split('.').pop()).filter(Boolean) : [];
      const cls = { name: km[2], kind: km[1], line: line(nameAt), endLine: line(mem.be), outer: outer || undefined,
        anns: anns.map(a => ({ name: a.name, line: line(a.at), args: annArgs(code, skel, a) })),
        extends: km[1] === 'interface' ? [] : splitTypes(ext), implements: km[1] === 'interface' ? splitTypes(ext) : splitTypes(impl),
        extendsRaw: ext ? ext.trim() : undefined, fields: [], methods: [], constants: {} };
      classes.push(cls);
      memberBody(cls, mem.bs + 1, mem.be);
    }
  }
  function memberBody(cls, s, e) {
    // enum constants come before the first ';' at the top of an enum body: skip them
    let start = s;
    if (cls.kind === 'enum') { let depth = 0; for (let i = s; i < e; i++) { const c = skel[i]; if ('([{'.includes(c)) depth++; else if (')]}'.includes(c)) depth--; else if (c === ';' && depth === 0) { start = i + 1; break; } if (i === e - 1) start = e; } }
    for (const mem of members(skel, start, e)) {
      const anns = annotations(code, skel, mem.hs, mem.he);
      let declS = mem.hs; for (const a of anns) declS = Math.max(declS, a.end);
      const rawDecl = code.slice(declS, mem.he); const decl = rawDecl.replace(/\s+/g, ' ').trim();
      if (!decl) continue;
      if (/(?:^|\s)(class|interface|enum|record|@interface)\s+[A-Za-z_$]/.test(decl)) { walk(mem.hs, mem.be === null ? mem.he : mem.be + 1, cls.name); continue; }
      const eq = decl.search(/[^=!<>]=[^=]/);
      const paren = decl.indexOf('(');
      if (paren > 0 && (eq < 0 || paren < eq)) {
        const before = decl.slice(0, paren).trim(); const nm = /([A-Za-z_$][\w$]*)$/.exec(before);
        if (!nm || /^(if|for|while|switch|catch|synchronized|return|new|throw)$/.test(nm[1])) continue;
        const pOpen = declS + rawDecl.indexOf('(');
        const pClose = matchClose(skel, pOpen);
        const params = splitTop(code, skel, pOpen + 1, pClose).map(p => {
          const pa = annotations(code, skel, p.s, p.e);
          let ps = p.s; for (const a of pa) ps = Math.max(ps, a.end);
          const t = code.slice(ps, p.e).replace(/\bfinal\b/g, '').replace(/\s+/g, ' ').trim();
          const mm = /^(.*\S)\s+([A-Za-z_$][\w$]*)$/.exec(t);
          return { type: mm ? simpleType(mm[1]) : '', name: mm ? mm[2] : t, anns: pa.map(a => ({ name: a.name, args: annArgs(code, skel, a) })) };
        });
        const m = { name: nm[1], line: line(declS + rawDecl.indexOf(nm[1] + '(') >= declS ? declS + Math.max(0, rawDecl.search(new RegExp('\\b' + nm[1] + '\\s*\\('))) : mem.hs),
          ctor: nm[1] === cls.name, static: /\bstatic\b/.test(before), returns: simpleType(before.replace(/\b(public|private|protected|static|final|abstract|synchronized|default|native)\b/g, '').replace(/<[^>]*>\s*$/, '').replace(new RegExp(nm[1] + '$'), '')),
          anns: anns.map(a => ({ name: a.name, line: line(a.at), args: annArgs(code, skel, a) })), params, calls: [], perms: [], events: [], http: [] };
        if (mem.bs !== null) bodyFacts(m, mem.bs + 1, mem.be);
        m.endLine = line(mem.be === null ? mem.he : mem.be);
        cls.methods.push(m);
        continue;
      }
      // field
      const fd = (eq >= 0 ? decl.slice(0, eq + 1) : decl).trim();
      const fm = /^(.*\S)\s+([A-Za-z_$][\w$]*)$/.exec(fd.replace(/\b(public|private|protected|static|final|transient|volatile)\b/g, ' ').replace(/\s+/g, ' ').trim());
      if (!fm) continue;
      const field = { name: fm[2], type: simpleType(fm[1]), rawType: fm[1].trim(), line: line(declS + Math.max(0, rawDecl.search(new RegExp('\\b' + fm[2] + '\\b')))), static: /\bstatic\b/.test(decl),
        anns: anns.map(a => ({ name: a.name, line: line(a.at), args: annArgs(code, skel, a) })) };
      cls.fields.push(field);
      if (/\bstatic\b/.test(decl) && /\bfinal\b/.test(decl) || cls.kind === 'interface') {
        const init = eq >= 0 ? decl.slice(eq + 2).trim() : null;
        if (init && /^String$/.test(field.type) || init && /^["']/.test(init)) cls.constants[field.name] = init;
      }
    }
  }
  function bodyFacts(m, s, e) {
    const body = skel.slice(s, e), cbody = code.slice(s, e);
    for (const c of body.matchAll(/(?:\bthis\s*\.\s*)?\b([a-z_$][\w$]*)\s*\.\s*([A-Za-z_$][\w$]*)\s*\(/g)) m.calls.push([c[1], c[2]]);
    m.local = [...new Set([...body.matchAll(/(?:(?<![.\w$])|\bthis\s*\.\s*)([a-z_$][\w$]*)\s*\(/g)].map(x => x[1]).filter(x => !/^(if|for|while|switch|catch|synchronized|return|new|throw|super|this|assert)$/.test(x)))];
    m.commands = [...new Set([...cbody.matchAll(/\bnew\s+([A-Z]\w*Builder)\s*\(\s*\)\s*(?:\.\s*\w+\s*\([^()]*\)\s*)*?\.\s*([a-z]\w*)\s*\(/g)].filter(x => !/^(with|set|build)/.test(x[2])).map(x => x[1] + '.' + x[2]))];
    PERM_CALL_RE.lastIndex = 0; let pm;
    while ((pm = PERM_CALL_RE.exec(body))) {
      const open = s + pm.index + pm[0].length - 1; const close = matchClose(skel, open);
      m.perms.push({ call: pm[1], args: code.slice(open + 1, close).replace(/\s+/g, ' ').trim().slice(0, 160), line: line(s + pm.index) });
    }
    PUBLISH_RE.lastIndex = 0;
    while ((pm = PUBLISH_RE.exec(body))) {
      const open = s + pm.index + pm[0].length - 1; const close = matchClose(skel, open);
      const first = splitTop(code, skel, open + 1, close)[0];
      if (first) m.events.push({ kind: 'publish', via: pm[1], topic: first.text, line: line(s + pm.index) });
    }
    for (const pe of cbody.matchAll(/\bpublishEvent\s*\(\s*new\s+([A-Z]\w*)/g)) m.events.push({ kind: 'publish', via: 'application-event', topic: pe[1], line: line(s + pe.index) });
    REST_CALL_RE.lastIndex = 0;
    while ((pm = REST_CALL_RE.exec(body))) {
      if (!/rest|template|client/i.test(pm[1])) continue;
      const open = s + pm.index + pm[0].length - 1; const close = matchClose(skel, open);
      const first = splitTop(code, skel, open + 1, close)[0];
      const verb = /^get/i.test(pm[2]) ? 'GET' : /^post/i.test(pm[2]) ? 'POST' : /^put/i.test(pm[2]) ? 'PUT' : /^delete/i.test(pm[2]) ? 'DELETE' : /^patch/i.test(pm[2]) ? 'PATCH' : null;
      let method = verb;
      if (pm[2] === 'exchange') { const second = splitTop(code, skel, open + 1, close)[1]; const hm = second && /HttpMethod\.(\w+)/.exec(second.text); method = hm ? hm[1] : null; }
      if (first) m.http.push({ method, url: first.text, line: line(s + pm.index), via: pm[1] + '.' + pm[2] });
    }
    WEBCLIENT_RE.lastIndex = 0;
    while ((pm = WEBCLIENT_RE.exec(body))) {
      const open = s + pm.index + pm[0].length - 1; const close = matchClose(skel, open);
      const first = splitTop(code, skel, open + 1, close)[0];
      if (first) m.http.push({ method: pm[1].toUpperCase(), url: first.text, line: line(s + pm.index), via: 'WebClient' });
    }
  }
  walk(0, skel.length, null);
  const symbols = [];
  for (const c of classes) { symbols.push([c.outer ? c.outer + '.' + c.name : c.name, c.kind, c.line]); for (const m of c.methods) symbols.push([c.name + '.' + m.name, m.ctor ? 'constructor' : 'method', m.line]); }
  return { lang: 'java', pkg, imports, staticImports, classes, symbols };
}

// ------------------------------------------------------------------ adapter: TypeScript (classes, Angular components, services, routes)
const NG_DECOS = ['Component', 'Injectable', 'NgModule', 'Directive', 'Pipe'];
function tsFacts(src) {
  const { code, skel } = mask(src, 'ts');
  const line = lineIndex(src);
  const imports = {}, aliases = {};
  for (const m of code.matchAll(/\bimport\s+(?:type\s+)?([\s\S]*?)\s*from\s*['"]([^'"]+)['"]/g)) {
    const spec = m[2]; const what = m[1];
    const br = /\{([\s\S]*)\}/.exec(what);
    if (br) for (const part of br[1].split(',')) { const p = part.trim().replace(/^type\s+/, ''); if (!p) continue; const as = /^(\w+)\s+as\s+(\w+)$/.exec(p); imports[as ? as[2] : p] = spec; if (as) aliases[as[2]] = as[1]; }
    const def = /^([A-Za-z_$][\w$]*)\s*(,|$)/.exec(what.trim()); if (def) imports[def[1]] = spec;
  }
  const decos = [];
  for (const m of skel.matchAll(/@(Component|Injectable|NgModule|Directive|Pipe)\s*\(/g)) {
    const open = m.index + m[0].length - 1; const close = matchClose(skel, open);
    decos.push({ name: m[1], at: m.index, s: open + 1, e: close });
  }
  const classes = []; const fns = [];
  const aliasRe = /\b(?:const|let|var)\s+([A-Za-z_$][\w$]*)\s*=\s*inject\s*\(\s*([A-Za-z_$][\w$]*)/g;
  const globalAliases = {};
  for (const m of skel.matchAll(aliasRe)) globalAliases[m[1]] = m[2];
  function calls(s, e, fields, extraAliases) {
    const body = skel.slice(s, e); const out = []; const http = [];
    const aliases = Object.assign({}, globalAliases, extraAliases || {});
    for (const m of body.matchAll(/\b([a-zA-Z_$][\w$]*)\s*=\s*inject\s*\(\s*([A-Za-z_$][\w$]*)/g)) aliases[m[1]] = m[2];
    for (const m of body.matchAll(/(?:\bthis\s*\.\s*([A-Za-z_$][\w$]*)|\binject\s*\(\s*([A-Za-z_$][\w$]*)\s*\)|(?<![.\w$])([a-zA-Z_$][\w$]*))\s*\.\s*([A-Za-z_$][\w$]*)\s*(?:<[^()]*?>)?\s*\(/g)) {
      const fieldName = m[1], injected = m[2], local = m[3], meth = m[4];
      let type = null, recv = fieldName || local;
      if (injected) type = injected;
      else if (fieldName && fields[fieldName]) type = fields[fieldName];
      else if (local && aliases[local]) type = aliases[local];
      else if (local && fields[local] && fields.__params && fields.__params.has(local)) type = fields[local];
      if (!type && !fieldName) continue;
      const isHttp = (type === 'HttpClient') || (!type && /^http(Client)?$/.test(fieldName || ''));
      if (isHttp && /^(get|post|put|patch|delete|head|options|request|jsonp)$/.test(meth)) {
        const open = s + m.index + m[0].length - 1; const close = matchClose(skel, open);
        const args = splitTop(code, skel, open + 1, close);
        let method = meth.toUpperCase(), urlArg = args[0];
        if (meth === 'request') { method = (unquote(args[0] ? args[0].text : '') || '').toUpperCase() || null; urlArg = args[1]; }
        if (meth === 'jsonp') method = 'GET';
        if (urlArg) http.push({ method, url: urlArg.text.replace(/\s+/g, ' ').slice(0, 300), line: line(s + m.index) });
        continue;
      }
      if (type || fieldName) out.push([type || ('this.' + fieldName), meth, line(s + m.index)]);
    }
    for (const m of body.matchAll(/\bthis\s*\.\s*([A-Za-z_$][\w$]*)\s*\(/g)) out.push(['this', m[1], line(s + m.index)]); // same-class call
    // an HttpClient returned by a helper: this.httpWithoutErrors().get(...)
    for (const m of body.matchAll(/\bthis\s*\.\s*([A-Za-z_$]*[Hh]ttp[\w$]*)\s*\(\s*\)\s*\.\s*(get|post|put|patch|delete|head)\s*(?:<[^()]*?>)?\s*\(/g)) {
      const open = s + m.index + m[0].length - 1; const close = matchClose(skel, open); const args = splitTop(code, skel, open + 1, close);
      if (args[0]) http.push({ method: m[2].toUpperCase(), url: args[0].text.replace(/\s+/g, ' ').slice(0, 300), line: line(s + m.index) });
    }
    return { calls: out, http };
  }
  for (const m of skel.matchAll(/\b(?:export\s+)?(?:default\s+)?(?:abstract\s+)?class\s+([A-Za-z_$][\w$]*)/g)) {
    const nameAt = m.index + m[0].length - m[1].length;
    let j = nameAt + m[1].length; let depth = 0;
    while (j < skel.length) { const c = skel[j]; if (c === '<') depth++; else if (c === '>') depth--; else if (c === '{' && depth <= 0) break; j++; }
    if (j >= skel.length) continue;
    const close = matchClose(skel, j);
    const heading = code.slice(nameAt + m[1].length, j);
    const deco = decos.filter(d => d.e < m.index && !/\bclass\b/.test(skel.slice(d.e, m.index))).pop();
    const cls = { name: m[1], line: line(nameAt), endLine: line(close), extends: ((/\bextends\s+([\w$.]+)/.exec(heading) || [])[1] || '').split('.').pop() || undefined,
      implements: ((/\bimplements\s+([^{]+)/.exec(heading) || [])[1] || '').split(',').map(x => stripGenerics(x).trim()).filter(Boolean), deco: null, fields: {}, methods: [] };
    if (deco) {
      const dtext = code.slice(deco.s, deco.e);
      const prop = k => { const r = new RegExp('\\b' + k + '\\s*:\\s*([\'"`])([^\'"`]*)\\1').exec(dtext); return r ? r[2] : undefined; };
      cls.deco = { name: deco.name, selector: prop('selector'), templateUrl: prop('templateUrl'), inlineTemplate: /\btemplate\s*:/.test(dtext) || undefined, providedIn: prop('providedIn'), standalone: /\bstandalone\s*:\s*true/.test(dtext) || undefined };
      if (deco.name === 'NgModule' || deco.name === 'Component') {
        const im = /\bimports\s*:\s*\[/.exec(skel.slice(deco.s, deco.e));
        if (im) { const o = deco.s + im.index + im[0].length - 1; const c2 = matchClose(skel, o); cls.deco.imports = [...code.slice(o + 1, c2).matchAll(/\b([A-Z][\w$]*)\b/g)].map(x => x[1]); }
      }
    }
    const fields = cls.fields;
    const mems = members(skel, j + 1, close);
    for (const mem of mems) {
      const header = code.slice(mem.hs, mem.he).replace(/@\w+\s*\([^)]*\)/g, ' ').replace(/\s+/g, ' ').trim();
      const inj = /^(?:(?:private|public|protected|readonly|static)\s+)*([A-Za-z_$][\w$]*)\s*[!?]?\s*(?::\s*[^=]+)?=\s*inject\s*\(\s*([A-Za-z_$][\w$]*)/.exec(header);
      if (inj) { fields[inj[1]] = inj[2]; continue; }
      const typed = /^(?:(?:private|public|protected|readonly|static|declare|override)\s+)*([A-Za-z_$][\w$]*)\s*[!?]?\s*:\s*([A-Za-z_$][\w$.]*)\s*(?:<[^=]*>)?\s*(?:=|$)/.exec(header);
      const lit = /^(?:(?:private|public|protected|readonly|static)\s+)*([A-Za-z_$][\w$]*)\s*(?::\s*string\s*)?=\s*(['"`])([^'"`$]*)\2\s*$/.exec(header);
      if (lit && mem.bs === null) { (cls.strs = cls.strs || {})[lit[1]] = lit[3]; continue; }
      if (typed && mem.bs === null) { if (!fields[typed[1]]) fields[typed[1]] = typed[2].split('.').pop(); continue; }
      if (/^constructor\s*\(/.test(header.replace(/^(public|private|protected)\s+/, ''))) {
        const open = mem.hs + code.slice(mem.hs, mem.he).indexOf('('); const pc = matchClose(skel, open);
        const params = new Set();
        for (const p of splitTop(code, skel, open + 1, pc)) {
          const t = p.text.replace(/@\w+\s*\([^)]*\)/g, ' ').replace(/\s+/g, ' ').trim();
          const pm = /^((?:(?:private|public|protected|readonly)\s+)*)([A-Za-z_$][\w$]*)\s*[?]?\s*:\s*([A-Za-z_$][\w$.]*)/.exec(t);
          if (!pm) continue;
          const injectTok = /@Inject\s*\(\s*([A-Za-z_$][\w$]*)\s*\)/.exec(p.text);
          const type = injectTok ? injectTok[1] : pm[3].split('.').pop();
          if (pm[1].trim()) fields[pm[2]] = type; else { fields[pm[2]] = type; params.add(pm[2]); }
        }
        if (mem.bs !== null) { const f2 = Object.assign({}, fields); f2.__params = params; const c = calls(mem.bs + 1, mem.be, f2); cls.methods.push({ name: 'constructor', line: line(mem.hs), endLine: line(mem.be), ...c }); }
        continue;
      }
      if (mem.bs === null) continue;
      const mm = /^(?:(?:public|private|protected|static|async|override|readonly|get|set)\s+)*([A-Za-z_$][\w$]*)\s*(?:<[^>]*>)?\s*(?:\(|=\s*(?:async\s*)?(?:\([^)]*\)|[A-Za-z_$][\w$]*)\s*(?::[^=]*)?=>)/.exec(header);
      if (!mm || /^(if|for|while|switch|catch|function|return)$/.test(mm[1])) continue;
      const c = calls(mem.bs + 1, mem.be, fields);
      const ret = /^\s*return\s+([`'"][^;]*[`'"])\s*;?\s*$/.exec(code.slice(mem.bs + 1, mem.be));
      if (ret) (cls.rets = cls.rets || {})[mm[1]] = ret[1];
      cls.methods.push({ name: mm[1], line: line(mem.hs + code.slice(mem.hs, mem.he).search(/\S/)), endLine: line(mem.be), ...c });
    }
    classes.push(cls);
  }
  // Top-level functions and arrow functions (functional resolvers, guards, interceptors).
  for (const m of skel.matchAll(/^(?:export\s+)?(?:const|let|function)\s+([A-Za-z_$][\w$]*)\b/gm)) {
    if (classes.some(c => line(m.index) >= c.line && line(m.index) <= c.endLine)) continue;
    let j = m.index + m[0].length; const stop = skel.indexOf('\n\n', j) < 0 ? skel.length : skel.length; void stop;
    // the body: the first '{' after '=>' or ')' at depth 0, else to the end of the statement
    let depth = 0, k = j, bodyS = -1;
    for (; k < skel.length; k++) { const c = skel[k]; if (c === '(' || c === '[') depth++; else if (c === ')' || c === ']') depth--; else if (c === '{' && depth === 0) { bodyS = k; break; } else if (c === ';' && depth === 0) break; }
    if (bodyS < 0) continue;
    const head = skel.slice(j, bodyS);
    if (!/=>\s*$|\)\s*(:\s*[^{]*)?$/.test(head) && !/^\s*\(/.test(head)) continue;
    const bodyE = matchClose(skel, bodyS);
    fns.push({ name: m[1], line: line(m.index), endLine: line(bodyE), ...calls(bodyS + 1, bodyE, {}) });
  }
  // Routes: arrays typed Routes / Route[], and arrays passed to RouterModule.forRoot/forChild or provideRouter.
  const routeArrays = [];
  const routeRe = /(?:\b([A-Za-z_$][\w$]*)\s*:\s*(?:Routes|Route\[\])\s*=\s*\[)|(?:\bRouterModule\s*\.\s*(forRoot|forChild)\s*\(\s*\[)|(?:\bprovideRouter\s*\(\s*\[)|(?:\b(?:export\s+)?(?:const|let)\s+([A-Za-z_$][\w$]*(?:ROUTES|Routes|routes))\s*=\s*\[)/g;
  for (const m of skel.matchAll(routeRe)) {
    const open = m.index + m[0].length - 1;
    routeArrays.push({ name: m[1] || m[3] || null, root: m[2] === 'forRoot' || /provideRouter/.test(m[0]) || undefined, line: line(open), routes: parseRoutes(code, skel, open, line) });
  }
  const forRootOf = [...skel.matchAll(/\bRouterModule\s*\.\s*(forRoot|forChild)\s*\(\s*([A-Za-z_$][\w$]*)/g)].map(m => ({ kind: m[1], name: m[2] }));
  const providedRoutes = [...skel.matchAll(/\bprovideRouter\s*\(\s*([A-Za-z_$][\w$]*)/g)].map(m => m[1]);
  for (const ra of routeArrays) { if (forRootOf.some(f => f.kind === 'forRoot' && f.name === ra.name) || providedRoutes.includes(ra.name)) ra.root = true; }
  const symbols = [];
  for (const c of classes) { symbols.push([c.name, c.deco ? c.deco.name.toLowerCase() : 'class', c.line]); for (const m of c.methods) if (m.name !== 'constructor') symbols.push([c.name + '.' + m.name, 'method', m.line]); }
  for (const f of fns) symbols.push([f.name, 'function', f.line]);
  for (const m of skel.matchAll(/^export\s+(?:interface|type|enum)\s+([A-Za-z_$][\w$]*)/gm)) symbols.push([m[1], 'type', line(m.index)]);
  symbols.sort((a, b) => a[2] - b[2]);
  return { lang: 'ts', imports, aliases: Object.keys(aliases).length ? aliases : undefined, classes, fns, routeArrays: routeArrays.length ? routeArrays : undefined, symbols };
}
function parseRoutes(code, skel, open, line) {
  const close = matchClose(skel, open); const out = [];
  for (let j = open + 1; j < close; j++) {
    const c = skel[j];
    if (c === '{') { const e = matchClose(skel, j); const r = parseRoute(code, skel, j, e, line); if (r) out.push(r); j = e; }
    else if (c === '[') { const e = matchClose(skel, j); out.push(...parseRoutes(code, skel, j, line)); j = e; }
  }
  return out;
}
function parseRoute(code, skel, s, e, line) {
  const r = { line: line(s) };
  for (const part of splitTop(code, skel, s + 1, e)) {
    const km = /^['"]?([A-Za-z_$][\w$]*)['"]?\s*:/.exec(part.text); if (!km) continue;
    const key = km[1];
    let vs = part.s; while (vs < part.e && skel[vs] !== ':') vs++; vs++; while (vs < part.e && /\s/.test(skel[vs])) vs++;
    const val = code.slice(vs, part.e).trim();
    if (key === 'path') r.path = unquote(val) ?? val;
    else if (key === 'component') r.component = val.split('.').pop();
    else if (key === 'redirectTo') r.redirectTo = unquote(val) ?? val;
    else if (key === 'loadChildren' || key === 'loadComponent') {
      const im = /import\s*\(\s*['"]([^'"]+)['"]\s*\)/.exec(val); const th = /\.then\s*\(\s*\(?\s*(\w+)\s*\)?\s*=>\s*\1\s*\.\s*(\w+)/.exec(val);
      r[key] = { spec: im ? im[1] : null, name: th ? th[2] : null };
      if (!im) { const id = /^[A-Za-z_$][\w$]*$/.exec(val); if (id) r[key] = { spec: null, name: val }; }
    } else if (key === 'children') { if (skel[vs] === '[') r.children = parseRoutes(code, skel, vs, line); }
    else if (key === 'resolve') { if (skel[vs] === '{') r.resolve = splitTop(code, skel, vs + 1, matchClose(skel, vs)).map(p => (/:\s*([A-Za-z_$][\w$]*)/.exec(p.text) || [])[1]).filter(Boolean); }
    else if (/^can(Activate|ActivateChild|Deactivate|Match|Load)$/.test(key)) { r.guards = (r.guards || []).concat([...val.matchAll(/\b([A-Za-z_$][\w$]*)\b/g)].map(x => x[1]).filter(x => !/^(inject|true|false)$/.test(x))); }
    else if (key === 'data') { const t = /\btitle\s*:\s*['"]([^'"]+)['"]/.exec(val); if (t) r.title = t[1]; const b = /\bbreadcrumb\s*:\s*['"]([^'"]+)['"]/.exec(val); if (b && !r.title) r.title = b[1]; }
  }
  if (r.path === undefined && !r.component && !r.children && !r.loadChildren && !r.loadComponent) return null;
  return r;
}

// ------------------------------------------------------------------ libraries (pom.xml, build.gradle, package.json)
function libFacts(rel, src) {
  const libs = [];
  if (/(^|\/)pom\.xml$/.test(rel)) {
    const props = {}; const pm = /<properties>([\s\S]*?)<\/properties>/.exec(src);
    if (pm) for (const m of pm[1].matchAll(/<([\w.-]+)>([^<]*)<\/\1>/g)) props[m[1]] = m[2].trim();
    for (const m of src.matchAll(/<dependency>([\s\S]*?)<\/dependency>/g)) {
      const g = (/<groupId>([^<]+)</.exec(m[1]) || [])[1], a = (/<artifactId>([^<]+)</.exec(m[1]) || [])[1]; let v = (/<version>([^<]+)</.exec(m[1]) || [])[1];
      if (v) v = v.replace(/\$\{([^}]+)\}/g, (_, k) => props[k] || '${' + k + '}');
      if (g && a) libs.push({ name: g + ':' + a, version: v || null });
    }
  } else if (/(^|\/)build\.gradle(\.kts)?$/.test(rel)) {
    for (const m of src.matchAll(/\b(?:implementation|api|compile|compileOnly|runtimeOnly|testImplementation)\s*\(?\s*['"]([\w.-]+):([\w.-]+)(?::([^'"@]+))?['"]/g)) libs.push({ name: m[1] + ':' + m[2], version: m[3] || null });
  } else if (/(^|\/)package\.json$/.test(rel)) {
    try { const j = JSON.parse(src); for (const k of ['dependencies', 'peerDependencies']) for (const [n, v] of Object.entries(j[k] || {})) libs.push({ name: n, version: v }); } catch { /* not JSON */ }
  }
  return libs.length ? { libs } : null;
}

// ------------------------------------------------------------------ per-file facts, cached by size and time
function factsFor(rel, src) {
  if (/(^|\/)(pom\.xml|build\.gradle(\.kts)?|package\.json)$/.test(rel)) return libFacts(rel, src);
  const lang = langOf(rel); if (!lang) return null;
  try {
    if (lang === 'java') return javaFacts(src);
    if (lang === 'ts') return tsFacts(src);
    return { lang, ...genericFacts(src, lang) };
  } catch (e) { return { lang, error: String(e && e.message || e).slice(0, 120), symbols: [] }; }
}
function gitFiles(repo) {
  try { return execFileSync('git', ['-C', repo, 'ls-files', '-z', '-co', '--exclude-standard'], { encoding: 'utf8', maxBuffer: 256 * 1024 * 1024, stdio: ['ignore', 'pipe', 'ignore'] }).split('\0').filter(Boolean); }
  catch { const out = []; (function walk(d) { for (const e of fs.readdirSync(d, { withFileTypes: true })) { const p = path.join(d, e.name); if (e.isDirectory()) { if (!/^(\.git|node_modules|target|build|dist)$/.test(e.name)) walk(p); } else out.push(path.relative(repo, p).split(path.sep).join('/')); } })(repo); return out; }
}
const wanted = rel => !SKIP_RE.test(rel) && (langOf(rel) || /(^|\/)(pom\.xml|build\.gradle(\.kts)?|package\.json)$/.test(rel)) && !/\.min\.js$/.test(rel);
function readJson(p) { try { return JSON.parse(fs.readFileSync(p, 'utf8')); } catch { return null; } }

function collect(repo, { files, quiet } = {}) {
  const dir = path.join(repo, MAP_DIR);
  const cachePath = path.join(dir, 'cache.json');
  let cache = readJson(cachePath);
  if (!cache || cache.version !== MAP_VERSION || cache.tool !== TOOL_HASH) cache = { version: MAP_VERSION, tool: TOOL_HASH, files: {} };
  const list = (files || gitFiles(repo)).filter(wanted);
  const next = {}; let parsed = 0, reused = 0;
  for (const rel of list) {
    let st; try { st = fs.statSync(path.join(repo, rel)); } catch { continue; }
    if (!st.isFile() || st.size > MAX_FILE_BYTES) continue;
    const prev = cache.files[rel];
    if (prev && prev.size === st.size && prev.mtime === Math.floor(st.mtimeMs)) { next[rel] = prev; reused++; continue; }
    let src; try { src = fs.readFileSync(path.join(repo, rel), 'utf8'); } catch { continue; }
    next[rel] = { size: st.size, mtime: Math.floor(st.mtimeMs), facts: factsFor(rel, src) }; parsed++;
  }
  const removed = Object.keys(cache.files).filter(k => !next[k]).length;
  cache.files = next;
  return { cache, cachePath, parsed, reused, removed, quiet };
}

// ------------------------------------------------------------------ join: from facts to the map
function join(repo, files, opts = {}) {
  const map = { version: MAP_VERSION, repo: path.basename(repo), builtAt: new Date().toISOString(), adapters: [], symbols: {}, tests: {}, endpoints: [], screens: [], components: [], services: [], entities: [], repositories: [], calls: [], events: [], libs: [], links: [], stats: {} };
  const relOf = Object.keys(files);
  const F = rel => files[rel] && files[rel].facts;
  // ---- symbols and tests
  for (const rel of relOf) { const f = F(rel); if (f && f.symbols && f.symbols.length) map.symbols[rel] = f.symbols; }
  // ---- Java index
  const javaFiles = relOf.filter(r => F(r) && F(r).lang === 'java');
  const classIdx = new Map(); // simple name -> [{rel, cls, f}]
  const fqnIdx = new Map();
  for (const rel of javaFiles) { const f = F(rel); for (const c of f.classes || []) { if (!classIdx.has(c.name)) classIdx.set(c.name, []); classIdx.get(c.name).push({ rel, cls: c, f }); fqnIdx.set((f.pkg ? f.pkg + '.' : '') + (c.outer ? c.outer + '.' : '') + c.name, rel); } }
  const constIdx = new Map(); // Class.NAME -> {expr, rel, cls}
  for (const [name, list] of classIdx) for (const { cls, rel, f } of list) for (const [k, v] of Object.entries(cls.constants || {})) { constIdx.set(name + '.' + k, { expr: v, cls: name, f }); if (!constIdx.has('#' + k)) constIdx.set('#' + k, []); constIdx.get('#' + k).push({ expr: v, cls: name, f }); void rel; }
  const resolving = new Set();
  function resolveConst(name, clsName, f) {
    const key = name.includes('.') ? name.split('.').slice(-2).join('.') : clsName + '.' + name;
    let hit = constIdx.get(key);
    if (!hit && !name.includes('.')) {
      // interface constants of the class, static imports, then a unique name in the repo
      const c = (classIdx.get(clsName) || [])[0];
      for (const parent of c ? c.cls.implements.concat(c.cls.extends) : []) { hit = constIdx.get(parent + '.' + name); if (hit) break; }
      if (!hit && f) for (const si of f.staticImports || []) { const parts = si.split('.'); if (parts.pop() === name) { hit = constIdx.get(parts.pop() + '.' + name); if (hit) break; } }
      if (!hit) { const all = constIdx.get('#' + name); if (all && all.length === 1) hit = all[0]; }
    }
    if (!hit || resolving.has(key)) return null;
    resolving.add(key);
    const v = evalStr(hit.expr, n => resolveConst(n, hit.cls, hit.f));
    resolving.delete(key);
    return v;
  }
  const strOf = (expr, cls, f) => evalStr(expr, n => resolveConst(n, cls.name, f));
  const implsOf = name => { const out = []; for (const [, list] of classIdx) for (const x of list) if (x.cls.implements.includes(name) || x.cls.extends.includes(name)) out.push(x); return out; };
  const implCache = new Map(); const impls = n => { if (!implCache.has(n)) implCache.set(n, implsOf(n)); return implCache.get(n); };
  const isRepoType = name => { const list = classIdx.get(name); if (list && list.some(x => x.cls.anns.some(a => a.name === 'Repository') || x.cls.extends.concat(x.cls.implements).some(p => /Repository$|Dao$/.test(p)))) return true; return /(Repository|RepositoryWrapper|Dao)$/.test(name); };
  // ---- data: entities and repositories
  if (javaFiles.length) {
    for (const rel of javaFiles) for (const c of F(rel).classes || []) {
      const ent = c.anns.find(a => a.name === 'Entity'), tbl = c.anns.find(a => a.name === 'Table');
      if (ent) {
        const tname = tbl && (tbl.args.name || tbl.args.value) ? strOf((tbl.args.name || tbl.args.value)[0], c, F(rel)) : null;
        const schema = tbl && tbl.args.schema ? strOf(tbl.args.schema[0], c, F(rel)) : null;
        const columns = [];
        for (const fd of c.fields) {
          if (fd.static || fd.anns.some(a => a.name === 'Transient')) continue;
          const col = fd.anns.find(a => a.name === 'Column' || a.name === 'JoinColumn');
          const rel2 = fd.anns.find(a => /^(ManyToOne|OneToOne|OneToMany|ManyToMany|Embedded|ElementCollection)$/.test(a.name));
          if (rel2 && /^(OneToMany|ManyToMany)$/.test(rel2.name) && !col) { columns.push({ field: fd.name, relation: rel2.name, target: simpleType((/<([^>]+)>/.exec(fd.rawType) || [])[1] || fd.type), line: fd.line }); continue; }
          const cname = col && (col.args.name || col.args.value) ? strOf((col.args.name || col.args.value)[0], c, F(rel)) : null;
          columns.push({ field: fd.name, column: cname || fd.name, implicit: cname ? undefined : true, relation: rel2 ? rel2.name : undefined, target: rel2 ? fd.type : undefined, line: fd.line });
        }
        map.entities.push({ name: c.name, table: tname || c.name, schema: schema || undefined, tableImplicit: tname ? undefined : true, file: rel, line: c.line, extends: c.extends[0], columns });
      }
      if (c.kind === 'interface' && c.extends.concat(c.implements).some(p => /Repository$|Dao$/.test(p)) || c.anns.some(a => a.name === 'Repository')) {
        const g = c.extendsRaw && /<\s*([\w.]+)\s*,/.exec(c.extendsRaw);
        map.repositories.push({ name: c.name, entity: g ? g[1].split('.').pop() : null, file: rel, line: c.line });
      }
    }
    if (map.entities.length) map.adapters.push('jpa');
  }
  const repoEntity = new Map(map.repositories.map(r => [r.name, r.entity]));
  // RepositoryWrapper classes (a class that wraps a repository): entity of the wrapped repository
  for (const [name, list] of classIdx) if (!repoEntity.has(name) && /(RepositoryWrapper|Dao)$/.test(name)) { const fd = list[0].cls.fields.find(x => repoEntity.has(x.type)); if (fd) repoEntity.set(name, repoEntity.get(fd.type)); }
  // ---- services: for a type, its implementing classes' repository fields (one hop)
  const svcRepos = new Map();
  function reposOf(typeName) {
    if (svcRepos.has(typeName)) return svcRepos.get(typeName);
    svcRepos.set(typeName, []);
    const targets = (classIdx.get(typeName) || []).filter(x => x.cls.kind !== 'interface').concat(impls(typeName));
    const out = new Set();
    for (const t of targets) for (const fd of t.cls.fields) if (isRepoType(fd.type)) out.add(fd.type);
    for (const t of targets) for (const m of t.cls.methods) if (m.ctor) for (const p of m.params) if (isRepoType(p.type)) out.add(p.type);
    svcRepos.set(typeName, [...out]);
    return svcRepos.get(typeName);
  }
  const fileOfType = name => { const l = classIdx.get(name); return l && l.length === 1 ? l[0].rel : null; };
  // ---- endpoints: Spring MVC and JAX-RS
  const springSeen = new Set();
  for (const rel of javaFiles) {
    if (TEST_RE.test(rel)) continue;
    const f = F(rel);
    for (const c of f.classes || []) {
      const cAnn = n => c.anns.find(a => a.name === n);
      const feign = cAnn('FeignClient');
      const base = cAnn('RequestMapping') || cAnn('Path');
      const basePaths = base ? ((base.args.value || base.args.path || [''])).map(e => strOf(e, c, f)) : [''];
      const fieldType = {}; for (const fd of c.fields) fieldType[fd.name] = fd.type;
      for (const m of c.methods) if (m.ctor) for (const p of m.params) if (!fieldType[p.name]) fieldType[p.name] = p.type;
      const classPerm = c.anns.filter(a => PERM_ANN.has(a.name)).map(a => '@' + a.name + (a.args.value ? '(' + a.args.value.join(', ') + ')' : ''));
      for (const m of c.methods) {
        let verbs = [], paths = null, kind = null;
        for (const a of m.anns) {
          if (MAPPING[a.name]) { verbs.push(MAPPING[a.name]); paths = (a.args.value || a.args.path || ['']).map(e => strOf(e, c, f)); kind = 'spring'; }
          else if (a.name === 'RequestMapping') { verbs = verbs.concat((a.args.method || []).map(x => x.split('.').pop())); paths = (a.args.value || a.args.path || ['']).map(e => strOf(e, c, f)); kind = 'spring'; }
          else if (JAXRS.has(a.name) && !a.args.value) { verbs.push(a.name); kind = kind || 'jaxrs'; }
          else if (a.name === 'Path') paths = (a.args.value || ['']).map(e => strOf(e, c, f));
          else if (a.name === 'HttpMethod' && a.args.value) { verbs.push(unquote(a.args.value[0]) || a.args.value[0]); kind = 'jaxrs'; }
        }
        if (!kind) continue;
        if (!verbs.length) verbs = [null];
        paths = paths || [''];
        // the handler and the same-class helpers it calls (two hops)
        const reachM = [m];
        for (let k = 0; k < reachM.length && k < 3; k++) for (const nm of reachM[k].local || []) for (const h of c.methods) if (h.name === nm && !h.ctor && !h.anns.some(a => JAXRS.has(a.name) || MAPPING[a.name]) && !reachM.includes(h) && reachM.length < 12) reachM.push(h);
        const allCalls = reachM.flatMap(x => x.calls), allPerms = reachM.flatMap(x => x.perms), commands = [...new Set(reachM.flatMap(x => x.commands || []))];
        const perms = m.anns.filter(a => PERM_ANN.has(a.name)).map(a => '@' + a.name + (a.args.value ? '(' + a.args.value.join(', ') + ')' : '')).concat(classPerm.length && !m.anns.some(a => PERM_ANN.has(a.name)) ? classPerm : [])
          .concat(allPerms.map(p => { const resolved = p.args.split(',').map(x => { const t = x.trim(); if (/^[A-Z][\w$]*\.[A-Z_][\w$]*$|^[A-Z_][A-Z0-9_]+$/.test(t)) { const v = resolveConst(t, c.name, f); return v !== null ? JSON.stringify(v) : t; } return t; }).join(', '); return p.call + '(' + resolved + ')'; }));
        const services = []; const seenSvc = new Set();
        for (const [recv, meth] of allCalls) {
          const t = fieldType[recv]; if (!t || seenSvc.has(t + '.' + meth) || /(SecurityContext|Helper|Serializer)$/.test(t)) continue;
          if (!classIdx.has(t)) continue;
          seenSvc.add(t + '.' + meth); services.push(t + '.' + meth);
        }
        const repos = new Set();
        for (const s of services) { const t = s.split('.')[0]; if (isRepoType(t)) repos.add(t); else for (const r of reposOf(t)) repos.add(r); }
        const entities = [...new Set([...repos].map(r => repoEntity.get(r)).filter(Boolean))];
        if (feign) {
          const fbase = feign.args.path ? strOf(feign.args.path[0], c, f) : '';
          const target = feign.args.name || feign.args.value || feign.args.url;
          for (const v of verbs) for (const p of paths) for (const bp of basePaths) map.calls.push({ method: v, path: joinPath(fbase || '', bp || '', p === null ? '{?}' : p), raw: rawJoin(fbase || '', bp || '', p || ''), base: target ? (unquote(target[0]) ?? target[0]) : null, file: rel, line: m.line, via: c.name + '.' + m.name, kind: 'feign' });
          continue;
        }
        for (const v of verbs) for (const p of paths) for (const bp of basePaths) {
          const raw = rawJoin(bp === null ? '{?}' : bp, p === null ? '{?}' : p);
          map.endpoints.push({ method: v, path: normPath(raw), raw, handler: c.name + '.' + m.name, file: rel, line: m.line, framework: kind,
            permission: perms.length ? [...new Set(perms)] : undefined, commands: commands.length ? commands : undefined, services: services.length ? services : undefined, repositories: repos.size ? [...repos] : undefined, entities: entities.length ? entities : undefined,
            params: m.params.filter(x => x.anns.some(a => /^(QueryParam|RequestParam)$/.test(a.name))).map(x => { const a = x.anns.find(y => /^(QueryParam|RequestParam)$/.test(y.name)); return a.args.value ? (unquote(a.args.value[0]) ?? a.args.value[0]) : x.name; }).filter(Boolean) });
          springSeen.add(kind);
        }
      }
      // outgoing calls and events of every class
      for (const m of c.methods) {
        for (const h of m.http) { const u = strOf(h.url, c, f); const shape = urlShape(h.url, u); map.calls.push({ method: h.method, path: shape.path, raw: shape.raw, base: shape.base, file: rel, line: h.line, via: c.name + '.' + m.name, kind: 'java-http' }); }
        for (const ev of m.events) { const t = ev.via === 'application-event' ? ev.topic : strOf(ev.topic, c, f); map.events.push({ kind: ev.kind, topic: t === null ? ev.topic : t, resolved: t !== null || undefined, via: ev.via, file: rel, line: ev.line, handler: c.name + '.' + m.name }); }
        for (const a of m.anns) {
          if (LISTEN_ANN[a.name]) { const keys = LISTEN_ANN[a.name]; for (const k of keys) for (const e of a.args[k] || []) { const t = strOf(e, c, f); map.events.push({ kind: 'listen', topic: t === null ? e : t, resolved: t !== null || undefined, via: a.name, file: rel, line: m.line, handler: c.name + '.' + m.name }); } }
          if (a.name === 'EventListener' || a.name === 'TransactionalEventListener') { const t = m.params[0] && m.params[0].type; if (t) map.events.push({ kind: 'listen', topic: t, via: 'application-event', file: rel, line: m.line, handler: c.name + '.' + m.name }); }
        }
      }
    }
  }
  if (springSeen.has('spring')) map.adapters.push('spring-mvc'); if (springSeen.has('jaxrs')) map.adapters.push('jax-rs');
  // ---- services (Java): who uses each service type, from endpoints
  // ---- Angular
  const tsFiles = relOf.filter(r => F(r) && F(r).lang === 'ts');
  if (tsFiles.length) angular(map, tsFiles, F, repo, opts);
  // ---- tests: imports (Java FQN, TS relative) and names
  const fileSet = new Set(relOf);
  const byStem = new Map(); for (const r of relOf) { if (TEST_RE.test(r) || !langOf(r)) continue; const st = path.posix.basename(r).replace(/\.[^.]+$/, ''); if (!byStem.has(st)) byStem.set(st, []); byStem.get(st).push(r); }
  const addTest = (src, test) => { if (src === test) return; (map.tests[src] = map.tests[src] || []).includes(test) || map.tests[src].push(test); };
  for (const r of relOf) {
    if (!TEST_RE.test(r) || !langOf(r)) continue;
    const f = F(r);
    const stem = path.posix.basename(r).replace(/\.[^.]+$/, '').replace(/\.(spec|test)$/, '').replace(/(Tests?|IT|Spec)$/, '').replace(/^Test(?=[A-Z])/, '').replace(/^test_|_test$/g, '');
    for (const s of byStem.get(stem) || []) addTest(s, r);
    if (f && f.lang === 'java') {
      for (const fq of Object.values(f.imports || {})) { const t = fqnIdx.get(fq); if (t && !TEST_RE.test(t)) addTest(t, r); }
    } else if (f && (f.lang === 'ts' || f.imports)) {
      const specs = f.lang === 'ts' ? Object.values(f.imports || {}) : f.imports || [];
      for (const spec of new Set(specs)) { const t = resolveTs(r, spec, fileSet, opts.tsPaths); if (t && !TEST_RE.test(t)) addTest(t, r); }
    }
  }
  // ---- data: link table pages written by schema-import
  const tablePages = relOf.length ? listTablePages(repo) : [];
  for (const e of map.entities) {
    const t = e.table.toLowerCase(); const page = tablePages.find(p => { const b = path.posix.basename(p, '.md').toLowerCase(); return b === t || b.endsWith('.' + t) || (e.schema && b === (e.schema + '.' + t).toLowerCase()); });
    if (page) e.page = page;
    e.repositories = map.repositories.filter(r => r.entity === e.name).map(r => r.name);
  }
  // ---- libraries
  for (const rel of relOf) { const f = F(rel); if (f && f.libs) for (const l of f.libs) map.libs.push({ ...l, from: rel }); }
  // ---- internal links (a repo that calls its own endpoints, or a full-stack repo)
  const cfg = opts.config || {};
  if (map.calls.length && map.endpoints.length) for (const c of map.calls) { const l = matchCall(c, [{ repo: map.repo, endpoints: map.endpoints }], cfg, map.repo); if (l.status !== 'unmatched') map.links.push({ call: callKey(c), ...l }); }
  // implementations of the service types endpoints use, so a lookup on ServiceImpl.java finds its endpoints
  map.implementsOf = {};
  for (const t of new Set(map.endpoints.flatMap(e => (e.services || []).map(x => x.split('.')[0])))) { const im = impls(t).map(x => x.cls.name); if (im.length) for (const i of im) (map.implementsOf[i] = map.implementsOf[i] || []).push(t); }
  map.stats = { files: relOf.length, symbols: Object.values(map.symbols).reduce((n, s) => n + s.length, 0), endpoints: map.endpoints.length, screens: map.screens.length, components: map.components.length, entities: map.entities.length, repositories: map.repositories.length, calls: map.calls.length, events: map.events.length, testedFiles: Object.keys(map.tests).length,
    unresolvedPaths: map.endpoints.filter(e => e.raw.includes('{?}')).length };
  return map;
}
function listTablePages(repo) {
  const out = [];
  for (const d of ['docs/context/data/tables', 'context/data/tables']) { try { for (const f of fs.readdirSync(path.join(repo, d))) if (f.endsWith('.md')) out.push(d + '/' + f); } catch { /* none */ } }
  try { for (const svc of fs.readdirSync(path.join(repo, 'docs/context/data'), { withFileTypes: true })) if (svc.isDirectory() && svc.name !== 'tables') { const d = 'docs/context/data/' + svc.name + '/tables'; try { for (const f of fs.readdirSync(path.join(repo, d))) if (f.endsWith('.md')) out.push(d + '/' + f); } catch { /* none */ } } } catch { /* none */ }
  return out;
}
// The shape of a URL expression: '/clients/' + id → /clients/{}; `${environment.apiUrl}/x/${id}` → base environment.apiUrl, /x/{}.
function urlShape(expr, evaluated) {
  if (evaluated !== null && evaluated !== undefined) return { path: normPath(evaluated), raw: evaluated.split('?')[0], base: /^https?:\/\//.test(evaluated) ? evaluated.replace(/^(https?:\/\/[^/]+).*$/, '$1') : null };
  let e = String(expr).trim(), base = null;
  const parts = [];
  if (/^`[\s\S]*`$/.test(e)) {
    const inner = e.slice(1, -1); let i = 0, text = '';
    while (i < inner.length) { if (inner[i] === '$' && inner[i + 1] === '{') { const end = skipExpr(inner, i + 2); parts.push({ lit: text }); text = ''; parts.push({ expr: inner.slice(i + 2, end - 1).trim() }); i = end; continue; } text += inner[i]; i++; }
    parts.push({ lit: text });
  } else {
    let depth = 0, start = 0, q = null;
    for (let i = 0; i < e.length; i++) { const c = e[i]; if (q) { if (c === '\\') i++; else if (c === q) q = null; continue; } if (c === '"' || c === "'" || c === '`') q = c; else if ('([{'.includes(c)) depth++; else if (')]}'.includes(c)) depth--; else if (c === '+' && depth === 0) { parts.push(e.slice(start, i).trim()); start = i + 1; } }
    parts.push(e.slice(start).trim());
    for (let k = 0; k < parts.length; k++) { const u = unquote(parts[k]); parts[k] = u !== null && !/^`/.test(parts[k]) ? { lit: u } : /^`/.test(parts[k]) ? { lit: urlShape(parts[k]).raw } : { expr: parts[k] }; }
  }
  let raw = '';
  parts.forEach((p, k) => {
    if (p.lit !== undefined) { raw += p.lit; return; }
    if (k === 0 || (k === 1 && parts[0].lit === '')) { if (!raw) { base = p.expr; return; } }
    raw += '{}';
  });
  raw = raw.split('?')[0].replace(/([A-Za-z0-9_-])\{\}$/, '$1'); // `/clients${query}`: the value is a query string
  if (!raw && base) return { path: null, raw: '', base, dynamic: true };
  if (!raw) return { path: null, raw: '', base: null, dynamic: true, expr: e.slice(0, 80) };
  return { path: normPath(raw), raw, base };
}

// ------------------------------------------------------------------ Angular join: routes → components → services → HTTP calls
function readTsPaths(repo) {
  for (const name of ['tsconfig.json', 'tsconfig.base.json', 'tsconfig.app.json']) {
    let t; try { t = fs.readFileSync(path.join(repo, name), 'utf8'); } catch { continue; }
    t = mask(t, 'ts').code.replace(/,(\s*[}\]])/g, '$1');
    try { const j = JSON.parse(t); const co = j.compilerOptions || {}; return { baseUrl: co.baseUrl || null, paths: co.paths || {} }; } catch { /* next */ }
  }
  return { baseUrl: null, paths: {} };
}
function resolveTs(fromRel, spec, fileSet, tsPaths) {
  if (!spec) return null;
  const tryFile = p => { p = path.posix.normalize(p); for (const c of [p, p + '.ts', p + '.tsx', p + '.js', p + '/index.ts', p + '/index.js']) if (fileSet.has(c)) return c; return null; };
  if (spec.startsWith('.')) return tryFile(path.posix.join(path.posix.dirname(fromRel), spec));
  const tp = tsPaths || {};
  for (const [pat, targets] of Object.entries(tp.paths || {})) {
    const star = pat.endsWith('*'); const pre = star ? pat.slice(0, -1) : pat;
    if (star ? spec.startsWith(pre) : spec === pat) for (const t of targets) { const r = tryFile(path.posix.join(tp.baseUrl || '.', star ? t.replace('*', spec.slice(pre.length)) : t)); if (r) return r; }
  }
  if (tp.baseUrl) { const r = tryFile(path.posix.join(tp.baseUrl, spec)); if (r) return r; }
  return tryFile('src/' + spec);
}
function angular(map, tsFiles, F, repo, opts) {
  const fileSet = new Set(Object.keys(opts.allFiles || {}).concat(tsFiles));
  const tsPaths = opts.tsPaths || readTsPaths(repo); opts.tsPaths = tsPaths;
  const classAt = new Map(); // name -> [{rel, cls}]
  const fnAt = new Map();
  for (const rel of tsFiles) { const f = F(rel); for (const c of f.classes || []) { if (!classAt.has(c.name)) classAt.set(c.name, []); classAt.get(c.name).push({ rel, cls: c, f }); } for (const fn of f.fns || []) { if (!fnAt.has(fn.name)) fnAt.set(fn.name, []); fnAt.get(fn.name).push({ rel, fn, f }); } }
  // the class a name refers to in a file: its import, else the only one in the repo
  const lookup = (name0, fromRel, idx) => {
    const f = F(fromRel); const spec = f && f.imports && f.imports[name0];
    const name = (f && f.aliases && f.aliases[name0]) || name0;
    const list = idx.get(name) || [];
    if (spec) { const target = resolveTs(fromRel, spec, fileSet, tsPaths); const hit = list.find(x => x.rel === target); if (hit) return hit; }
    const local = list.find(x => x.rel === fromRel); if (local) return local;
    return list.length === 1 ? list[0] : null;
  };
  // service methods → HTTP calls (with one hop inside the same service)
  const svcCalls = new Map(); // "Service.method" -> [{method, path, raw, base, file, line}]
  for (const rel of tsFiles) {
    const f = F(rel);
    for (const c of f.classes || []) for (const m of c.methods) {
      const list = [];
      for (const h of m.http) {
        let url = h.url;
        if (c.rets) url = url.replace(/\$\{\s*this\.([A-Za-z_$][\w$]*)\s*\([^()]*\)\s*\}/g, (x, k) => { const r = c.rets[k]; const u = r && (/^`/.test(r) ? r.slice(1, -1) : unquote(r)); return u !== null && u !== undefined ? u : x; });
        if (c.strs) url = url.replace(/\$\{\s*this\.([A-Za-z_$][\w$]*)\s*\}/g, (x, k) => c.strs[k] !== undefined ? c.strs[k] : x).replace(/^this\.([A-Za-z_$][\w$]*)\s*\+/, (x, k) => c.strs[k] !== undefined ? JSON.stringify(c.strs[k]) + ' +' : x).replace(/^this\.([A-Za-z_$][\w$]*)$/, (x, k) => c.strs[k] !== undefined ? JSON.stringify(c.strs[k]) : x);
        const sh = urlShape(url, null);
        let shape = sh;
        if (sh.dynamic && /^(this\.)?[A-Za-z_$][\w$.]*$/.test(h.url)) shape = { ...sh, expr: h.url };
        const call = { method: h.method, path: shape.path, raw: shape.raw, base: shape.base, dynamic: shape.dynamic || undefined, file: rel, line: h.line, via: c.name + '.' + m.name, kind: 'angular-http' };
        list.push(call); map.calls.push(call);
      }
      svcCalls.set(c.name + '.' + m.name + '@' + rel, list);
    }
  }
  const httpOfMethod = (svc, meth, seen = new Set()) => {
    const key = meth + '@' + svc.rel; if (seen.has(key)) return []; seen.add(key);
    const direct = svcCalls.get(svc.cls.name + '.' + meth + '@' + svc.rel) || [];
    const m = svc.cls.methods.find(x => x.name === meth); if (!m) return direct;
    const more = [];
    for (const [t, mm] of m.calls) if (t === 'this') more.push(...httpOfMethod(svc, mm, seen)); // this.helper(): same class
    return direct.concat(more);
  };
  // what a class or function calls, through injected services, down to HTTP calls
  function reach(calls, fromRel) {
    const services = new Set(); const http = [];
    for (const [type, meth] of calls) {
      if (type === 'this' || type.startsWith('this.')) continue;
      const svc = lookup(type, fromRel, classAt); if (!svc) continue;
      services.add(type);
      for (const h of httpOfMethod(svc, meth)) http.push({ ...h, viaService: type + '.' + meth });
    }
    return { services: [...services], http };
  }
  const componentRows = new Map();
  for (const rel of tsFiles) for (const c of F(rel).classes || []) {
    if (!c.deco) continue;
    if (c.deco.name === 'Component') {
      const allCalls = c.methods.flatMap(m => m.calls);
      const r = reach(allCalls, rel);
      const injected = Object.values(c.fields).filter(t => t !== 'HttpClient' && /^[A-Z]/.test(t) && classAt.has(t));
      const row = { name: c.name, file: rel, line: c.line, selector: c.deco.selector, template: c.deco.templateUrl ? path.posix.normalize(path.posix.join(path.posix.dirname(rel), c.deco.templateUrl)) : undefined,
        standalone: c.deco.standalone, services: [...new Set(injected.concat(r.services))], calls: dedupeCalls(r.http), routes: [] };
      map.components.push(row); componentRows.set(c.name + '@' + rel, row);
    } else if (c.deco.name === 'Injectable') {
      const httpCount = c.methods.reduce((n, m) => n + m.http.length, 0);
      if (httpCount || /Service$/.test(c.name)) map.services.push({ name: c.name, file: rel, line: c.line, methods: c.methods.filter(m => m.http.length).map(m => ({ name: m.name, line: m.line, calls: m.http.length })), httpCalls: httpCount });
    }
  }
  // routes: compose lazy modules into full paths
  const routeFiles = tsFiles.filter(r => F(r).routeArrays);
  const routesOfFile = new Map(routeFiles.map(r => [r, F(r).routeArrays]));
  function routesForLazy(fromRel, lz) {
    if (!lz) return { rel: null, routes: [] };
    let target = lz.spec ? resolveTs(fromRel, lz.spec, fileSet, tsPaths) : null;
    if (!target && lz.name) { const hit = lookup(lz.name, fromRel, classAt) || lookup(lz.name, fromRel, fnAt); if (hit) target = hit.rel; }
    if (!target) return { rel: null, routes: [] };
    const ra = routesOfFile.get(target);
    if (ra) { const named = lz.name ? ra.find(a => a.name === lz.name) : null; return { rel: target, routes: named ? named.routes : ra.flatMap(a => a.routes) }; }
    // an NgModule: the routing module it imports
    const f = F(target);
    for (const c of f.classes || []) if (c.deco && c.deco.name === 'NgModule') for (const imp of c.deco.imports || []) {
      const hit = lookup(imp, target, classAt); if (hit && routesOfFile.has(hit.rel)) return { rel: hit.rel, routes: routesOfFile.get(hit.rel).flatMap(a => a.routes) };
    }
    return { rel: target, routes: [], component: lz.name };
  }
  const lazyTargets = new Set();
  for (const r of routeFiles) (function scan(list) { for (const x of list) { if (x.loadChildren) { const t = routesForLazy(r, x.loadChildren); if (t.rel) lazyTargets.add(t.rel); } if (x.children) scan(x.children); } })(routesOfFile.get(r).flatMap(a => a.routes));
  let roots = routeFiles.filter(r => routesOfFile.get(r).some(a => a.root));
  if (!roots.length) roots = routeFiles.filter(r => !lazyTargets.has(r));
  const visited = new Set();
  function walk(list, prefix, rel, inherited, depth) {
    if (depth > 12) return;
    for (const x of list) {
      const full = x.path === undefined ? prefix : rawJoin(prefix, x.path);
      const resolvers = (inherited.resolvers || []).concat(x.resolve || []);
      const guards = (inherited.guards || []).concat(x.guards || []);
      const title = x.title || inherited.title;
      if (x.component || x.loadComponent) {
        let comp = null, compRel = null;
        if (x.component) { const hit = lookup(x.component, rel, classAt); if (hit) { comp = hit.cls.name; compRel = hit.rel; } else comp = x.component; }
        else { const t = routesForLazy(rel, x.loadComponent); compRel = t.rel; comp = x.loadComponent.name || (compRel && (F(compRel).classes || []).find(c => c.deco && c.deco.name === 'Component') || {}).name || null; }
        const row = componentRows.get(comp + '@' + compRel);
        const resolverReach = resolvers.map(n => { const cl = lookup(n, rel, classAt); if (cl) return { name: n, file: cl.rel, ...reach(cl.cls.methods.flatMap(m => m.calls), cl.rel) }; const fn = lookup(n, rel, fnAt); if (fn) return { name: n, file: fn.rel, ...reach(fn.fn.calls, fn.rel) }; return { name: n, file: null, services: [], http: [] }; });
        const calls = dedupeCalls((row ? row.calls : []).concat(resolverReach.flatMap(r => r.http)));
        const screen = { route: full || '/', component: comp, componentFile: compRel || undefined, routingFile: rel, line: x.line, title: title || undefined,
          template: row && row.template, resolvers: resolverReach.length ? resolverReach.map(r => ({ name: r.name, file: r.file || undefined })) : undefined, guards: guards.length ? [...new Set(guards)] : undefined,
          services: [...new Set((row ? row.services : []).concat(resolverReach.flatMap(r => r.services)))], calls };
        map.screens.push(screen);
        if (row) row.routes.push(screen.route);
      }
      if (x.redirectTo !== undefined && !x.component && !x.children && !x.loadChildren) continue;
      const inh = { resolvers: x.component ? [] : resolvers, guards, title };
      if (x.children) walk(x.children, full, rel, inh, depth + 1);
      if (x.loadChildren) { const t = routesForLazy(rel, x.loadChildren); if (t.rel && !visited.has(t.rel + '|' + full)) { visited.add(t.rel + '|' + full); walk(t.routes, full, t.rel, inh, depth + 1); } }
    }
  }
  for (const r of roots) walk(routesOfFile.get(r).flatMap(a => a.routes), '', r, {}, 0);
  // routing files never reached from a root (unusual set-ups): their routes with a partial path
  const reached = new Set(map.screens.map(s => s.routingFile));
  for (const r of routeFiles) if (!reached.has(r) && !roots.includes(r)) walk(routesOfFile.get(r).flatMap(a => a.routes), '…', r, {}, 0);
  if (map.screens.length || map.components.length) map.adapters.push('angular');
}
const callKey = c => `${c.method || '*'} ${c.path || c.raw || '?'} @${c.file}:${c.line}`;
function dedupeCalls(list) { const seen = new Set(); const out = []; for (const c of list) { const k = (c.method || '') + ' ' + (c.path || c.raw) + ' ' + (c.viaService || c.via); if (seen.has(k)) continue; seen.add(k); out.push({ method: c.method, path: c.path, raw: c.raw, base: c.base || undefined, via: c.viaService || c.via, file: c.file, line: c.line, dynamic: c.dynamic }); } return out; }

// ------------------------------------------------------------------ matching calls to endpoints
// rules: [{ from?, base?, to, strip?, prefix? }]. A call from repo `from` (any if missing) whose base matches `base`
// ('*' or missing = any) has `strip` removed from the start of its path and `prefix` added, then is matched against the
// endpoints of repo `to`. Status: exact (no change needed), prefix (a rule changed the path), ambiguous, unmatched.
function segMatch(callPath, epPath) {
  const a = callPath.split('/').filter(Boolean), b = epPath.split('/').filter(Boolean);
  if (a.length !== b.length) return -1;
  let score = 0;
  for (let i = 0; i < a.length; i++) {
    if (a[i] === b[i]) score += 2;
    else if (b[i] === '{}') score += 1;
    else if (a[i] === '{}') score += 0.25; // a value in the call where the endpoint has a fixed word: possible, never certain
    else if (a[i].toLowerCase() === b[i].toLowerCase()) score += 1.5;
    else return -1;
  }
  return a.length && score / a.length < 1.4 ? -1 : score; // mostly placeholders on one side or the other: not a match
}
function bestMatches(call, path0, endpoints) {
  let best = -1, hits = [];
  for (const e of endpoints) {
    if (call.method && e.method && call.method !== e.method) continue;
    const s = segMatch(path0, e.path); if (s < 0) continue;
    if (s > best) { best = s; hits = [e]; } else if (s === best) hits.push(e);
  }
  return hits;
}
function matchCall(call, providers, cfg, fromRepo) {
  if (!call.path) return { status: 'unmatched', reason: call.base ? 'path built at runtime from ' + call.base : 'URL built at runtime' };
  const knownBase = (cfg.rules || []).some(r => r.base && r.base !== '*' && r.base === call.base);
  if (call.base && !knownBase && !/^https?:/.test(call.base)) return { status: 'unmatched', reason: `starts with ${call.base}: add a rule for this base in the map settings` };
  const rules = (cfg.rules || []).filter(r => (!r.from || r.from === fromRepo) && (!r.base || r.base === '*' || r.base === call.base));
  const tries = [];
  for (const r of rules) {
    let p = call.path;
    if (r.strip) { const s = normPath(r.strip); if (p === s || p.startsWith(s + '/')) p = p.slice(s.length) || '/'; else if (r.strip) continue; }
    if (r.prefix) p = joinPath(r.prefix, p);
    const prov = providers.filter(x => !r.to || x.repo === r.to);
    tries.push({ p, prov, rule: r, changed: p !== call.path });
  }
  tries.push({ p: call.path, prov: providers, rule: null, changed: false }); // as written, after the rules
  for (const t of tries) {
    const hits = [];
    for (const pv of t.prov) for (const e of bestMatches(call, t.p, pv.endpoints)) hits.push({ repo: pv.repo, e, score: segMatch(t.p, e.path) });
    if (!hits.length) continue;
    const top = Math.max(...hits.map(h => h.score)); const best = hits.filter(h => h.score === top);
    const guessed = best.some(h => h.e.path.split('/').some((seg, i) => seg !== '{}' && t.p.split('/')[i] === '{}'));
    const uniq = [...new Map(best.map(h => [h.repo + ' ' + h.e.method + ' ' + h.e.path + ' ' + h.e.handler, h])).values()];
    const to = h => ({ repo: h.repo, method: h.e.method, path: h.e.path, handler: h.e.handler, file: h.e.file, line: h.e.line });
    if (uniq.length > 1 || guessed) return { status: 'ambiguous', candidates: uniq.slice(0, 5).map(to), rule: t.rule ? ruleName(t.rule) : undefined };
    return { status: t.changed ? 'prefix' : 'exact', endpoint: to(uniq[0]), rule: t.rule && t.changed ? ruleName(t.rule) : undefined };
  }
  return { status: 'unmatched', reason: 'no endpoint with this method and path' + (rules.length ? ' after the rules' : '') };
}
const ruleName = r => [r.from && 'from ' + r.from, r.base && r.base !== '*' && 'base ' + r.base, r.strip && 'strip ' + r.strip, r.prefix && 'prefix ' + r.prefix, r.to && 'to ' + r.to].filter(Boolean).join(', ');
// For unmatched calls: a prefix that would match many of them (shown as a suggestion, never applied).
function suggestRules(calls, providers) {
  const out = [];
  for (const pv of providers) {
    const prefixes = new Map();
    for (const e of pv.endpoints) { const segs = e.path.split('/').filter(Boolean); for (let k = 1; k <= 2 && k < segs.length; k++) { const pre = '/' + segs.slice(0, k).join('/'); if (!pre.includes('{}')) prefixes.set(pre, 0); } }
    // count only calls whose fixed words meet the endpoint's fixed words (a prefix that only fills placeholders proves nothing)
    const solid = (c, pre) => bestMatches(c, joinPath(pre, c.path), pv.endpoints).some(e => { const a = c.path.split('/').filter(Boolean), b = e.path.split('/').filter(Boolean).slice(-a.length); return a.some((x, i) => x !== '{}' && x === b[i]); });
    for (const pre of prefixes.keys()) { let n = 0; for (const c of calls) if (c.path && solid(c, pre)) n++; prefixes.set(pre, n); }
    const best = [...prefixes.entries()].sort((a, b) => b[1] - a[1])[0];
    if (best && best[1] >= Math.max(3, calls.length * 0.2)) out.push({ to: pv.repo, prefix: best[0], wouldMatch: best[1], of: calls.length });
  }
  return out;
}

// ------------------------------------------------------------------ contract (committed)
function contractOf(map) {
  const uniq = (list, key) => [...new Map(list.map(x => [key(x), x])).values()];
  return {
    version: MAP_VERSION, repo: map.repo,
    provides: uniq(map.endpoints.map(e => ({ method: e.method, path: e.path, handler: e.handler, file: e.file })), x => x.method + ' ' + x.path + ' ' + x.handler).sort((a, b) => (a.path + a.method).localeCompare(b.path + b.method)),
    calls: uniq(map.calls.filter(c => c.path).map(c => ({ method: c.method, path: c.path, base: c.base || undefined, from: c.file })), x => x.method + ' ' + x.path + ' ' + x.from).sort((a, b) => (a.path + (a.method || '') + a.from).localeCompare(b.path + (b.method || '') + b.from)),
    events: { publishes: [...new Set(map.events.filter(e => e.kind === 'publish' && e.via !== 'application-event' && (e.resolved || /^\$\{/.test(e.topic))).map(e => e.topic))].sort(), listens: [...new Set(map.events.filter(e => e.kind === 'listen' && e.via !== 'application-event' && (e.resolved || /^\$\{/.test(e.topic))).map(e => e.topic))].sort() },
    tables: uniq(map.entities.map(e => ({ name: e.schema ? e.schema + '.' + e.table : e.table, entity: e.name })), x => x.name).sort((a, b) => a.name.localeCompare(b.name)),
    libs: uniq(map.libs.filter(l => !TEST_RE.test(l.from)).map(l => ({ name: l.name, version: l.version || undefined })), x => x.name + '@' + x.version).sort((a, b) => a.name.localeCompare(b.name)),
  };
}

// ------------------------------------------------------------------ build, load, lookup
function build(repo, opts = {}) {
  const t0 = Date.now();
  const { cache, cachePath, parsed, reused, removed } = collect(repo, opts);
  const rulesKey = JSON.stringify((opts.config && opts.config.rules) || []);
  if (!parsed && !removed && opts.reuse) { const old = load(repo); if (old && old.version === MAP_VERSION && old.tool === TOOL_HASH && old.rulesKey === rulesKey) return old; }
  const map = join(repo, cache.files, { config: opts.config, allFiles: cache.files });
  map.stats.parsed = parsed; map.stats.reused = reused; map.stats.ms = Date.now() - t0; map.tool = TOOL_HASH; map.rulesKey = rulesKey;
  try { map.head = execFileSync('git', ['-C', repo, 'rev-parse', 'HEAD'], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim(); } catch { /* not a git repo */ }
  if (opts.write !== false) {
    const dir = path.join(repo, MAP_DIR); fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(cachePath, JSON.stringify(cache));
    fs.writeFileSync(path.join(dir, 'map.json'), JSON.stringify(map));
    if (opts.contract !== false && (map.endpoints.length || map.calls.length || map.events.length || map.entities.length)) {
      const cp = path.join(dir, 'contract.json'); const text = JSON.stringify(contractOf(map), null, 2) + '\n';
      let old = null; try { old = fs.readFileSync(cp, 'utf8'); } catch { /* new */ }
      if (old !== text) fs.writeFileSync(cp, text);
      map.contractChanged = old !== text;
    }
    const gi = path.join(dir, '.gitignore');
    if (!fs.existsSync(gi)) fs.writeFileSync(gi, '# Built by context-tools map; only contract.json is committed\n*\n!.gitignore\n!contract.json\n');
  }
  return map;
}
function load(repo) { return readJson(path.join(repo, MAP_DIR, 'map.json')); }
// Fresh map: rebuilt incrementally when a file changed since the last build (fast: only changed files are parsed).
function fresh(repo, opts = {}) {
  const map = load(repo);
  if (map && map.version === MAP_VERSION && opts.noRefresh) return map;
  if (!map && opts.ifExists) return null;
  return build(repo, { reuse: true, ...opts, contract: opts.contract === undefined ? false : opts.contract });
}
function contractFor(dir) { const m = load(dir); if (m) return { contract: contractOf(m), map: m }; const c = readJson(path.join(dir, MAP_DIR, 'contract.json')); return c ? { contract: c, map: null } : null; }

module.exports = { MAP_VERSION, MAP_DIR, build, load, fresh, join, contractOf, contractFor, matchCall, suggestRules, normPath, segMatch, urlShape, factsFor, javaFacts, tsFacts, TEST_RE, callKey };
