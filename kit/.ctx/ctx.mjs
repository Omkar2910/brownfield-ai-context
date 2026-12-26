#!/usr/bin/env node
// ctx: a small helper for AI coding tools and the people who use them. Node 18 or later, no packages.
import fs from 'node:fs';
import path from 'node:path';
import * as R from './lib/repo.mjs';
import { buildIndex, history } from './lib/index.mjs';
import { impact, fold, relatedTests } from './lib/impact.mjs';
import { find, components, terms } from './lib/search.mjs';
import * as M from './lib/map.mjs';
import * as K from './lib/knowledge.mjs';
import * as G from './lib/gate.mjs';

const HELP = `ctx: context and checks for this repo
  start <file|-|"text">      read a ticket: rules that apply, likely files, areas that need a yes
  find <words>               likely files for these words
  impact [files]             what else is involved (no files: your current change)
  who-uses <name>            an endpoint ("GET /orders/{id}"), table, topic, class or file, in all mapped repos
  components <words>         UI components that already exist, most used first
  check [--full]             run the checks and related tests for your change, and record the result
  check -- <command>         run your own command and record the result
  done <file|->              is the work finished? Needs AC lines with proof. Says what is missing
  verify                     test every line of context: commands, paths, names, dates, hidden text, secrets
  map [--write]              what this repo serves and calls (--write saves .ctx/map.json)
  join <dir|files...>        check maps from several repos against each other
  adopt                      look at the AI files this repo already has, and what is wrong in them
  report                     finished work and refused finishes on this machine
Add --json for data.`;

const argv = process.argv.slice(2), cmd = argv.shift(), dd = argv.indexOf('--');
const custom = dd >= 0 ? argv.splice(dd).slice(1).join(' ') : '';
const flags = new Set(argv.filter((a) => a.startsWith('--'))), args = argv.filter((a) => !a.startsWith('--'));
const say = (...a) => console.log(...a), json = flags.has('--json');
const text = () => { const a = args.join(' '); if (a === '-') return fs.readFileSync(0, 'utf8'); if (args.length === 1 && fs.existsSync(a) && fs.statSync(a).isFile()) return fs.readFileSync(a, 'utf8'); return a; };
const more = (n) => (n > 0 ? ` and ${n} more` : '');

