#!/usr/bin/env node
// ctx: context and checks for AI coding tools and the people who use them. Node 20 or later, no packages, no AI in it.
import fs from 'node:fs';
import path from 'node:path';
import * as R from './lib/repo.mjs';
import { buildIndex, history } from './lib/index.mjs';
import { impact, fold } from './lib/impact.mjs';
import { endpointsReaching } from './lib/map.mjs';
import { scan } from './lib/scan.mjs';
import { pages, MADE, RULES } from './lib/pages.mjs';
import { product, putInto, publish } from './lib/shared.mjs';
import * as L from './lib/lookup.mjs';
import * as K from './lib/knowledge.mjs';
import * as G from './lib/gate.mjs';
import * as B from './lib/rules.mjs';

const HELP = `ctx: context and checks for this repository

While you work
  start <file|-|"text">   rules, likely files, catalogue lines and other applications for a piece of work
  find <words>            search the catalogue of all applications, the rules and the code on this computer
  impact [files]          what else is involved, and what to retest (no files: your current change)
  impact <table.column>   where a column ends up: code, API, database logic, reports, other applications
  check [--full]          run the checks and related tests for your change, update the catalogue, record the result
  check -- <command>      run your own command and record the result
  check --before -- <c>   bug: does your new test fail on the old code? Runs it on the starting commit
  done <file|->           is it finished? Needs AC lines with proof, and says what is missing

Setup and pipeline
  catalog                 write docs/catalog from the code
  rules                   business rules: how many are confirmed, and where the code decides something no rule cites
  rules <file|folder>     the places there that refuse, check, calculate or change a state
  rules --save [ids]      check docs/catalog/rules.md and remember the code behind each rule. Name a rule to accept its changed code
  catalog --into <dir>    also put it into a product context folder and rebuild product.md
  verify                  is the context still true? Fails when the catalogue does not fit the code
  publish                 pipeline, after a merge: send the catalogue to the product context repository
  sync                    fetch the product context now
  report                  what was started, finished and refused on this computer`;

const argv = process.argv.slice(2), cmd = argv.shift(), dd = argv.indexOf('--');
const custom = dd >= 0 ? argv.splice(dd).slice(1).join(' ') : '';
const into = argv.indexOf('--into') >= 0 ? argv.splice(argv.indexOf('--into'), 2)[1] : null;
const flags = new Set(argv.filter((a) => a.startsWith('--'))), args = argv.filter((a) => !a.startsWith('--'));
const say = (...a) => console.log(...a);
const text = () => { const a = args.join(' '); if (a === '-') return fs.readFileSync(0, 'utf8'); if (args.length === 1 && fs.existsSync(a) && fs.statSync(a).isFile()) return fs.readFileSync(a, 'utf8'); return a; };

