// Checks with proof, and the finish gate. A check result only counts for the exact files it ran on.
import fs from 'node:fs';
import path from 'node:path';
import { git, stateDir, readJson, writeJson, changedFiles, treeId, run, baseCommit, isTest, isCode, exists, matchAny, read } from './repo.mjs';
import { impact, relatedTests, fold } from './impact.mjs';
import { factsFor, facts, isExpired, today, CONTEXT_FILES } from './knowledge.mjs';
import { newProblems, clean, copyOf } from './baseline.mjs';

const stateFile = (root) => path.join(stateDir(root), 'story.json');
export const loadState = (root) => readJson(stateFile(root), {}) || {};
export const saveState = (root, s) => writeJson(stateFile(root), s);

// A run that executed no tests must not count as a pass.
export function testCount(out) {
  const s = out.replace(/\x1b\[[0-9;]*m/g, '');
  let n = null; const add = (x) => { n = (n || 0) + Number(x); };
  for (const m of s.matchAll(/Tests run:\s*(\d+)(?=[^\n]*(?:\n|$))/g)) if (!/ -- in | - in |Time elapsed/.test(s.slice(m.index, m.index + 200).split('\n')[0])) add(m[1]);
  for (const m of s.matchAll(/^\s*Tests:?\s+.*\d+ (?:total|passed).*$/gm)) add((m[0].match(/(\d+) total/) || m[0].match(/(\d+) passed/))[1]);
  for (const m of s.matchAll(/=+ .*?(\d+) passed.*? in [\d.]+s/g)) add(m[1]);
  for (const m of s.matchAll(/^# tests (\d+)|^ℹ tests (\d+)/gm)) add(m[1] || m[2]);
  for (const m of s.matchAll(/(\d+) tests? completed/g)) add(m[1]);
  for (const m of s.matchAll(/Total tests:\s*(\d+)|Passed!\s+-.*?Total:\s*(\d+)/g)) add(m[1] || m[2]);
  for (const m of s.matchAll(/\bExecuted (\d+) tests? in\b/g)) add(m[1]);
  if (n === null && /No tests found|no tests ran|No test files found|No tests to run|collected 0 items|No test is available|There are no tests/i.test(s)) n = 0;
  if (n === null && /> Task :(?:\S*:)?(?:test|\w+Test) NO-SOURCE/.test(s) && !/> Task :(?:\S*:)?(?:test|\w+Test)(?: FROM-CACHE| UP-TO-DATE)?\s*$/m.test(s)) n = 0;
  return n;
}

// Does the output show a test that failed? A build that broke, a plugin that stopped or a wrong name is no proof of anything.
export function failedTest(out) {
  const s = out.replace(/\x1b\[[0-9;]*m/g, '');
  return /Tests run:\s*\d+,\s*(?:Failures:\s*[1-9]|Failures:\s*\d+,\s*Errors:\s*[1-9])|\d+ tests? completed,\s*[1-9]\d* failed|^\s*Tests:?\s+(?:.*[\s,|])?[1-9]\d* failed|=+ .*?\b[1-9]\d* failed\b.*? in [\d.]+s|^(?:FAILED|ERROR) \S+::\S+|^(?:#|ℹ) fail [1-9]|^not ok \d|^\s*[1-9]\d* (?:failing|failed)\b|--- FAIL:|FAILED \((?:failures|errors)=|\bExecuted \d+ of \d+.*\([1-9]\d* FAILED\)|Failed!\s+-\s+Failed:\s*[1-9]|^\s*Failed:\s*[1-9]|^\S+ > .+ FAILED\s*$|\b[1-9]\d* (?:tests? )?failed,\s*\d+ (?:tests? )?(?:passed|total)/m.test(s);
}

function moduleOf(root, f) {
  const p = f.split('/'); for (let i = p.length - 1; i > 0; i--) { const d = p.slice(0, i).join('/'); if (['build.gradle', 'build.gradle.kts', 'pom.xml', 'package.json'].some((b) => exists(root, `${d}/${b}`))) return d; }
  return '.';
}
const q = (s) => (/^[\w@%+=:,./-]+$/.test(s) ? s : `'${s.replace(/'/g, `'\\''`)}'`);

// Test folders also hold helpers and set-up classes. Asking a test runner for those fails.
const runnable = (root, f) => /\.(spec|test)\.\w+$|(Test|Tests|IT|Spec)\.\w+$|(^|\/)test_[^/]+\.py$|_test\.(py|go)$/.test(f) || /@Test\b|\[(Fact|Theory|Test|TestMethod)\b/.test(read(root, f));

export function plan(root, cfg, ix, changed, { full = false } = {}) {
  const cmds = [], files = [...changed].filter(([, s]) => s !== 'D').map(([f]) => f);
  for (const c of cfg.checks) if ((full || c.when !== 'full') && (!c.paths || files.some((f) => matchAny(f, c.paths)))) {
    const sel = c.paths ? files.filter((f) => matchAny(f, c.paths)) : files.filter(isCode);
    if (/\{files\}/.test(c.run) && !sel.length) continue;
    cmds.push({ name: c.name, run: c.run.replace('{files}', sel.map(q).join(' ')), timeout: c.timeout });
  }
  const all = relatedTests(ix, files.filter((f) => ix.files[f])).filter((x) => runnable(root, x.file)), missed = [];
  // Tests that need a running system are for the pipeline, unless the change is in the test itself.
  const tests = all.filter((x) => changed.has(x.file) || !matchAny(x.file, cfg.slowTests)); if (tests.length < all.length) missed.push(`${all.length - tests.length} related integration tests not run (slowTests in .ctx/config.json)`);
  for (const t of cfg.tests) {
    const mine = tests.filter((x) => matchAny(x.file, [t.match])); if (!mine.length) continue;
    // All tests that belong to the changed files, and a few that only use them.
    const strong = mine.filter((x) => x.strong), pick = [...strong, ...mine.filter((x) => !x.strong).slice(0, Math.max(0, (t.max || 12) - strong.length))].slice(0, 60);
    if (mine.length > pick.length) missed.push(`${mine.length - pick.length} tests that also use these files were not run: ${mine.filter((x) => !pick.includes(x)).slice(0, 3).map((x) => x.file).join(', ')}`);
    const groups = new Map(); for (const x of pick) { const k = /\{module\}/.test(t.run) ? moduleOf(root, x.file) : ''; (groups.get(k) || groups.set(k, []).get(k)).push(x.file); }
    const add = (label, fs, run) => cmds.push({ name: `tests${label ? ` ${label}` : ''} (${fs.length} files)`, run, tests: true, timeout: t.timeout });
    const fill = (run, k, fs) => { const cls = fs.map((f) => path.posix.basename(f).replace(/\.\w+$/, '')); return run.replace('{module}', k.replace(/\//g, t.moduleSeparator || '/')).replace('{files}', fs.map(q).join(' ')).replace('{classes:dotnet}', q(cls.map((c) => `FullyQualifiedName~.${c}`).join('|'))).replace('{classes}', cls.join(',')).replace(/(\S+)\s+\{classes:each\}/, (m, a) => cls.map((c) => `${a} ${q(`*${c}`)}`).join(' ')).replace(/(\S+)\s+\{files:each\}/, (m, a) => fs.map((f) => `${a} ${q(f)}`).join(' ')); };
    // Gradle takes several modules in one call, which saves a start-up for each.
    const gr = t.run.match(/^(\S*gradlew?(?:\.bat)?) (:\{module\}\S* .*)$/);
    if (gr && groups.size > 1) add([...groups.keys()].join(', '), pick, `${gr[1]} ${[...groups].map(([k, fs]) => fill(gr[2], k, fs)).join(' ')} --continue`);
    else for (const [k, fs] of groups) add(k, fs, fill(t.run, k, fs));
  }
  return { cmds, missed, tests };
}

// The first and last part of long output, and the lines in between that name a failure. Progress lines that the tool itself overwrites are dropped.
export function shorten(out, max = 40) {
  let prev; do { prev = out; out = out.replace(/[^\n]*\n\x1b\[1A\x1b\[2K/g, ''); } while (out !== prev);
  const l = clean(out).split('\n').filter((x) => x.trim()).map((x) => (x.length > 260 ? `${x.slice(0, 260)}...` : x)); if (l.length <= max) return l.join('\n');
  const mid = l.slice(max / 2, -max / 2), bad = [...new Set(mid.filter((x) => /\b(FAIL(ED|URE)?|\w*Error|not ok)\b/.test(x)))].slice(0, 12);
  return [...l.slice(0, max / 2), ...bad, `... ${mid.length - bad.length} lines left out ...`, ...l.slice(-max / 2)].join('\n');
}

export function check(root, cfg, ix, { full = false, custom = '', log = () => {} } = {}) {
  const st = loadState(root), base = baseCommit(root, cfg, st), changed = changedFiles(root, base);
  const p = custom ? { cmds: [{ name: 'your command', run: custom, custom: true }], missed: [] } : plan(root, cfg, ix, changed, { full });
  const results = [];
  for (const c of p.cmds) {
    const r = run(root, c.run, c.timeout); const n = testCount(r.out); const empty = n === 0;
    const o = { name: c.name, run: c.run, ok: r.code === 0 && !empty, code: r.code, tests: n, ms: r.ms, custom: c.custom, isTest: c.tests || n > 0 };
    let show = empty ? 'The command passed but ran 0 tests.' : r.out;
    if (r.code !== 0 && !empty && !c.custom) {
      const fresh = newProblems(root, base, c.run, r.out, [...changed].filter(([, s]) => s === 'A').map(([f]) => f), c.timeout);
      if (fresh && !fresh.length && c.tests && n === null && !failedTest(r.out)) show = `No test ran, and none ran before your change either. The command does not fit this repository: correct "tests" in .ctx/config.json.\n${shorten(r.out, 16)}`;
      else if (fresh && !fresh.length) { o.ok = true; o.old = true; if (c.tests) o.isTest = false; show = ''; } else if (fresh) show = `New since you started:\n${fresh.join('\n')}`;
    }
    results.push(o); log(o, shorten(show));
  }
  const tree = treeId(root), ev = readJson(path.join(stateDir(root), 'evidence.json'), []) || [];
  for (const r of results) ev.push({ ...r, tree, at: new Date().toISOString() });
  writeJson(path.join(stateDir(root), 'evidence.json'), ev.slice(-200));
  return { results, missed: p.missed, tree };
}

// A bug is proven when the new test fails on the starting commit. Only test files of the change are copied there.
export function before(root, cfg, cmd) {
  const base = baseCommit(root, cfg, loadState(root)), tests = [...changedFiles(root, base)].filter(([f, s]) => s !== 'D' && isTest(f)).map(([f]) => f);
  if (!tests.length) return { fails: false, empty: true, out: 'No test file was added or changed.' };
  const r = copyOf(root, base, (d) => { for (const f of tests) { fs.mkdirSync(path.dirname(path.join(d, f)), { recursive: true }); fs.copyFileSync(path.join(root, f), path.join(d, f)); } return run(d, cmd); });
  // Only a test that is seen to fail counts. A build that breaks on the old code shows nothing about the bug.
  const n = testCount(r.out), fails = r.code !== 0 && n !== 0 && failedTest(r.out), broken = n === 0 || (r.code !== 0 && !fails);
  if (fails) saveState(root, { ...loadState(root), before: { cmd, tests, at: new Date().toISOString() } });
  return { fails, empty: broken, out: shorten(r.out, 16) };
}

const SKIPPED = /^\+.*(@Disabled|@Ignore\b|\b(?:it|test|describe)\.(?:skip|only)\(|\b(?:xit|xdescribe|fit|fdescribe)\(|@pytest\.mark\.skip|\[Fact\(Skip|\[Ignore)/;
export function diffSignals(root, base) {
  const d = git(root, ['diff', '--no-renames', '-U0', base]); const skipped = [], minus = new Map(), plus = new Set(), lines = new Map(), was = new Map(), now = new Set(); let f = '';
  // Values that other files may repeat word for word: codes, error keys, addresses.
  const VALUE = /['"`>](?:([A-Z][A-Z0-9]*(?:[_-][A-Z0-9]+)+)|((?!labels?\.|i18n\.|texts?\.|common\.)[a-z][\w-]*(?:\.[\w-]+){2,})|(\/[a-z][\w-]*(?:\/[\w-]+)+))['"`<]/g;
  const DECL = /\b(?:public|protected|export|def|function|async|get|set|readonly|@Input\(\)|@Output\(\)|input|output)\b[^=;(]*?\b(\w{4,})\s*(?:\(|=|:|;)/;
  for (const l of d.split('\n')) {
    if (l.startsWith('+++ ')) { if (l !== '+++ /dev/null') f = l.slice(6); continue; } if (l.startsWith('--- ')) { f = l.slice(6); continue; }
    if (l.startsWith('@@')) { const m = l.match(/\+(\d+)(?:,(\d+))?/), o = l.match(/-(\d+)(?:,(\d+))?/); (lines.get(f) || lines.set(f, []).get(f)).push([Number(m[1]), Number(m[1]) + Number(m[2] ?? 1), Number(o[1]), Number(o[1]) + Number(o[2] ?? 1)]); continue; }
    if (SKIPPED.test(l) && isTest(f)) skipped.push(f);
    for (const v of l.matchAll(VALUE)) { const x = v[1] || v[2] || v[3]; if (l[0] === '-' && isCode(f) && !isTest(f)) was.set(x, f); else if (l[0] === '+') now.add(x); }
    const m = l.slice(1).match(DECL); if (!m || isTest(f)) continue;
    if (l[0] === '-') minus.set(m[1], f); else if (l[0] === '+') plus.add(m[1]);
  }
  return { skipped: [...new Set(skipped)], gone: [...minus].filter(([n]) => !plus.has(n)), oldValues: [...was].filter(([n]) => !now.has(n)), lines };
}

// What the change touches and what it may have missed.
export function review(root, cfg, ix, hist, cross = { must: [], notes: [] }) {
  const st = loadState(root), base = baseCommit(root, cfg, st), changed = changedFiles(root, base);
  const files = [...changed.keys()].filter((f) => !CONTEXT_FILES.test(f) && !f.startsWith('.ctx/') && (!f.startsWith(`${cfg.catalog.folder}/`) || f.endsWith('/rules.md')));
  const sig = diffSignals(root, base), out = { base, changed, files, must: [], look: [], notes: [], facts: [], ask: [], legacy: [] };
  if (!files.length) return out;
  for (const [n, f] of sig.gone) {
    const left = git(root, ['grep', '-lwF', '--untracked', '-e', n]).split('\n').filter((x) => x && x !== f && isCode(x) && ((ix.usedBy.get(f) || new Set()).has(x) || x.endsWith('.html') && path.posix.dirname(x) === path.posix.dirname(f)));
    if (left.length) out.must.push({ key: left[0], msg: `${n} was removed from ${f} but is still used in ${left.slice(0, 3).join(', ')}` });
  }
  for (const [v, f] of sig.oldValues.slice(0, 60)) {
    const left = git(root, ['grep', '-lwF', '--untracked', '-e', v]).split('\n').filter((x) => x && isCode(x) || /\.(json|ya?ml|xml|properties)$/.test(x));
    // Still used in a changed file, or used all over: not a leftover.
    if (left.length && left.length <= 8 && !left.some((x) => changed.has(x) && !isTest(x))) out.must.push({ key: left.find((x) => !isTest(x)) || left[0], msg: `"${v}" was replaced in ${f} but is still in ${left.slice(0, 4).join(', ')}` });
  }
  out.must.push(...cross.must); out.notes = cross.notes;
  const code = files.filter((f) => changed.get(f) !== 'A' || ix.files[f]);
  const items = fold(impact(ix, hist, code)).filter((i) => i.score >= 0.12);
  for (const i of items) {
    const h = i.why.find((w) => w.startsWith('changed together')), k = h && h.match(/(\d+) of (\d+)/);
    // A strong habit in the history that this change breaks has to be explained.
    if (k && Number(k[1]) >= 4 && Number(k[1]) / Number(k[2]) >= 0.6 && !isTest(i.file)) out.must.push({ key: i.members ? i.file.split('/*')[0] : i.file, msg: `${i.file} usually changes with these files (${k[1]} of ${k[2]} times)` });
    else if (!/\.(s?css|less)$/.test(i.file)) out.look.push(i);
  }
  out.look = out.look.slice(0, 10);
  out.facts = factsFor(facts(root), { files }); out.ask = files.filter((f) => matchAny(f, cfg.ask)); out.legacy = files.filter((f) => matchAny(f, cfg.legacy)); out.skipped = sig.skipped;
  out.deletedTests = files.filter((f) => changed.get(f) === 'D' && isTest(f)); return out;
}

export function parseReport(text) {
  const r = { kind: '', ac: [], left: [], assumed: [], approved: '', reviewed: '' };
  for (const raw of text.split('\n')) {
    const l = raw.replace(/^\s*[-*]?\s*/, '').trim(); let m;
    if ((m = l.match(/^AC\s*\d*\s*[:.)-]?\s*(.+?)\s*(?:=>|->|→)\s*(.+)$/i))) r.ac.push({ text: m[1], proof: m[2] });
    else if (/^AC\b/i.test(l)) r.ac.push({ text: l, proof: '' });
    else if ((m = l.match(/^LEFT\s*:?\s*(.+?)\s+(?:-|–|:|because)\s+(.+)$/i))) r.left.push({ what: m[1].replace(/`/g, ''), why: m[2] });
    else if ((m = l.match(/^KIND\s*:?\s*(\w+)/i))) r.kind = m[1].toLowerCase();
    else if ((m = l.match(/^ASSUMED\s*:?\s*(.+)$/i))) r.assumed.push(m[1]);
    else if ((m = l.match(/^APPROVED\s*:?\s*(.+)$/i))) r.approved = m[1];
    else if ((m = l.match(/^REVIEWED\s*:?\s*(.+)$/i))) r.reviewed = m[1];
  }
  return r;
}

export function done(root, cfg, ix, hist, cross, text) {
  let untested = false; const rep = parseReport(text), rv = review(root, cfg, ix, hist, cross), no = [], notes = [...(cross?.notes || [])];
  const left = (k) => rep.left.find((l) => l.what === k || k.startsWith(l.what) || l.what.startsWith(k) || l.what.includes(path.posix.basename(k)));
  if (!rv.files.length) return { ready: false, no: ['No files were changed.'], notes, rep, rv, checks: [] };
  if (!rep.ac.length) no.push('No acceptance checks. Add one line for each: AC <what must be true> => <test file, or how you saw it>');
  for (const a of rep.ac) {
    const ps = a.proof.match(/[\w@./-]+\/[\w@.-]+\.\w+/g) || [];
    if (!a.proof || /^(todo|tbd|none|n\/a|yes|done)\.?$/i.test(a.proof)) no.push(`No proof for: ${a.text}`);
    else if (ps.length && !ps.some((p) => exists(root, p))) no.push(`The proof file does not exist: ${ps[0]}`);
    else if (!ps.length || !ps.some(isTest)) notes.push(`Not covered by a test: ${a.text} (${a.proof})`);
  }
  if (cross?.confirmed?.length && !rep.approved) no.push(`A rule that ${cross.confirmed[0].by} confirmed was changed: ${cross.confirmed.map((c) => c.id).join(', ')}. A person must agree. Then add: APPROVED <name, what was agreed>`);
  const tree = treeId(root), ev = readJson(path.join(stateDir(root), 'evidence.json'), []) || [], now = ev.filter((e) => e.tree === tree);
  const last = new Map(); for (const e of now) last.set(e.run, e);
  const checks = [...last.values()], bad = checks.filter((c) => !c.ok), okTests = checks.some((c) => c.ok && c.isTest);
  for (const b of bad) { const l = left(`check:${b.name}`); if (l) notes.push(`Check not passing: ${b.name}. Reason given: ${l.why}`); else no.push(`Check failed: ${b.name} (${b.run.slice(0, 120)}). Fix it, or add: LEFT check:${b.name} - <reason>`); }
  for (const c of checks) if (c.old) notes.push(`${c.name} was already failing before this change. Nothing new was added.`);
  const onlyText = rv.files.every((f) => !isCode(f));
  const none = !ev.length && left('check:none');
  if (none) { notes.push(`Nothing was checked. Reason given: ${none.why}`); untested = true; }
  else if (!checks.length) no.push(ev.length ? 'Files changed after the last check. Run: node .ctx/ctx.mjs check' : 'Nothing was checked. Run: node .ctx/ctx.mjs check. If no check can run on this computer: LEFT check:none - <reason>');
  else if (!okTests && !onlyText) { const l = left('check:tests'); if (l) { notes.push(`No test passed on these files. Reason given: ${l.why}`); untested = true; } else no.push('No test passed on these files. Run the tests with: node .ctx/ctx.mjs check -- <test command>. If that is not possible: LEFT check:tests - <reason>'); }
  const seen = loadState(root).before;
  if (/^(bug|fix|hotfix)/.test(rep.kind) && !onlyText && !seen?.tests) { const l = left('check:before'); if (l) notes.push(`Not shown that the test fails on the old code. Reason given: ${l.why}`); else no.push('For a bug, show that the new test fails on the old code: node .ctx/ctx.mjs check --before -- <test command>. If that is not possible: LEFT check:before - <reason>'); }
  else if (seen?.tests) notes.push(`The new test fails on the old code: ${seen.tests.join(', ')}`);
  for (const m of rv.must) { const l = left(m.key); if (l) notes.push(`Left as is: ${m.key}. ${l.why}`); else no.push(`${m.msg}. Change it, or add: LEFT ${m.key} - <reason>`); }
  for (const f of rv.skipped || []) if (!left(f)) no.push(`A test was switched off in ${f}. Switch it on, or add: LEFT ${f} - <reason>`);
  for (const f of rv.deletedTests || []) if (!left(f)) no.push(`A test file was deleted: ${f}. Restore it, or add: LEFT ${f} - <reason>`);
  if (rv.ask.length && !rep.approved) no.push(`${rv.ask[0]} is in an area where a person must agree first. Ask, then add: APPROVED <name, what they agreed to>`);
  if (rv.ask.length && !rep.reviewed) no.push('This area also needs a fresh review (ctx-reviewer). Then add: REVIEWED <result>');
  for (const f of rv.facts) if (isExpired(f, today())) notes.push(`Fact past its review date, check with ${f.owner}: ${f.rule}`);
  const res = { notTested: untested, ready: !no.length, no, notes, rep, rv, checks, tree };
  saveState(root, { ...loadState(root), done: res.ready ? { tree, at: new Date().toISOString() } : null, refused: (loadState(root).refused || 0) + (res.ready ? 0 : 1) });
  return res;
}