function main() {
  if (!cmd || cmd === 'help' || flags.has('--help')) return say(HELP);
  if (cmd === 'join') return join();
  const root = R.findRoot(), cfg = R.loadConfig(root);
  const ix = () => buildIndex(root, cfg), rel = (f) => path.relative(root, path.resolve(f)).split(path.sep).join('/');
  const maps = (x) => M.loadMaps(root, cfg, M.repoMap(root, cfg, x));
  const t0 = Date.now(), log = (o) => { try { fs.appendFileSync(path.join(R.stateDir(root), 'log.jsonl'), `${JSON.stringify({ at: new Date().toISOString(), cmd, ms: Date.now() - t0, ...o })}\n`); } catch { /* the log is optional */ } };

  const other = (l) => {
    if (!l.length) return; say('These files call another repo. What is allowed, refused and returned is decided there, so read its checks before you copy a rule from the ticket:');
    for (const o of l.slice(0, 4)) { const d = path.join('..', o.repo); say(`- ${o.verb} ${o.path}  ${fs.existsSync(path.join(root, d)) ? path.join(d, o.at) : `${o.repo} ${o.at}`}`); }
  };

  if (cmd === 'start') {
    const t = text(); if (!t.trim()) throw new Error('Give the ticket text, a file, or - to read it from standard input.');
    const x = ix(), f = find(x, t, 10), top = f.hits.slice(0, 5).map((h) => h.file);
    const facts = K.factsFor(K.facts(root), { files: top, text: t });
    // Work in progress keeps its starting point.
    const old = G.loadState(root), head = R.git(root, ['rev-parse', 'HEAD']).trim(), b = R.baseCommit(root, cfg, {});
    G.saveState(root, { base: b || head, ticket: t.trim().split('\n')[0].slice(0, 120), at: new Date().toISOString(), refused: 0, before: old.ticket });
    log({ ticket: t.trim().split('\n')[0].slice(0, 80) });
    if (json) return say(JSON.stringify({ facts, ...f }));
    if (facts.length) { say('Rules that apply (confirmed by people):'); for (const a of facts.slice(0, 8)) say(`- ${a.rule}${K.isExpired(a, K.today()) ? ' [review overdue: check it]' : ''} (${a.owner}; ${a.file})`); }
    if (f.terms.length) { say('Words in this ticket:'); for (const a of f.terms) say(`- ${a.words[0]}: ${a.meaning} ${a.code.map((c) => `\`${c}\``).join(', ')}`); }
    say(f.weak ? 'Files that may matter (weak match, search the code yourself):' : 'Likely places to start:');
    for (const h of f.hits.slice(0, f.weak ? 5 : 10)) say(`- ${h.file}  (${h.why.slice(0, 2).join('; ')})`);
    other(M.otherSide(maps(x), x, top, t));
    const ask = top.filter((q) => R.matchAny(q, cfg.ask)), leg = top.filter((q) => R.matchAny(q, cfg.legacy));
    if (ask.length) say(`A person must agree to the plan before you change: ${ask.join(', ')}`);
    if (leg.length) say(`Old code, change as little as possible and do not copy its style: ${leg.join(', ')}`);
    return;
  }
  if (cmd === 'find') { const f = find(ix(), args.join(' '), 15); return json ? say(JSON.stringify(f)) : f.hits.length ? f.hits.forEach((h) => say(`${h.file}  (${h.why.slice(0, 2).join('; ')})`)) : say('Nothing found.'); }
  if (cmd === 'components') { const c = components(ix(), args.join(' ')); say(`${c.length} found`); return c.slice(0, 20).forEach((k) => say(`${k.name}  used in ${k.used} files  ${k.file}`)); }
  if (cmd === 'impact') {
    const x = ix(), h = history(root, cfg);
    if (args.length) {
      const fs2 = args.map(rel); for (const f of fs2) if (!x.all.includes(f)) say(`(not a known file: ${f})`);
      const it = fold(impact(x, h, fs2)).filter((i) => i.score >= 0.08); log({ files: fs2.length });
      if (json) return say(JSON.stringify(it.map((i) => ({ ...i, kinds: [...i.kinds] }))));
      say(it.length ? 'Most likely also involved:' : 'Nothing else found. New files have no history yet.');
      it.slice(0, 15).forEach((i) => say(`- ${i.file}  (${i.why.join('; ')})`));
      const tot = fs2.reduce((n, f) => n + (x.usedBy.get(f)?.size || 0), 0); if (tot > 15) say(`${tot} files use these directly. Run who-uses <file> for all of them.`);
      const own = M.repoMap(root, cfg, x), all = M.loadMaps(root, cfg, own);
      const ext = own.serves.filter((s) => fs2.some((f) => s[2].startsWith(`${f}:`))).flatMap((s) => M.callersOf(all.slice(1), s[0], s[1]).map((c) => `- ${s[0]} ${s[1]} is called by ${c.repo} ${c.at}`));
      if (ext.length) { say('Other repos:'); [...new Set(ext)].slice(0, 10).forEach((l) => say(l)); }
      return;
    }
    const r = G.review(root, cfg, x, h, maps(x)); log({ files: r.files.length, must: r.must.length });
    if (json) return say(JSON.stringify({ files: r.files, must: r.must, look: r.look.map((i) => ({ file: i.file, why: i.why })) }));
    say(`${r.files.length} files changed.`);
    if (r.must.length) { say('Deal with these, or explain them in "done":'); r.must.forEach((m) => say(`- ${m.msg}`)); }
    if (r.look.length) { say('Worth a look:'); r.look.forEach((i) => say(`- ${i.file}  (${i.why.join('; ')})`)); }
    if (r.facts.length) { say('Rules for these files:'); r.facts.forEach((f) => say(`- ${f.rule} (${f.owner})`)); }
    other(M.otherSide(maps(x), x, r.files.filter((f) => x.files[f]), R.git(root, ['diff', '-U0', r.base]).slice(0, 2e5)));
    if (!r.must.length && !r.look.length) say('Nothing else found.');
    return;
  }
  if (cmd === 'who-uses') {
    const x = ix(), mm = maps(x), w = M.whoUses(mm, args.join(' '), x); if (json) return say(JSON.stringify(w)); let n = 0;
    for (const e of w.endpoints) { n++; say(`${e.verb} ${e.path}  served by ${e.repo} ${e.at}\n  ${e.callers.length} callers${e.callers.length ? '' : ' found in the mapped repos'}`); e.callers.slice(0, 20).forEach((c) => say(`  - ${c.repo} ${c.at}`)); }
    if (w.orphans?.length) { n++; say('Called, but no mapped repo serves it:'); w.orphans.slice(0, 20).forEach((c) => say(`- ${c.repo} ${c.verb} ${c.path} ${c.at}`)); }
    if (w.tables.length) {
      n++; say(`Table ${args[0]}: ${w.tables.length} places`); w.tables.slice(0, 20).forEach((t) => say(`- ${t.repo} ${t.kind} ${t.at}`));
      const own = w.tables.filter((t) => t.repo === mm[0].name && t.kind !== 'migration').map((t) => t.at), e = M.endpointsReaching(x, own);
      if (e.length) { say(`Endpoints that can reach it through the code (possible, not proven): ${e.length} files`); e.slice(0, 10).forEach((o) => { const s = x.files[o.file].serves; say(`- ${o.file}  ${s[0][0]} ${s[0][1]}${more(s.length - 1)}`); }); }
    }
    if (w.topics.length) { n++; w.topics.forEach((t) => say(`- ${t.repo} ${t.dir} ${t.at}`)); }
    for (const f of w.files) { n++; const code = f.users.filter((u) => !R.isTest(u)); say(`${f.file}\n  used by ${code.length} files and ${f.users.length - code.length} tests`); code.slice(0, 20).forEach((u) => say(`  - ${u}`)); if (code.length > 20) say(`  ${more(code.length - 20).trim()}`); }
    const nr = mm.reduce((a, m) => a + (m.notRead || 0), 0);
    if (!n) say('Not known. This is not proof that nothing uses it.'); if (nr && !w.files.length) say(`(${nr} calls build their address at run time and could not be read.)`); return;
  }
  if (cmd === 'check') {
    const x = custom ? null : ix();
    const r = G.check(root, cfg, x, { full: flags.has('--full'), custom, log: (o, out) => {
      say(`${o.old ? 'OLD ' : o.ok ? 'PASS' : 'FAIL'}  ${o.name}${o.tests != null ? `, ${o.tests} tests` : ''}, ${Math.round(o.ms / 1000)} s${o.old ? ' (already failing before your change, nothing new)' : ''}`);
      if (!o.ok) say(out);
    } });
    r.missed.forEach((m) => say(`Note: ${m}`)); log({ ok: r.results.every((c) => c.ok), n: r.results.length });
    if (!r.results.length) { say('No check is set up for these files. Use: node .ctx/ctx.mjs check -- <command>'); process.exitCode = 1; } else if (r.results.some((c) => !c.ok)) process.exitCode = 1;
    return;
  }
  if (cmd === 'done') {
    const t = text(), x = ix(), r = G.done(root, cfg, x, history(root, cfg), maps(x), t); log({ ready: r.ready, refused: r.no.length });
    if (json) say(JSON.stringify({ ready: r.ready, no: r.no, notes: r.notes }));
    else if (!r.ready) { say(`NOT FINISHED. ${r.no.length} to fix:`); r.no.forEach((n) => say(`- ${n}`)); if (r.rv.look?.length) { say('Also worth a look:'); r.rv.look.slice(0, 6).forEach((i) => say(`- ${i.file}  (${i.why[0]})`)); } }
    else {
      say('READY FOR REVIEW. Text for the pull request:\n\n### Checks');
      r.rep.ac.forEach((a) => say(`- ${a.text}: ${a.proof}`)); r.checks.forEach((c) => say(`- ${c.ok ? 'Passed' : 'Not passing'}: \`${c.run.slice(0, 160)}\`${c.tests != null ? ` (${c.tests} tests)` : ''}`));
      if (r.rep.assumed.length) { say('\n### Please confirm'); r.rep.assumed.forEach((a) => say(`- ${a}`)); }
      if (r.notes.length || r.rep.approved) { say('\n### Look at this first'); r.notes.forEach((n) => say(`- ${n}`)); if (r.rep.approved) say(`- Agreed before the change: ${r.rep.approved}`); if (r.rep.reviewed) say(`- Fresh review: ${r.rep.reviewed}`); }
    }
    if (!r.ready) process.exitCode = 1; return;
  }
  if (cmd === 'stop-hook') return stopHook(root, cfg);
  if (cmd === 'verify') {
    const r = K.verify(root, cfg), man = R.readJson(path.join(root, '.ctx/manifest.json'));
    const err = r.out.filter((o) => o.level === 'error'); if (json) return say(JSON.stringify(r));
    r.out.forEach((o) => say(`${o.level === 'error' ? 'ERROR' : 'warn '}  ${o.file}${o.line ? `:${o.line}` : ''}  ${o.msg}`));
    say(`${r.files} context files, ${r.facts} facts: ${err.length} errors, ${r.out.length - err.length} warnings.${man ? ` Kit ${man.version}.` : ''}`); if (err.length) process.exitCode = 1; return;
  }
  if (cmd === 'map') {
    const m = M.repoMap(root, cfg, ix()); if (json) return say(JSON.stringify(m));
    if (flags.has('--write')) { const l = (k) => `"${k}":[\n${m[k].map((v) => JSON.stringify(v)).join(',\n')}\n]`; const { commit, serves, calls, tables, topics, ...h } = m; fs.mkdirSync(path.join(root, '.ctx'), { recursive: true }); fs.writeFileSync(path.join(root, '.ctx/map.json'), `{${JSON.stringify(h).slice(1, -1)},\n${['serves', 'calls', 'tables', 'topics'].map(l).join(',\n')}}\n`); }
    return say(`${m.name}: serves ${m.serves.length} endpoints, makes ${m.calls.length} calls (${m.notRead} could not be read), ${new Set(m.tables.map((t) => t[0])).size} tables, ${m.topics.length} topic links.${flags.has('--write') ? ' Saved .ctx/map.json' : ''}`);
  }
  if (cmd === 'adopt') {
    const r = K.verify(root, cfg), raw = R.git(root, ['ls-files', '-co', '--exclude-standard']).split('\n').filter((f) => K.CONTEXT_FILES.test(f) && !/ctx-|^\.ctx\//.test(f)), g = new Map();
    for (const f of raw) { const k = f.includes('/') ? f.split('/').slice(0, 2).join('/') : f; (g.get(k) || g.set(k, []).get(k)).push(f); }
    if (!raw.length) return say('No AI files yet.');
    for (const [k, fs3] of g) { const n = fs3.reduce((a, f) => a + R.read(root, f).split('\n').length, 0), e = r.out.filter((o) => fs3.includes(o.file) && o.level === 'error'); say(`${k}: ${fs3.length} files, ${n} lines, ${e.length} problems`); e.slice(0, 5).forEach((o) => say(`  - ${o.file}:${o.line} ${o.msg}`)); }
    return say('Keep what is right, fix the problems above, and leave their own skills alone.');
  }
  if (cmd === 'report') {
    const l = (fs.existsSync(path.join(R.stateDir(root), 'log.jsonl')) ? fs.readFileSync(path.join(R.stateDir(root), 'log.jsonl'), 'utf8') : '').split('\n').filter(Boolean).map((x) => JSON.parse(x)), n = (c, p = () => true) => l.filter((x) => x.cmd === c && p(x)).length;
    return say(`Tickets started: ${n('start')}\nFinished: ${n('done', (x) => x.ready)}\nFinish refused: ${n('done', (x) => !x.ready)}\nChecks run: ${n('check')} (${n('check', (x) => !x.ok)} failed)\nThis stays on your machine.`);
  }
  throw new Error(`Unknown command "${cmd}". Run: node .ctx/ctx.mjs help`);
}