function main() {
  if (!cmd || cmd === 'help' || flags.has('--help')) return say(HELP);
  const root = R.findRoot(), cfg = R.loadConfig(root); cfg.application.name ||= path.basename(root);
  if (cmd === 'hook') return hook(root, cfg);
  const ix = () => buildIndex(root, cfg), late = (f) => K.isExpired(f, K.today()), t0 = Date.now();
  const log = (o) => { try { fs.appendFileSync(path.join(R.stateDir(root), 'log.jsonl'), `${JSON.stringify({ at: new Date().toISOString(), cmd, ms: Date.now() - t0, ...o })}\n`); } catch { /* the log is optional */ } };
  const shared = () => product(root, cfg), rules = (p) => [...K.facts(root), ...(p.dir ? K.facts(p.dir, 'facts') : [])].filter((f) => f.rule);
  const print = (out, o = {}) => { const s = out.join('\n'); say(s); log({ ...o, tokens: Math.round(s.length / 4) }); };
  const made = () => pages(scan(root, cfg)), saved = (f) => R.read(root, `${cfg.catalog.folder}/${f}`), shareable = (p) => ({ ...p, ...(saved(RULES) ? { [RULES]: saved(RULES) } : {}) });
  const write = (p) => { const d = path.join(root, cfg.catalog.folder), ch = []; fs.mkdirSync(d, { recursive: true }); for (const f of MADE) { const old = saved(f); if (p[f] === undefined) { if (old) { fs.rmSync(path.join(d, f)); ch.push(`${f} (removed)`); } } else if (old !== p[f]) { fs.writeFileSync(path.join(d, f), p[f]); ch.push(f); } } return ch; };
  // What this change takes away from other applications.
  const cross = (p) => { const base = R.baseCommit(root, cfg, G.loadState(root)), c = L.broken(root, cfg, base, p, L.catalogue(root, cfg, shared())), t = B.touched(root, cfg, base); return { must: [...c.must, ...t.must], notes: [...c.notes, ...t.edits.map((e) => e.msg)], confirmed: t.edits.filter((e) => e.by) }; };

  if (cmd === 'start') {
    const t = text(); if (!t.trim()) throw new Error('Give the text of the work, a file, or - to read it from standard input.');
    const p = shared(), x = ix(), cat = L.catalogue(root, cfg, p), title = t.trim().split('\n')[0].slice(0, 120), head = R.git(root, ['rev-parse', 'HEAD']).trim();
    G.saveState(root, { base: R.baseCommit(root, cfg, {}) || head, ticket: title, at: new Date().toISOString(), refused: 0 });
    const r = L.start(root, cfg, x, cat, rules(p), late, t);
    return print([`# Context for: ${title}`, '', ...r.out, ...(cat.own ? [] : ['', 'This repository has no catalogue yet. Make it with: node .ctx/ctx.mjs catalog']), ...(p.note ? ['', `Note: ${p.note}`] : []), '', 'These are pointers. Read the code itself. More: node .ctx/ctx.mjs find <words>, or impact <files>'], { title, files: r.files });
  }
  if (cmd === 'find') { const q = args.join(' '); if (!q) throw new Error('Give one or more words.'); const p = shared(); return print([...L.find(root, L.catalogue(root, cfg, p), rules(p), late, q), ...(p.note ? ['', `Note: ${p.note}`] : [])], { q }); }
  if (cmd === 'impact') {
    const x = ix(), h = history(root, cfg), p = shared(), cat = L.catalogue(root, cfg, p), out = [];
    const reach = (files) => { const e = endpointsReaching(x, files).filter((o) => !files.includes(o.file)); if (e.length) out.push('', '## Endpoints that can lead here (possible, not proven)', ...e.slice(0, 5).map((o) => { const s = x.files[o.file].serves; return `- ${o.file}  ${s[0][0]} ${s[0][1]}${s.length > 1 ? ` and ${s.length - 1} more` : ''}`; })); };
    const known = (files) => { const a = L.about(root, x, cat, files, cfg); if (a.rules.length) out.push('', '## Business rules in these files', ...a.rules); if (a.lines.length) out.push('', '## Catalogue', ...a.lines); reach(files); out.push('', '## Other applications', ...(a.out.length ? a.out : [cat.links.length ? '- no user of these files found' : `- ${p.note || 'not known'}`])); if (a.again.length) out.push('', '## Retest there', ...a.again); };
    const col = args.length === 1 && !R.exists(root, args[0]) && args[0].toLowerCase().match(/^(\w+)\.(\w+)$/), trace = col && L.column(root, x, cat, col[1], col[2]); if (trace) return print(trace, { files: 1 });
    if (args.length) {
      const files = args.map((f) => path.relative(root, path.resolve(f)).split(path.sep).join('/')); for (const f of files) if (!x.all.includes(f)) out.push(`(not a known file: ${f})`);
      const r = K.factsFor(rules(p), { files }); if (r.length) out.push('## Rules that people confirmed', ...r.map((f) => L.factLine(f, late(f))), '');
      const it = fold(impact(x, h, files)).filter((i) => i.score >= 0.08); out.push('## Likely also involved', ...(it.length ? it.slice(0, 12).map((i) => `- ${i.file}  (${i.why.join('; ')})`) : ['- nothing found. New files have no history yet']));
      known(files); return print(out, { files: files.length });
    }
    const pg = made(), c = cross(pg), r = G.review(root, cfg, x, h, c); out.push(`${r.files.length} files changed.`);
    if (r.must.length) out.push('', '## Deal with these, or explain them in "done"', ...r.must.map((m) => `- ${m.msg}`));
    if (r.look.length) out.push('', '## Worth a look', ...r.look.map((i) => `- ${i.file}  (${i.why.join('; ')})`));
    if (r.facts.length) out.push('', '## Rules for these files', ...r.facts.map((f) => L.factLine(f, late(f))));
    if (r.notes.length) out.push('', ...r.notes.map((n) => `Note: ${n}`)); if (r.files.length) known(r.files.filter((f) => x.files[f] && !R.isTest(f)));
    return print(out, { files: r.files.length, must: r.must.length });
  }
  if (cmd === 'check' && flags.has('--before')) {
    if (!custom) throw new Error('Give the test command: check --before -- <command>');
    const r = G.before(root, cfg, custom); log({ before: true, ok: r.fails }); say(r.fails ? `GOOD: the test fails on the old code, so it shows the bug.\n${r.out}` : `The test ${r.empty ? 'did not run' : 'also passes'} on the old code, so it does not show the bug.\n${r.out}`); if (!r.fails) process.exitCode = 1; return;
  }
  if (cmd === 'check') {
    if (saved('application.md')) { const ch = write(made()); if (ch.length) say(`Catalogue updated: ${ch.join(', ')}. Commit it with your change.`); }
    const mv = B.follow(root, cfg); if (mv.moved) say(`Business rules: line numbers of ${mv.moved} rules follow the code. Commit ${mv.file} and .ctx/rules.json with your change.`);
    const r = G.check(root, cfg, custom ? null : ix(), { full: flags.has('--full'), custom, log: (o, out) => { say(`${o.old ? 'OLD ' : o.ok ? 'PASS' : 'FAIL'}  ${o.name}${o.tests != null ? `, ${o.tests} tests` : ''}, ${Math.round(o.ms / 1000)} s${o.old ? ' (already failing before your change, nothing new)' : ''}`); if (!o.ok) say(out); } });
    r.missed.forEach((m) => say(`Note: ${m}`)); log({ ok: r.results.every((c) => c.ok), n: r.results.length });
    if (!r.results.length) say('No check is set up for these files. Use: node .ctx/ctx.mjs check -- <command>');
    if (!r.results.length || r.results.some((c) => !c.ok)) process.exitCode = 1; return;
  }
  if (cmd === 'done') {
    const pg = made(), r = G.done(root, cfg, ix(), history(root, cfg), cross(pg), text()); log({ ready: r.ready, refused: r.no.length });
    if (!r.ready) { say(`NOT FINISHED. ${r.no.length} to fix:`); r.no.forEach((n) => say(`- ${n}`)); if (r.rv.look?.length) { say('Also worth a look:'); r.rv.look.slice(0, 6).forEach((i) => say(`- ${i.file}  (${i.why[0]})`)); } process.exitCode = 1; return; }
    say(`READY FOR REVIEW${r.notTested ? ', BUT NOT TESTED. Tell the person first' : ''}. Text for the pull request:\n\n### Checks`);
    r.rep.ac.forEach((a) => say(`- ${a.text}: ${a.proof}`)); r.checks.forEach((c) => say(`- ${c.ok ? 'Passed' : 'Not passing'}: \`${c.run.slice(0, 160)}\`${c.tests != null ? ` (${c.tests} tests)` : ''}`));
    if (r.rep.assumed.length) { say('\n### Please confirm'); r.rep.assumed.forEach((a) => say(`- ${a}`)); }
    if (r.notes.length || r.rep.approved) { say('\n### Look at this first'); r.notes.forEach((n) => say(`- ${n}`)); if (r.rep.approved) say(`- Agreed before the change: ${r.rep.approved}`); if (r.rep.reviewed) say(`- Fresh review: ${r.rep.reviewed}`); }
    return;
  }
  if (cmd === 'catalog') {
    const o = scan(root, cfg), p = pages(o), ch = write(p); if (into) putInto(path.resolve(into), cfg, shareable(p));
    say(`${cfg.application.name}: ${o.endpoints.length} endpoints, ${o.calls.length} calls, ${Object.keys(o.tables).length} tables, ${new Set(o.sends.map(([t, e]) => e || t)).size} events sent, ${o.listens.length} listened to.`); say(ch.length ? `Written in ${cfg.catalog.folder}: ${ch.join(', ')}` : 'The catalogue was already up to date.');
    if (into) say(`Added to ${into}`); if (o.unread.length) say(`Not everything could be read:\n${o.unread.map(([a, b]) => `- ${a}: ${b}`).join('\n')}`); return;
  }
  if (cmd === 'rules') {
    if (!flags.has('--save')) return print(B.report(root, cfg, args), { q: args.join(' ') });
    const r = B.save(root, cfg, args); if (!r.exists) throw new Error(`There is no ${r.file} yet.`); r.bad.forEach((b) => say(`- ${b}`));
    if (r.held.length) say(`The code behind these changed: ${r.held.join(', ')}. Read it, correct the row, then name them: node .ctx/ctx.mjs rules --save "${r.held[0]}"`);
    const still = r.rules.filter((x) => args.includes(x.id) && /^differs/i.test(x.status)).map((x) => x.id); if (still.length) say(`Still "differs": ${still.join(', ')}. Does the code now do what the person wanted? Then write that as the rule, take out "Wanted", and set "confirmed" with the same name.`);
    say(`${r.rules.length} rules, ${r.questions.length} open questions. ${r.bad.length ? 'Correct the lines above and run this again.' : 'The code behind them is saved in .ctx/rules.json.'}`); if (r.bad.length || r.held.length) process.exitCode = 1; return;
  }
  if (cmd === 'verify') {
    const r = K.verify(root, cfg), man = R.readJson(path.join(root, '.ctx/manifest.json')), pg = made();
    if (!saved('application.md')) r.out.push({ level: 'warn', file: cfg.catalog.folder, line: 0, msg: 'there is no catalogue yet. Run: node .ctx/ctx.mjs catalog' });
    else for (const f of new Set([...Object.keys(pg), ...MADE])) if ((pg[f] || '') !== saved(f).replace(/\r\n/g, '\n')) r.out.push({ level: 'error', file: `${cfg.catalog.folder}/${f}`, line: 0, msg: 'does not fit the code. Run: node .ctx/ctx.mjs catalog, and commit the result' });
    const b = B.load(root, cfg), rule = (level, msg) => r.out.push({ level, file: b.file, line: 0, msg }), refuse = B.points(root, cfg).filter((p) => p.kind === 'refusal');
    if (b.exists) {
      b.bad.forEach((m) => rule('error', m)); const at = (k) => b.rules.concat(b.other).filter((x) => x.places.some((p) => p.is === k)).map((x) => x.id).join(', ');
      if (at('changed')) rule('error', `the code behind ${at('changed')} changed. Read it, correct the row, then run: node .ctx/ctx.mjs rules --save <id>`); if (at('new')) rule('error', `not saved yet: ${at('new')}. Run: node .ctx/ctx.mjs rules --save`); if (at('moved')) rule('warn', `line numbers moved: ${at('moved')}. "check" corrects them`);
      const u = B.uncovered(refuse, b); if (u.length) rule('warn', `${u.length} of ${refuse.length} refusals in the code are in no rule, for example ${u[0].file}:${u[0].line}`);
    } else if (refuse.length > 4) rule('warn', `no business rules yet, and the code refuses something in ${refuse.length} places. Tell your AI tool: extract the business rules`);
    const empty = ['owner', 'criticality', 'lifecycle'].filter((k) => !cfg.application[k] && !(k === 'owner' && /\| Owner \| (?!not filled in)/.test(pg['application.md'] || ''))); if (empty.length) r.out.push({ level: 'warn', file: '.ctx/config.json', line: 0, msg: `application: ${empty.join(', ')} not filled in` });
    const err = r.out.filter((o) => o.level === 'error'); r.out.forEach((o) => say(`${o.level === 'error' ? 'ERROR' : 'warn '}  ${o.file}${o.line ? `:${o.line}` : ''}  ${o.msg}`));
    say(`${r.files} context files, ${r.facts} rules, ${Object.keys(pg).length} catalogue pages: ${err.length} errors, ${r.out.length - err.length} warnings.${man ? ` Kit ${man.version}.` : ''}`); if (err.length) process.exitCode = 1; return;
  }
  if (cmd === 'publish') return say(publish(root, cfg, shareable(made())));
  if (cmd === 'sync') { const p = product(root, cfg, { force: true }); if (p.note) { say(p.note); process.exitCode = 1; } else say(`Product context is up to date: ${path.relative(root, p.dir) || p.dir}`); return; }
  if (cmd === 'report') {
    const f = path.join(R.stateDir(root), 'log.jsonl'), l = (fs.existsSync(f) ? fs.readFileSync(f, 'utf8') : '').split('\n').filter(Boolean).map((x) => JSON.parse(x)), n = (c, q = () => true) => l.filter((x) => x.cmd === c && q(x)).length;
    say(`Started: ${n('start')}\nLookups: ${n('find') + n('impact')}, about ${l.reduce((a, x) => a + (x.tokens || 0), 0)} tokens in total\nChecks run: ${n('check')} (${n('check', (x) => !x.ok)} failed)\nFinished: ${n('done', (x) => x.ready)}\nFinish refused: ${n('done', (x) => !x.ready)}\n\nLast 15:`);
    l.slice(-15).forEach((x) => say(`${x.at.slice(0, 16).replace('T', ' ')}  ${x.cmd.padEnd(7)} ${x.title || x.q || (x.files ? `${x.files} files` : '')}${x.tokens ? ` (${x.tokens} tokens)` : ''}`)); return say('This stays on your computer.');
  }
  throw new Error(`Unknown command "${cmd}". Run: node .ctx/ctx.mjs help`);
}

