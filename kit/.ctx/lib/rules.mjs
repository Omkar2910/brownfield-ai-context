// Business rules: docs/catalog/rules.md is written by people and their AI tool, and this file checks it against the code.
// The program finds the places where the code decides something. It never writes a rule itself.
import fs from 'node:fs';
import path from 'node:path';
import { read, listFiles, isAside, isTest, isCode, readJson, git } from './repo.mjs';
import { rows, RULES } from './pages.mjs';
import { around as methodAt } from './feature.mjs';

export const SAVED = '.ctx/rules.json';
const COMMENT = /^\s*(\/\/|\*|\/\*|#(?!\[)|--|<!--)/;
const TECHNICAL = /\b(IllegalState|IllegalArgument|Runtime|IO|UncheckedIO|UnsupportedOperation|NotImplemented|NullPointer|ArgumentNull|Interrupted|Assertion|Json\w*|Parse|ClassCast)(Exception|Error)\b|not_?found|\b404\b/i;
// Places where code usually decides something for the business. The first kind that fits a line counts.
const KINDS = [
  ['refusal', /\bthrow\s+(?!\w+\s*;)|\braise\s+\w+\(|\breturn\s+(?:this\.)?(?:BadRequest|Conflict|Forbid|UnprocessableEntity|ValidationProblem)\(|HttpStatus\.(?:BAD_REQUEST|CONFLICT|FORBIDDEN|UNPROCESSABLE\w*|PRECONDITION\w*)|ResponseEntity\.badRequest|\.(?:status|sendStatus)\((?:400|403|409|412|422)\)|\.(?:rejectValue|addActionError|addFieldError|AddModelError)\(|\badd(?:Flash)?Attribute\(\s*"(?:message|msg|error\w*)"\s*,\s*"[^"]*\b(?:not|only|must|cannot|can't|invalid|already|required|never|no)\b/],
  ['state', /\bset(?!Bill|Ship|Home)(?:\w*State|\w*Status)\s*\(|\b(?!Http)\w*(?:State|Status)\.[A-Z][A-Z_]+\b|\b(?:\w*[sS]tate|\w*[sS]tatus)(?:\(\))?\s*(?:={2,3}|!==?|\.equals)\s*\(?\s*["'A-Z]/],
  ['data check', /@(?:NotNull|NotBlank|NotEmpty|Size|Min|Max|Decimal(?:Min|Max)|Digits|Pattern|Email|Past\w*|Future\w*|Positive\w*|Negative\w*|Valid[A-Z]\w*|Length|Range)\b|\[(?:Required|Range|StringLength|MaxLength|MinLength|RegularExpression|EmailAddress)\b|\bValidators\.\w+|\bCHECK\s*\(/],
  ['limit', /\b\w*(?:MAX|MIN|LIMIT|THRESHOLD|RATE|FEE|PERCENT|QUOTA)\w*\s*=\s*[^=]*\d|[^-=<>][<>]=?\s*\d{2,}\b|\bMath\.(?:min|max)\(/],
  ['calculation', /\.(?:multiply|divide|setScale)\(|\bRoundingMode\./],
  ['date', /\.(?:isBefore|isAfter|(?:plus|minus)(?:Days|Weeks|Months|Years))\(/],
];

export function points(root, cfg, only = []) {
  const out = [];
  for (const f of listFiles(root, cfg)) {
    if (!isCode(f) || isTest(f) || f.startsWith('.ctx/') || isAside(f) || /(^|\/)scripts?\//i.test(f) || (only.length && !only.some((x) => f === x || f.startsWith(`${x.replace(/\/$/, '')}/`) || f.endsWith(`/${x}`)))) continue;
    let fn = ''; read(root, f).split('\n').forEach((l, i) => {
      const h = l.replace(/@\w+(?:\((?:[^()]|\([^()]*\))*\))?/g, '').replace(/\/\/.*$/, ''), m = h.match(/^\s*(?:(?:public|private|protected|static|final|async|override|export|function|def|suspend|fun)\s+)+(?:[\w<>,.?[\] ]+\s+)?(\w+)\s*\(/) || h.match(/^\s*(?!return\b|throw\b|new\b|else\b|await\b)[A-Za-z][\w.]*(?:<.*>)?(?:\[\])?\s+(\w+)\s*\([^;=]*[({,)]\s*$/) || h.match(/^\s{2,4}(\w+)\s*\([^;]*\)\s*(?::\s*[\w<>[\]| ]+)?\s*\{\s*$/); if (m && !/^(if|for|while|switch|catch|constructor)$/.test(m[1])) fn = m[1];
      if (COMMENT.test(l) || l.length > 400 || /^\s*import\b/.test(l)) return; // an annotation can demand something, but it does not refuse
      const k = KINDS.find(([, re]) => re.test(l)); if (!k || (k[0] === 'refusal' && (TECHNICAL.test(l) || /^\s*@/.test(l)))) return;
      out.push({ file: f, line: i + 1, kind: k[0], fn, text: l.trim().slice(0, 150) });
    });
  }
  return out;
}

// The cited line with the two code lines above it, because the condition usually stands there.
const around = (lines, n) => { const w = [lines[n - 1]?.trim() || '']; for (let i = n - 2; i >= 0 && w.length < 3; i--) if (lines[i]?.trim() && !COMMENT.test(lines[i])) w.unshift(lines[i].trim()); return w.join(' ⏎ '); };
// A range is remembered with all its lines.
const span = (lines, n, end) => [around(lines, n), ...lines.slice(n, end).map((l) => l.trim()).filter(Boolean).slice(0, 40)].join(' ⏎ ');
export const PLACE = /([\w@./-]+\.\w+):(\d+(?:-\d+)?(?:\s*,\s*\d+(?:-\d+)?)*)/g;
export const statusText = (s) => { const m = (s || '').match(/^(confirmed|differs)\s+(.+)$/i); return m ? (/^c/i.test(m[1]) ? `confirmed by ${m[2]}` : `the code differs from what ${m[2]} wants`) : /^ask/i.test(s) ? `open question ${s.slice(3).trim()}` : 'seen in the code, not confirmed'; };

// Finds the places a row names, and says for each if the code there is the same, moved or changed since it was saved.
export function placer(root, cfg) {
  const inside = new Map(), method = (f) => inside.get(f) || inside.set(f, methodAt(read(root, f), f)).get(f);
  // Saved without the name of the method: the last commit still has it.
  const before = new Map(), old = (f, n, was) => { if (!before.has(f)) { const s = git(root, ['show', `HEAD:${f}`]); before.set(f, s ? { l: s.split('\n'), m: methodAt(s, f) } : null); } const b = before.get(f); return b && n > 0 && n <= b.l.length && was.startsWith(around(b.l, n)) ? b.m[n - 1] : undefined; };
  const isNew = (f, name) => { old(f, 0, '-'); const b = before.get(f); return !!b && !b.m.includes(name); };
  const all = listFiles(root, cfg), lines = new Map(), at = (f) => lines.get(f) || lines.set(f, read(root, f).split('\n')).get(f), find = (n) => (all.includes(n) ? [n] : all.filter((f) => f.endsWith(`/${n.replace(/^\.?\//, '')}`))), saved = readJson(path.join(root, SAVED), {}) || {};
  const places = (id, where, key = id) => {
    const out = [], bad = [];
    for (const m of where.matchAll(PLACE)) {
      const hit = find(m[1]); if (hit.length !== 1) { bad.push(`${id}: ${hit.length ? `${m[1]} is the name of ${hit.length} files, write more of the path` : `there is no file ${m[1]}`}`); continue; }
      for (const [n, last] of m[2].split(',').map((x) => x.split('-').map(Number))) { const end = last > n ? last : n;
        const l = at(hit[0]), now = span(l, n, end), rec = (saved[key] || []).find((s) => s.file === hit[0] && s.line === n), was = rec?.text, me = method(hit[0]), p = { name: m[1], file: hit[0], line: n, end, now, was, is: 'same', cond: CONDITION.test((l[end - 1] || '').trim()), here: me[n - 1] || '', in: me[n - 1] || '' };
        if (end > l.length || (l.slice(n - 1, end).join('').match(/\w/g) || []).length < 3) { if (was === undefined) { bad.push(`${id}: ${m[1]}:${n} is an empty line or past the end`); continue; } }
        // The same lines in another method are another place: there the rule may have lost its protection here.
        const told = was === undefined ? '' : rec.in ?? old(hit[0], n, was),
          // The method has a new name now: nothing of the old name is left, and the last commit did not have the new one.
          to = told && !me.includes(told) ? l.map((_, i) => i + 1).find((i) => span(l, i, i + end - n) === was && isNew(hit[0], me[i - 1])) : 0, home = to ? me[to - 1] : told;
        if (was === undefined) p.is = 'new'; else if (was !== now || (home !== undefined && home !== p.in)) {
          const c2 = l.map((_, i) => i + 1).filter((i) => was.includes(l[i - 1].trim()) && span(l, i, i + end - n) === was && (home === undefined || me[i - 1] === home)).sort((a, b) => Math.abs(a - n) - Math.abs(b - n));
          if (c2.length && c2.length >= (rec.of || 1)) { p.is = 'moved'; p.to = c2[0]; p.in = home ?? me[p.to - 1]; p.of = rec.of; } else { p.is = 'changed'; p.in = home ?? ''; }
        }
        if (p.is === 'new' || p.is === 'same') { const k = l.filter((x, i) => now.includes(x.trim()) && me[i] === p.in && span(l, i + 1, i + 1 + end - n) === now).length; if (k > 1) p.of = k; }
        out.push(p);
      }
    }
    return { places: out, bad };
  };
  return { all, find, places };
}
// Puts the new line numbers into a row whose code only moved.
// What is remembered of a place: its lines, the method they are in, and how often they stand there.
export const keep = (p, ok) => (ok && p.is === 'changed' ? { file: p.file, line: p.line, text: p.now, in: p.here } : { file: p.file, line: p.to || p.line, text: p.is === 'changed' || p.is === 'moved' ? p.was : p.now, in: p.in, ...(p.of > 1 ? { of: p.of } : {}) });
export const moved = (line, places) => line.replace(PLACE, (all, n, nums) => `${n}:${nums.split(',').map((k) => { const [a, b] = k.trim().split('-').map(Number), p = places.find((q) => q.name === n && q.line === a), by = p?.to ? p.to - a : 0; return b ? `${a + by}-${b + by}` : a + by; }).join(', ')}`);
export const writeSaved = (root, o) => fs.writeFileSync(path.join(root, SAVED), `{\n${Object.entries(o).map(([k, v]) => `${JSON.stringify(k)}: [\n${v.map((x) => ` ${JSON.stringify(x)}`).join(',\n')}\n]`).join(',\n')}\n}\n`);

export function load(root, cfg, src = read(root, `${cfg.catalog.folder}/${RULES}`)) {
  const r = { file: `${cfg.catalog.folder}/${RULES}`, exists: !!src, rules: [], questions: [], other: [], bad: [] }; if (!src) return r; const { find, places } = placer(root, cfg);
  for (const x of rows(cfg.application.name, RULES, src)) {
    const c = x.cells; if (c.Question) { r.questions.push({ id: c.Id, text: c.Question, options: c.Options || '', today: c.Today || '' }); continue; }
    if (!c.Where) continue; const o = { id: c.Id || 'Not a rule', rule: c.Rule || c.Why || '', where: c.Where, test: c.Test || '', status: c.Status || '', places: [], line: x.line };
    const got = places(o.id, c.Where); o.places = got.places; r.bad.push(...got.bad);
    if (!c.Id) { r.other.push(o); continue; }
    r.rules.push(o); if (!o.places.length && !r.bad.some((b) => b.startsWith(`${o.id}:`))) r.bad.push(`${o.id}: "Where" names no place like File.java:12`);
    if (!/^(code|ask Q\w+|(confirmed|differs) .+ \d{4}-\d\d-\d\d)$/i.test(o.status)) r.bad.push(`${o.id}: status must be "code", "ask Q1", "confirmed <name> <2027-01-31>" or "differs <name> <2027-01-31>", without brackets or commas. Example: confirmed Ana Silva 2027-01-31`);
    for (const m of o.test.matchAll(/([\w@./-]+\.\w+)/g)) if (!find(m[1]).length) r.bad.push(`${o.id}: there is no test file ${m[1]}`);
  }
  const ids = r.rules.map((x) => x.id), dup = ids.filter((x, i) => ids.indexOf(x) !== i); if (dup.length) r.bad.push(`used twice: ${[...new Set(dup)].join(', ')}`);
  for (const x of r.rules) { const q = x.status.match(/^ask (Q\w+)/i); if (q && !r.questions.some((y) => y.id === q[1])) r.bad.push(`${x.id}: question ${q[1]} is not in the list of open questions`); }
  for (const y of r.questions) if (!r.rules.some((x) => x.status.match(/^ask (Q\w+)/i)?.[1] === y.id)) r.bad.push(`question ${y.id} belongs to no rule. Give its rule the status "ask ${y.id}", or take the question out if it was answered`);
  for (const x of r.rules) if (/^differs/i.test(x.status) && !/\bwanted:/i.test(x.rule)) r.bad.push(`${x.id}: the row must say what the code does today, then "Wanted: <what the person wants>"`);
  if (!r.rules.length) r.bad.push('no rule could be read. Each rule is one table row: | Id | Rule | Where | Test | Status |');
  return r;
}
// A rule that names the condition is also about the refusal in the line below it.
const CONDITION = /^(?:[}\s]*else\s+)?if\b.*[{):]$/;
export const changed = (r) => r.rules.concat(r.other).filter((x) => x.places.some((p) => p.is === 'changed'));
export const uncovered = (pts, r) => { const c = new Set(r.rules.concat(r.other).flatMap((x) => x.places.flatMap((p) => Array.from({ length: Math.min(p.end - p.line, 200) + (p.cond ? 2 : 1) }, (_, i) => `${p.file}:${(p.to || p.line) + i}`)))); return pts.filter((p) => !c.has(`${p.file}:${p.line}`)); };

// Remembers the code behind each rule. Code that changed since then is only accepted for the rules that are named.
export function save(root, cfg, ids = []) {
  const r = follow(root, cfg), out = {}, held = [];
  for (const x of [...r.rules, ...r.other]) for (const p of x.places) { const ok = p.is !== 'changed' || ids.includes(x.id); if (!ok && !held.includes(x.id)) held.push(x.id); (out[x.id] ||= []).push(keep(p, ok)); }
  if (r.exists) writeSaved(root, { ...out, ...Object.fromEntries(Object.entries(readJson(path.join(root, SAVED), {}) || {}).filter(([k]) => /\.md /.test(k))) });
  return { ...r, held };
}
// Code that only moved: the line numbers in the page and in the saved copy follow it.
export function follow(root, cfg) {
  const r = load(root, cfg), mv = r.rules.concat(r.other).filter((x) => x.places.some((p) => p.is === 'moved')); if (!mv.length) return { ...r, moved: 0 };
  const saved = readJson(path.join(root, SAVED), {}) || {}, file = path.join(root, r.file); let src = fs.readFileSync(file, 'utf8');
  for (const x of mv) {
    src = src.split('\n').map((l) => (l === x.line ? moved(l, x.places) : l)).join('\n');
    for (const p of x.places) if (p.to) for (const s of saved[x.id] || []) if (s.file === p.file && s.line === p.line && !s.new) { s.line = p.to; if (p.in !== undefined) s.in = p.in; s.new = true; break; }
  }
  for (const l of Object.values(saved)) for (const s of l) delete s.new;
  fs.writeFileSync(file, src); writeSaved(root, saved);
  return { ...load(root, cfg), moved: mv.length };
}

// What a change does to the rules: code behind a rule that changed, and rules that were rewritten or taken out.
export function touched(root, cfg, base) {
  const r = load(root, cfg), was = load(root, cfg, git(root, ['show', `${base}:${r.file}`])), edits = [];
  for (const o of was.rules) { const n = r.rules.find((x) => x.id === o.id); if (!n || n.rule !== o.rule) edits.push({ id: o.id, by: (o.status.match(/^confirmed (.+)/i) || [])[1], msg: n ? `Rule ${o.id}: "${o.rule}" is now "${n.rule}"` : `Rule ${o.id} was taken out: "${o.rule}"` }); }
  for (const n of r.rules) if (was.exists && !was.rules.some((o) => o.id === n.id)) edits.push({ id: n.id, msg: `New rule ${n.id}: "${n.rule}"` });
  // Rewritten because of a change, but still an open question: the decision was made and not written down.
  const open = was.rules.filter((o) => /^ask/i.test(o.status)).map((o) => r.rules.find((x) => x.id === o.id && x.rule !== o.rule && x.status === o.status)).filter(Boolean);
  return { r, edits, must: open.map((x) => ({ key: x.id, msg: `Rule ${x.id} says something new now but is still "${x.status}". Did a person decide this in the chat? Then set "confirmed <name> <date>" for this rule. The question stays for the other rules it covers, and goes when none is left` })).concat(changed(r).map((x) => ({ key: x.id, msg: `${x.id === 'Not a rule' ? 'A place listed as "not a rule"' : `Rule ${x.id} "${x.rule}"`}: the code at ${x.places.filter((p) => p.is === 'changed').map((p) => `${p.name}:${p.line}`).join(', ')} changed. Read it, correct the row in ${r.file}, then run: node .ctx/ctx.mjs save "${x.id}"` }))) };
}

export function report(root, cfg, only) {
  const r = load(root, cfg), pts = points(root, cfg, only), un = uncovered(pts, r), out = [], ref = pts.filter((p) => p.kind === 'refusal'), openRef = un.filter((p) => p.kind === 'refusal');
  if (only.length) {
    let last = ''; for (const p of pts.slice(0, 250)) { if (p.file !== last) { out.push('', `## ${p.file}`); last = p.file; } const by = r.rules.concat(r.other).filter((x) => x.places.some((q) => q.file === p.file && p.line >= (q.to || q.line) && p.line <= (q.to || q.line) + q.end - q.line + (q.cond ? 1 : 0))).map((x) => x.id); out.push(`${p.line}  ${p.kind}${p.fn ? `, in ${p.fn}` : ''}: ${p.text}${by.length ? `  [${by.join(', ')}]` : ''}`); }
    if (pts.length > 250) out.push('', `and ${pts.length - 250} more. Name a smaller folder.`); if (!pts.length) out.push('No place found here where the code refuses, checks, calculates or changes a state.'); return out;
  }
  const n = (re) => r.rules.filter((x) => re.test(x.status)).length;
  out.push(r.exists ? `${r.file}: ${r.rules.length} rules. Confirmed ${n(/^confirmed/i)}, open questions ${n(/^ask/i)}, code differs from the wish ${n(/^differs/i)}, only seen in the code ${n(/^code/i)}.` : `There is no ${r.file} yet.`, `Refusals in the code: ${ref.length}, of which ${ref.length - openRef.length} are cited.`);
  for (const b of r.bad) out.push(`- ${b}`); for (const x of changed(r)) out.push(`- ${x.id}: the code behind it changed`);
  const by = new Map(); for (const p of un) { const o = by.get(p.file) || by.set(p.file, {}).get(p.file); o[p.kind] = (o[p.kind] || 0) + 1; }
  const top = [...by].map(([f, k]) => [f, k, (k.refusal || 0) * 3 + Object.values(k).reduce((a, b) => a + b, 0)]).sort((a, b) => b[2] - a[2] || (a[0] < b[0] ? -1 : 1));
  if (top.length) out.push('', '## Where the code decides something that no rule cites', ...top.slice(0, 25).map(([f, k]) => `- ${f}: ${Object.entries(k).map(([a, b]) => `${b} ${a}`).join(', ')}`), ...(top.length > 25 ? [`  and ${top.length - 25} more files`] : []), '', 'See the places: node .ctx/ctx.mjs rules <file or folder>');
  return out;
}