// Optional hook. Refuses to stop once per state of the files, and never blocks when anything goes wrong.
function stopHook(root, cfg) {
  try {
    let inp = {}; try { inp = JSON.parse(fs.readFileSync(0, 'utf8') || '{}'); } catch { /* no input */ }
    const st = G.loadState(root); if (inp.stop_hook_active || !st.ticket) return;
    const ch = [...R.changedFiles(root, R.baseCommit(root, cfg, st)).keys()].filter(R.isCode); if (!ch.length) return;
    const tree = R.treeId(root); if (st.done?.tree === tree || st.nagged === tree) return;
    G.saveState(root, { ...st, nagged: tree });
    say(JSON.stringify({ decision: 'block', reason: 'Code changed but "node .ctx/ctx.mjs done -" has not passed on these files. Run it, or tell the person what is still open.' }));
  } catch { /* a hook must never stop the work */ }
}

function join() {
  const fs2 = args.flatMap((a) => (fs.statSync(a).isDirectory() ? fs.readdirSync(a).filter((f) => f.endsWith('.json')).map((f) => path.join(a, f)) : [a]));
  const maps = fs2.map((f) => R.readJson(f)).filter((m) => m?.serves), pre = maps.flatMap((m) => m.prefixes || []);
  let ok = 0; const lost = [], links = new Map();
  for (const m of maps) for (const [v, p, at] of m.calls) {
    let best = 0, to = null; for (const o of maps) for (const [w, s] of o.serves) if (v === w || v === 'ANY' || w === 'ANY') { const k = M.pathMatch(p, s, pre); if (k > best) { best = k; to = o.name; } }
    if (to) { ok++; const k = `${m.name} -> ${to}`; links.set(k, (links.get(k) || 0) + 1); } else lost.push(`${m.name} ${v} ${p}  ${at}`);
  }
  const tab = new Map(); for (const m of maps) for (const [t] of m.tables) (tab.get(t) || tab.set(t, new Set()).get(t)).add(m.name);
  if (json) return say(JSON.stringify({ links: [...links], lost, shared: [...tab].filter(([, s]) => s.size > 1).map(([t, s]) => [t, [...s]]) }));
  say(`${maps.length} repos, ${ok} calls matched, ${lost.length} not matched.`); [...links].sort((a, b) => b[1] - a[1]).forEach(([k, n]) => say(`- ${k}: ${n} calls`));
  const sh = [...tab].filter(([, s]) => s.size > 1); if (sh.length) { say('Tables used by more than one repo:'); sh.slice(0, 20).forEach(([t, s]) => say(`- ${t}: ${[...s].join(', ')}`)); }
  if (lost.length) { say('No mapped repo serves these. Either a repo is missing, or the call is broken:'); lost.slice(0, flags.has('--all') ? 1e9 : 15).forEach((l) => say(`- ${l}`)); if (lost.length > 15 && !flags.has('--all')) say(`  ${more(lost.length - 15).trim()} (--all shows them)`); }
}

try { main(); } catch (e) { console.error(`ctx: ${process.env.CTX_DEBUG ? e.stack : e.message}`); process.exitCode = 2; }