// Hooks for Claude Code and GitHub Copilot. Each speaks once, and never blocks when anything goes wrong.
function hook(root, cfg) {
  try {
    const i = JSON.parse(fs.readFileSync(0, 'utf8') || '{}'), session = i.session_id || i.sessionId || 'none', st = G.loadState(root), seen = st.hooks?.session === session ? st.hooks : { session };
    if (args[0] === 'edit') {
      const tool = i.tool_name || i.toolName || ''; let a = i.tool_input || i.toolArgs || {}; if (typeof a === 'string') try { a = JSON.parse(a); } catch { a = {}; }
      if (!/edit|write|create|replace|insert|patch/i.test(tool)) return; const f = a.file_path || a.filePath || a.path || ''; if (f && !R.isCode(f)) return;
      const first = !seen.edited, fresh = st.at && Date.now() - Date.parse(st.at) < 12 * 36e5; G.saveState(root, { ...st, hooks: { ...seen, edited: true } });
      if (!first || fresh) return; const why = 'Before the first change, look up the context: run "node .ctx/ctx.mjs start -" with the request on standard input, read what it lists, then make this change again. This reminder comes only once.';
      return say(JSON.stringify({ permissionDecision: 'deny', permissionDecisionReason: why, hookSpecificOutput: { hookEventName: 'PreToolUse', permissionDecision: 'deny', permissionDecisionReason: why } }));
    }
    if (args[0] === 'finish') {
      // Only for work done in this chat: a chat that edits nothing and looked nothing up, such as a review, is left alone.
      const log = i.transcript_path || i.transcriptPath, born = log && fs.existsSync(log) ? fs.statSync(log).birthtimeMs || 0 : 0, here = st.ticket && !(born && Date.parse(st.at) < born);
      if (i.stop_hook_active || (!here && !seen.edited)) return;
      const ch = [...R.changedFiles(root, R.baseCommit(root, cfg, st)).keys()].filter((f) => R.isCode(f) && !/^\.(ctx|claude|github)\//.test(f)); if (!ch.length) return;
      const tree = R.treeId(root); if (st.done?.tree === tree || st.nagged === tree) return; G.saveState(root, { ...st, nagged: tree });
      say(JSON.stringify({ decision: 'block', reason: `Code changed in ${path.basename(root)}, but "node .ctx/ctx.mjs done -" has not passed on these files. Run "check" and then "done", or tell the person what is still open.` }));
    }
  } catch { /* a hook must never stop the work */ }
}

try { main(); } catch (e) { console.error(`ctx: ${process.env.CTX_DEBUG ? e.stack : e.message}`); process.exitCode = 2; }
