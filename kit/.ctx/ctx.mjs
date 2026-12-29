#!/usr/bin/env node
// ctx: context and checks for AI coding tools and the people who use them. Node 20 or later, no packages, no AI in it.
import fs from 'node:fs';
import path from 'node:path';
import * as R from './lib/repo.mjs';
import { buildIndex, history } from './lib/index.mjs';
import { impact, fold } from './lib/impact.mjs';
import { endpointsReaching, pathMatch } from './lib/map.mjs';
import { scan, libraries } from './lib/scan.mjs';
import { pages, MADE, RULES, WRITTEN } from './lib/pages.mjs';
import { product, putInto, publish, create, sources } from './lib/shared.mjs';
import * as W from './lib/written.mjs';
import * as V from './lib/ready.mjs';
import * as P from './lib/parts.mjs';
import { workspace, above, kitRepos } from './lib/workspace.mjs';
import { doctor, report as doctorText } from './lib/doctor.mjs';
import { refresh } from './lib/refresh.mjs';
import * as L from './lib/lookup.mjs';
import * as K from './lib/knowledge.mjs';
import * as G from './lib/gate.mjs';
import * as B from './lib/rules.mjs';
import * as E from './lib/external.mjs';
import * as T from './lib/task.mjs';
import { choose, feature, methods } from './lib/feature.mjs';
import * as M from './lib/measure.mjs';
import * as D from './lib/daily.mjs';
import { arranged, overview, hasWritten } from './lib/layout.mjs';
import { ways, draft, draftTable, added, techs } from './lib/ways.mjs';

const HELP = `ctx: context and checks for this repository

While you work
  start <file|-|"text">   rules, likely files, catalogue lines and other applications for a piece of work
  start ... --bug         the same, with the last changes of the likely files
  find <words>            search the catalogue of all applications, the rules and the code on this computer
  feature <endpoint>      one feature from the endpoint to the tables: steps, rules, events, tests, who calls it. Words also work
  impact [files]          what else is involved, and what to retest (no files: your current change)
  impact <table>          its columns, the code that changes it, the rules, and who else reads it
  impact <table.column>   where a column ends up: code, API, database logic, reports, other applications
  check [--full]          run the checks and related tests for your change, update the catalogue, record the result
  check -- <command>      run your own command and record the result
  check --before -- <c>   bug: does your new test fail on the old code? Runs it on the starting commit
  note <text>             remember for this piece of work: an answer, a decision, a finished step
  resume [title]          go on in a new chat: the request, what was agreed, the changed files
  names <kind> "<text>"   branch and title of the pull request, as the team has agreed (feature, bug, hotfix, refactoring)
  done <file|->           is it finished? Needs AC lines with proof, and says what is missing

The context itself
  refresh                 every repository next to this one: write the pages again, and update the product context folder
  refresh --new <dir>     the same, and make a product context folder first
  catalog                 write the pages of this repository from the code
  health                  files that are large and change often, and whether a test names them
  readiness               write docs/catalog/readiness.md: verified or not, a rating for each topic, what is missing. --numbers prints the ratings only
  pages                   each page: what the program made, which written parts are missing, where the code changed since
  review [page]           a person has checked this page: put their name on it. Without a page: what is not checked yet
  verify                  is the context still true? Fails when it does not fit the code
  rules                   business rules: how many are confirmed, and where the code decides something no rule cites
  rules <file|folder>     the places there that refuse, check, calculate or change a state
  share                   write docs/shared/<application>.md: what teams that call this application need to know
  external [file|folder]  add or renew the shared file of another team's service, or an OpenAPI file. Without a name: list and renew all
  patterns                which library or technique the code uses for each purpose, as a draft for patterns.md
  report [--days <n>]     what was used on this computer: lookups, skills, pages, hooks, errors, finished work
  evaluate [n]            the last n finished changes again: does the lookup name the files that were changed?
  evaluate --ask "<c>"    the questions in .ctx/questions.md, asked with and without the kit. <c> starts your AI tool, such as "claude -p"
  doctor --share          write a file with counts of this computer, to send to the tech lead. No code, no names, no requests
  doctor --join <folder>  read the files of the team as one page
  doctor                  is the kit set up correctly here? What to fix, and how
  workspace               several repositories in one folder: write AGENTS.md there, so that an AI tool that opens the folder knows them
  save [ids]              check what people and their AI tool wrote, and remember the code behind it. Name a row or part to accept its changed code

With a pipeline (optional)
  publish                 after a merge: send the pages to the product context repository
  catalog --into <dir>    put the pages into a product context folder
  sync                    fetch the product context now`;

const argv = process.argv.slice(2), dd0 = argv.shift(), cmd = dd0 === 'save' ? 'rules' : dd0; if (dd0 === 'save') argv.unshift('--save'); const dd = argv.indexOf('--');
const custom = dd >= 0 ? argv.splice(dd).slice(1).join(' ') : '';
const take = (n) => (argv.indexOf(n) >= 0 ? argv.splice(argv.indexOf(n), 2)[1] : null), into = take('--into'), fresh = take('--new'), by = take('--by'), ask_ = take('--ask'), take_name = take('--name'), days_ = take('--days'), join_ = argv.includes('--join');
const flags = new Set(argv.filter((a) => a.startsWith('--'))), args = argv.filter((a) => !a.startsWith('--'));
const say = (...a) => console.log(...a);
const text = () => { const a = args.join(' '); if (a === '-') return fs.readFileSync(0, 'utf8'); if (args.length === 1 && fs.existsSync(a) && fs.statSync(a).isFile()) return fs.readFileSync(a, 'utf8'); return a; };

function main() {
  if (!cmd || cmd === 'help' || flags.has('--help')) return say(HELP);
  if (cmd === 'hook') { let r; try { r = R.findRoot(); hook(r, R.loadConfig(r)); } catch { /* no repository, or settings that cannot be read: say nothing */ } return; }
  if (cmd === 'refresh') { const r = refresh({ into, fresh, any: flags.has('--any-branch') }); say(r.out.join('\n')); if (r.bad) process.exitCode = 1; return; }
  if (cmd === 'workspace') return say(workspace(args[0] ? path.resolve(args[0]) : above(process.cwd())).join('\n'));
  if (cmd === 'doctor' && join_) return say(M.join(args.length ? args : ['.']).join('\n'));
  const root = R.findRoot(), cfg = R.loadConfig(root); cfg.application.name ||= path.basename(root);
  const ix = () => buildIndex(root, cfg), late = (f) => K.isExpired(f, K.today()), t0 = Date.now();
  const log = (o) => { try { fs.appendFileSync(path.join(R.stateDir(root), 'log.jsonl'), `${JSON.stringify({ at: new Date().toISOString(), cmd, ms: Date.now() - t0, ...o })}\n`); } catch { /* the log is optional */ } };
  const shared = () => product(root, cfg), rules = (p) => [...K.facts(root), ...(p.dir ? K.facts(p.dir, 'facts') : [])].filter((f) => f.rule);
  const print = (out, o = {}) => { const s = out.join('\n'); say(s); log({ ...o, tokens: Math.round(s.length / 4) }); };
  let facts_; const look = () => (facts_ ||= Object.assign(scan(root, cfg, { rules: B.load(root, cfg).rules }), { meanings: W.meanings(root, cfg), dataClass: W.classes(root, cfg) })), whole = (p) => V.stamped(root, arranged(root, cfg, p)), made = () => whole(pages(look()));
  // The pages as the code is now, kept for the same files. In a large repository reading takes many seconds. There the last pages are used, and the answer names the files that changed since.
  let older = ''; const kept = path.join(R.stateDir(root), 'pages.json'), setup = `${JSON.stringify(cfg)} ${(R.readJson(path.join(root, '.ctx/manifest.json')) || {}).version}`;
  const keep = (tree) => { const t = Date.now(), p = made(); R.writeJson(kept, { tree: tree || R.treeId(root), setup, ms: Date.now() - t, p }); return p; };
  const now = () => {
    const tree = R.treeId(root), c = R.readJson(kept), fits = c?.setup === setup; if (fits && c.tree === tree) return whole(c.p);
    const since = (from) => { const l = R.git(root, ['diff', '--name-only', from, tree]).split('\n').filter((f) => f && !/^(docs\/catalog|\.ctx)\//.test(f)); if (l.length) older = `This is a large repository, so the lines from the pages are from the last time the pages were made. ${l.length} files changed since then${l.length < 9 ? `: ${l.join(', ')}` : ''}. Read those in the code. "catalog" makes the pages again.`; };
    if (fits && c.ms > 2000) { since(c.tree); return whole(c.p); }
    const made_ = !c && saved('application.md') && R.listFiles(root, cfg).length > 3000 && R.git(root, ['log', '-1', '--format=%H', '--', `${cfg.catalog.folder}/application.md`]).trim();
    if (made_) { since(`${made_}^{tree}`); return Object.fromEntries(MADE.map((f) => [f, P.wholeIn(dir, f)]).filter(([, x]) => x)); }
    return keep(tree);
  };
  const behind = (p) => MADE.filter((f) => { const c = P.cut(f, p[f] || ''); return Object.entries(c).some(([x, s]) => s !== saved(x).replace(/\r\n/g, '\n')) || P.partsIn(dir, f.slice(0, -3)).some((x) => !c[`${f.slice(0, -3)}/${x}`] && P.isPart(dir, `${f.slice(0, -3)}/${x}`)); }), mine = () => W.load(root, cfg), common = (p) => (p.dir ? W.load(root, cfg, { folder: p.dir, check: false }) : { entries: [] });
  const dir = path.join(root, cfg.catalog.folder), saved = (f) => R.read(root, `${cfg.catalog.folder}/${f}`), shareable = (p) => ({ ...p, ...Object.fromEntries([...WRITTEN, 'readiness.md'].filter((f) => saved(f)).map((f) => [f, saved(f)])) });
  const write = (p) => { const ch = P.save(dir, Object.fromEntries(MADE.filter((f) => p[f]).map((f) => [f, p[f]]))); for (const f of MADE) if (!p[f] && saved(f) && !hasWritten(saved(f))) { fs.rmSync(path.join(dir, f)); for (const x of P.partsIn(dir, f.slice(0, -3))) if (P.isPart(dir, `${f.slice(0, -3)}/${x}`)) fs.rmSync(path.join(dir, f.slice(0, -3), x)); ch.push(`${f} (removed)`); } return ch; };
  // Libraries that this change adds: the build files of the starting commit against those of now.
  const BUILD = /(^|\/)(pom\.xml|package\.json|[^/]*\.gradle(\.kts)?|[^/]+\.csproj|requirements[\w-]*\.txt)$/;
  const newLibs = (base) => { const ch = [...R.changedFiles(root, base).keys()]; if (!ch.some((f) => BUILD.test(f))) return []; const at = R.git(root, ['ls-tree', '-r', '--name-only', base]).split('\n').filter((f) => BUILD.test(f)); return added(look().libs, libraries(at, (f) => R.git(root, ['show', `${base}:${f}`])), L.patternsFor(mine(), common(shared()), techs(look().all)).map((x) => x.e)); };
  // What this change takes away from other applications.
  // A row that cites the head of a method speaks about the whole method. The cited line stays the same when only the body changes, so this is said here.
  const inside = (base) => {
    const ch = G.diffSignals(root, base).lines, cache = new Map(), of = (f) => cache.get(f) || cache.set(f, methods(R.read(root, f))).get(f), out = [];
    for (const [e, pg] of [...mine().entries.map((e) => [e, e.page]), ...B.load(root, cfg).rules.map((e) => [e, 'rules.md'])]) for (const p of e.places) { if (p.is === 'changed' || !ch.has(p.file)) continue; const at = p.to || p.line, m = p.end > p.line ? null : of(p.file).find((x) => at >= x.from && at <= x.from + 2 && x.to > at); if (m && ch.get(p.file).some(([a, b]) => a <= m.to && b >= m.from)) { out.push(`"${e.id}" in ${pg} speaks about ${m.name} (${p.name}:${at}), and its code changed. Is the text still true? Correct it if not`); break; } }
    return out;
  };
  const cross = (p) => { const base = R.baseCommit(root, cfg, G.loadState(root)), c = L.broken(root, cfg, base, p, L.catalogue(root, cfg, shared())), t = B.touched(root, cfg, base), n = W.changed(mine()), nl = newLibs(base); return { must: [...c.must, ...t.must, ...nl.filter((x) => x.must).map((x) => ({ key: x.name, msg: x.msg }))], notes: [...c.notes, ...nl.filter((x) => !x.must).map((x) => x.msg), ...t.edits.map((e) => e.msg), ...n.map((e) => `The code behind ${e.id} in ${e.page} changed. Read the row, correct it if needed, then: node .ctx/ctx.mjs save "${e.id}"`), ...inside(base)], confirmed: t.edits.filter((e) => e.by) }; };

  if (cmd === 'start') {
    const t = text(); if (!t.trim()) throw new Error('Give the text of the work, a file, or - to read it from standard input.');
    const p = shared(), x = ix(), f = now(), cat = L.catalogue(root, cfg, p, f), title = t.trim().split('\n')[0].slice(0, 120), head = R.git(root, ['rev-parse', 'HEAD']).trim();
    G.saveState(root, { base: R.baseCommit(root, cfg, {}) || head, ticket: title, at: new Date().toISOString(), tree: R.treeId(root), refused: 0 });
    const r = L.start(root, cfg, x, cat, rules(p), late, t, { own: mine(), shared: common(p) }), old = saved('application.md') && !older ? behind(f) : [];
    if (flags.has('--bug') && r.likely.length) { const c = D.lastChanges(root, r.likely.slice(0, 5)); if (c.length) r.out.push('', '## Last changes of these files', ...c); }
    if (r.schema) { const m = D.newestMigration(x.all); if (m.length) r.out.push('', `Newest migration: ${m.slice(0, 3).join(', ')}. A new one gets the next number.`); }
    if (cfg.plans && r.ask) r.out.push(`Plans are kept in ${cfg.plans === 'openspec' ? 'openspec/, as an OpenSpec change' : cfg.plans}`);
    if (older) p.note = `${p.note ? `${p.note} ` : ''}${older}`;
    if (old.length) p.note = `${p.note ? `${p.note} ` : ''}The saved pages ${old.join(', ')} are behind the code. The lines above are from the code as it is now. "check" or "catalog" saves them.`;
    const kept_ = T.begin(root, t, R.baseCommit(root, cfg, {}) || head, r.out); if (kept_) r.out.push('', `This work was begun before, with ${kept_} notes. Read them: node .ctx/ctx.mjs resume`);
    const src = p.dir ? sources(p.dir) : {}, far = L.neighbours(cat), stale = Object.entries(src).filter(([a, v]) => !p.live[a] && a !== cfg.application.name && Date.now() - Date.parse(v.date) > 30 * 864e5 && [...far.uses, ...far.usedBy].some((l) => l.startsWith(`${a} `))).map(([a, v]) => `${a} (${v.date})`); if (stale.length) p.note = `${p.note ? `${p.note} ` : ''}Copied more than 30 days ago: ${stale.join(', ')}. Check the code there, or run "refresh" with those repositories open.`;
    return print([`# Context for: ${title}`, '', ...r.out, ...(saved('application.md') ? [] : ['', 'This repository has no catalogue yet. Make it with: node .ctx/ctx.mjs catalog']), ...(p.note ? ['', `Note: ${p.note}`] : []), '', 'These are pointers. Read the code itself. More: node .ctx/ctx.mjs find <words>, or impact <files>'], { title, files: r.files, weak: r.out.some((l) => l.startsWith('WEAK MATCH')) || undefined, missing: r.out.some((l) => l.startsWith('MISSING')) || undefined });
  }
  if (cmd === 'find') { const q = args.join(' '); if (!q) throw new Error('Give one or more words.'); const p = shared(); return print([...L.find(root, L.catalogue(root, cfg, p, now()), rules(p), late, q, { own: mine(), shared: common(p) }), ...(older || p.note ? ['', `Note: ${[p.note, older].filter(Boolean).join(' ')}`] : [])], { q }); }
  if (cmd === 'impact') {
    const x = ix(), h = history(root, cfg), p = shared(), cat = L.catalogue(root, cfg, p, now()), out = [], w = mine();
    const reach = (files) => { const e = endpointsReaching(x, files).filter((o) => !files.includes(o.file)); if (e.length) out.push('', '## Endpoints that can lead here (possible, not proven)', ...e.slice(0, 5).map((o) => { const s = x.files[o.file].serves; return `- ${o.file}  ${s[0][0]} ${s[0][1]}${s.length > 1 ? ` and ${s.length - 1} more` : ''}`; })); };
    const known = (files) => { const a = L.about(root, x, cat, files, cfg); if (a.rules.length) out.push('', '## Business rules in these files', ...a.rules); const n = W.forFiles(w, files, (f) => x.files[f]?.decl || []).filter((e) => !/^done/i.test(e.status)); if (n.length) out.push('', '## Known traps, decisions and flows for these files', ...n.slice(0, 12).map((e) => W.entryLine(e))); if (a.lines.length) out.push('', '## Catalogue', ...a.lines); reach(files); const gap = L.holeLines(cat); if (gap.length) out.push('', '## Not complete', ...gap); out.push('', '## Other applications', ...(a.out.length ? a.out : cat.links.length ? ['- no user of these files found in what could be read', ...L.readHere(cat)] : []), ...L.scope(cat, { short: true }), ...(p.note ? [`Note: ${p.note}`] : [])); if (a.again.length) out.push('', '## Retest there', ...a.again); };
    const col = args.length === 1 && !R.exists(root, args[0]) && args[0].toLowerCase().match(/^(\w+)\.(\w+)$/), trace = col && L.column(root, x, cat, col[1], col[2]); if (trace) return print(trace, { files: 1 }); const one = args.length === 1 && !R.exists(root, args[0]) && L.table(cat, args[0].toLowerCase()); if (one) return print(one, { files: 1 });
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
    const r = G.before(root, cfg, custom); log({ before: true, ok: r.fails }); say(r.fails ? `GOOD: the test fails on the old code, so it shows the bug.\n${r.out}` : r.empty ? `NOT SHOWN: no failed test is in the output, so nothing is proven about the old code. Did the build break, or does the test use something that is new? See the output.\n${r.out}` : `The test also passes on the old code, so it does not show the bug.\n${r.out}`); if (!r.fails) process.exitCode = 1; return;
  }
  if (cmd === 'check') {
    if (saved('application.md')) { const ch = write(made()); if (ch.length) say(`Catalogue updated: ${ch.join(', ')}. Commit it with your change.`); }
    const mv = B.follow(root, cfg).moved + (mine().files.length ? W.save(root, cfg, [], { only: true }).moved : 0); if (mv) say(`Line numbers of ${mv} rows follow the code. Commit docs/catalog and .ctx/rules.json with your change.`);
    const r = G.check(root, cfg, custom ? null : ix(), { full: flags.has('--full'), custom, log: (o, out) => { say(`${o.old ? 'OLD ' : o.ok ? 'PASS' : 'FAIL'}  ${o.name}${o.tests != null ? `, ${o.tests} tests` : ''}, ${Math.round(o.ms / 1000)} s${o.old ? ' (already failing before your change, nothing new)' : ''}`); if (!o.ok) say(out); } });
    r.missed.forEach((m) => say(`Note: ${m}`)); log({ ok: r.results.every((c) => c.ok), n: r.results.length });
    if (!r.results.length) say('No check is set up for these files. Use: node .ctx/ctx.mjs check -- <command>');
    if (!r.results.length || r.results.some((c) => !c.ok)) process.exitCode = 1; return;
  }
  if (cmd === 'done') {
    const pg = made(), r = G.done(root, cfg, ix(), history(root, cfg), cross(pg), text()); log({ ready: r.ready, refused: r.no.length });
    if (!r.ready) { say(`NOT FINISHED. ${r.no.length} to fix:`); r.no.forEach((n) => say(`- ${n}`)); if (r.rv.look?.length) { say('Also worth a look:'); r.rv.look.slice(0, 6).forEach((i) => say(`- ${i.file}  (${i.why[0]})`)); } process.exitCode = 1; return; }
    T.close(root); const nm = D.names(cfg, r.rep.kind, G.loadState(root).ticket || ''), bn = D.branchNote(root, cfg, r.rep.kind); if (bn) r.notes.push(bn);
    say(`READY FOR REVIEW${r.notTested ? ', BUT NOT TESTED. Tell the person first' : ''}. Text for the pull request:\n${nm ? `\nTitle: ${nm.title}\n` : ''}\n### Checks`);
    r.rep.ac.forEach((a) => say(`- ${a.text}: ${a.proof}`)); r.checks.forEach((c) => say(`- ${c.ok ? 'Passed' : 'Not passing'}: \`${c.run.slice(0, 160)}\`${c.tests != null ? ` (${c.tests} tests)` : ''}`));
    if (r.rep.assumed.length) { say('\n### Please confirm'); r.rep.assumed.forEach((a) => say(`- ${a}`)); }
    if (r.notes.length || r.rep.approved) { say('\n### Look at this first'); r.notes.forEach((n) => say(`- ${n}`)); if (r.rep.approved) say(`- Agreed before the change: ${r.rep.approved}`); if (r.rep.reviewed) say(`- Fresh review: ${r.rep.reviewed}`); }
    return;
  }
  if (cmd === 'note') { const s = text(); if (!s.trim()) throw new Error('Give the text of the note.'); const t = T.note(root, s); return say(`Noted for "${t.title}" (${t.notes.length}).`); }
  if (cmd === 'resume') return print(T.resume(root, args.join(' ')));
  if (cmd === 'share') {
    const r = E.share(root, cfg, now(), { now: K.today() }), f = path.relative(root, r.file).split(path.sep).join('/'); say(`${r.changed ? 'Written' : 'Already up to date'}: ${f}`);
    if (r.open.length) say(`Still open, a person of this team fills it in: ${r.open.join(', ')}.`); return say('Read it before you give it to others. It has the endpoints, events, types and access rights, and what people wrote. It has no tables, no classes and no weak places.');
  }
  if (cmd === 'external') {
    const p = shared(), have = E.externals(root, p); if (!args.length && !Object.keys(have).length) return say(`No services of other teams yet. Add one: external <file or folder of the owner>. They are kept in ${path.relative(root, E.place(root, p)) || '.'}.`);
    const todo = args.length ? args.map((a) => [a, take_name]) : Object.entries(have).filter(([, e]) => e.from && fs.existsSync(path.resolve(root, e.from))).map(([n, e]) => [path.resolve(root, e.from), n]);
    if (!args.length) for (const [n, e] of Object.entries(have)) say(`${E.stateOf(n, e)}, owner ${e.owner || 'not known'}${e.from && fs.existsSync(path.resolve(root, e.from)) ? '' : '. Its source is not on this computer: ask the owner for a new file'}`);
    for (const [src, name] of todo) {
      const r = E.add(root, p, src, { name, now: K.today() }); if (r.isNew || r.changes.length) say(`${r.isNew ? 'Added' : 'Renewed'} ${r.id}: ${path.relative(root, r.file).split(path.sep).join('/')}`); else if (args.length) say(`${r.id} is already up to date.`);
      const cat = L.catalogue(root, cfg, p, now()), calls = cat.links.filter((l) => l.section === 'Calls between applications' && l.cells.Of === r.id && l.cells['Called by'] === cfg.application.name), mineCalls = cat.rows.filter((x) => x.app === cfg.application.name && x.section === 'Calls it makes');
      if (r.isNew && calls.length) say(`Called from here: ${[...new Set(calls.map((l) => l.cells.Endpoint))].slice(0, 8).join(', ')}`);
      for (const c of r.changes) { const [v, u] = c.name.split(' '), at = c.section === 'Endpoints' && c.kind !== 'new' ? mineCalls.filter((x) => { const [a, b] = x.cells.Call.split(' '); return (a === v || a === 'ANY') && pathMatch(b, u || '') > 0; }).map((x) => x.cells.File) : []; say(`- ${c.kind} ${c.section}: ${c.name}${c.kind === 'CHANGED' ? ` (before: ${c.was || '-'}; now: ${c.now || '-'})` : ''}${at.length ? `. CALLED HERE: ${[...new Set(at)].join(', ')}` : ''}`); }
    }
    return;
  }
  if (cmd === 'feature') {
    const q = args.join(' '); if (!q) throw new Error('Give an endpoint, such as "POST /orders/{id}/cancel", or words of its name.'); const o = look(), l = choose(o, q); if (!l.length) return say(`No endpoint fits "${q}". See ${cfg.catalog.folder}/api.md, or "start" with the words.${o.gaps.filter((g) => /Endpoints|Addresses|Code/.test(g.area)).map((g) => ` The list is NOT COMPLETE: files that ${g.says} (${g.files.length}), such as ${g.files.slice(0, 3).join(', ')}.`).join('')}`);
    if (l.length > 1) return say([`Several fit. Name one:`, ...l.slice(0, 15).map((e) => `- ${e.verb} ${e.path}  (${e.name}, ${e.file.split('/').pop()})`), ...(l.length > 15 ? [`and ${l.length - 15} more`] : [])].join('\n'));
    const e = l[0], p = shared(), cat = L.catalogue(root, cfg, p, now()), r = feature(o, e, (f) => (R.COMMENTED.test(f) ? R.noComments(R.read(root, f)) : R.read(root, f)), { rules: B.load(root, cfg).rules, tests: ix().all.filter(R.isTest) }), who = L.callers(cat, `${e.verb} ${e.path}`), here = L.callersHere(cat, `${e.verb} ${e.path}`), calls = o.gaps.find((g) => g.area === 'Calls'), cut = o.gaps.some((g) => g.area === 'Addresses' && g.files.includes(e.file));
    return print([`# ${e.verb} ${e.path}`, '', ...(e.takes ? [`Takes: ${e.takes}`] : []), ...(e.returns ? [`Returns: ${e.returns}`] : []), `Access: ${e.access || `no rule found next to it. That is not proof that it is open: ${o.gaps.some((g) => g.area === 'Access') ? `look at ${o.gaps.find((g) => g.area === 'Access').files.slice(0, 3).join(', ')}` : 'it can stand in the settings of the framework or in a gateway'}`}`, '', '## Way through the code', ...(r.found ? r.steps.map((s) => `${'  '.repeat(s.depth)}- ${s.f}:${s.m.from} ${s.m.name}`) : [`- ${e.file}, ${e.name}. The steps after it could not be read`]),
      '', '## What it changes', ...(r.tables.length ? r.tables.map((t) => `- ${t}`) : ['- no change of a table found on this way']), ...(r.events.length ? [`- sends ${r.events.join(', ')}`] : []), '', '## Rules on the way', ...(r.rules.length ? r.rules.map(L.ruleLine) : ['- none is written down for these methods']), '', '## Tests', ...(r.tests.length ? r.tests.map((t) => `- ${t}`) : ['- no test names this endpoint']), '', '## Called by', ...here.map((c) => `- this repository: ${c.cells.File}${c.cells['Used in'] ? `, used in ${c.cells['Used in']}` : ''}`), ...(cut ? ['- NOT COMPLETE: the first part of this address stands in another file, so callers with the full address are not found. Search for the last part of the address.'] : []), ...(calls ? [`- NOT COMPLETE: files here that ${calls.says}, with an address that could not be read (${calls.files.length}): ${calls.files.slice(0, 6).map(o.short).join(', ')}${calls.files.length > 6 ? ' and more, see "Not complete" in api.md' : ''}. One of them may call this.`] : []), ...(who.length ? who.map((c) => `- **${c.cells['Called by']}**: ${c.cells.File || c.cells.Files || ''}${c.cells['Used in'] ? `, used in ${c.cells['Used in']}` : ''}`) : here.length ? [] : ['- no caller found in what could be read']), ...L.scope(cat, { short: true }), ...(r.several.length ? ['', `Several classes stand behind ${r.several.join(', ')}. The settings decide which one runs.`] : []), '', 'Read from names and calls in the code. A step through an interface, a queue or a setting can be missing. Open the files.'], { q });
  }
  if (cmd === 'names') { const [k, ...t] = args, n = D.names(cfg, k, t.join(' ')); if (!k) throw new Error('Give the kind of work: names feature "4711 Export the list"'); return say(n ? `Branch: ${n.branch}\nTitle:  ${n.title}` : 'No names are agreed in this repository. Look at the last merged branches and do the same. To agree on names: "names" in .ctx/config.json, for example "standard".'); }
  if (cmd === 'health') { const x = ix(), l = D.hot(root, x.all); return print(l.length ? ['Large files that were changed often in the last year of work, the most expensive first:', '', '| File | Lines | Changes | Named in a test |', '|---|---|---|---|', ...l.map((h) => `| ${h.f} | ${h.lines} | ${h.n} | ${h.test ? 'yes' : 'no'} |`), '', `More: ${cfg.catalog.folder}/health.md, security.md and testing.md.`] : ['No large file changes often, or the history of this copy is cut short. Use the lists in health.md.'], { files: l.length }); }
  if (cmd === 'doctor') { const p = shared(), pg = made(), l = doctor(root, cfg, { behind: saved('application.md') ? behind(pg) : [], written: mine(), scope: L.scope(L.catalogue(root, cfg, p, pg)), note: p.note, unread: look().unread.filter(([a]) => /not read|no page/.test(a)) }); if (flags.has('--share')) { const s = M.share(root, cfg, l, (R.readJson(path.join(root, '.ctx/manifest.json')) || {}).version); return say(`Written: ${s.file}\nIt holds only counts per week, the name of the application, and the versions of the kit, Node and the system. Read it, then send it yourself.`); } say(doctorText(l)); log({ fix: l.filter((x) => x[0] === 'fix').length }); if (l.some((x) => x[0] === 'fix')) process.exitCode = 1; return; }
  if (cmd === 'catalog') {
    const p = keep(), o = look(), ch = write(p); if (into) putInto(path.resolve(into), cfg, shareable(p), root);
    say(`${cfg.application.name}: ${o.endpoints.length} endpoints, ${o.calls.length} calls, ${Object.keys(o.tables).length} tables, ${new Set(o.sends.map(([t, e]) => e || t)).size} events sent, ${o.listens.length} listened to.`); say(ch.length ? `Written in ${cfg.catalog.folder}: ${ch.join(', ')}` : 'The catalogue was already up to date.');
    if (into) say(`Added to ${into}`); if (o.unread.length) say(`Not everything could be read:\n${o.unread.map(([a, b]) => `- ${a}: ${b}`).join('\n')}`); return;
  }
  const words_ = () => { const p = shared(); return L.glossary(mine(), common(p), L.catalogue(root, cfg, p, now())); };
  if (cmd === 'rules') {
    if (!flags.has('--save')) return print(B.report(root, cfg, args), { q: args.join(' ') });
    if (mine().entries.some((e) => e.part)) write(keep()); // puts each written part in its place
    // A wrong line number that hits some other code cannot be found by a program. So each new place is shown once, with its code.
    const fresh = [...B.load(root, cfg).rules, ...mine().entries].flatMap((e) => e.places.filter((p) => p.is === 'new').map((p) => `  ${e.id}  ${p.name}:${p.line}  ${(R.read(root, p.file).split('\n')[p.line - 1] || '').trim().slice(0, 110)}`)); if (fresh.length) say(`New places. Does each line show what you wrote? If not, correct it.\n${fresh.slice(0, 80).join('\n')}${fresh.length > 80 ? `\n  and ${fresh.length - 80} more` : ''}\n`);
    const w = mine().files.length ? W.save(root, cfg, args) : { entries: [], bad: [], held: [], files: [] }, r = B.save(root, cfg, args); if (!r.exists && !w.files.length) throw new Error(`There is no ${r.file} yet, and no other page that people write.`); r.held.push(...w.held); r.bad.push(...w.bad.map((b) => `${b.page}: ${b.msg}`)); { const g = w.files.includes('glossary.md') ? words_() : { bad: [], look: [] }; r.bad.push(...g.bad.map((m) => `glossary.md: ${m}`)); g.look.forEach((m) => say(`Look: ${m}`)); } r.bad.forEach((b) => say(`- ${b}`));
    if (r.held.length) say(`The code behind these changed: ${r.held.join(', ')}. Read it, correct what is written, then name them: node .ctx/ctx.mjs save "${r.held[0]}"`);
    const still = r.rules.filter((x) => args.includes(x.id) && /^differs/i.test(x.status)).map((x) => x.id); if (still.length) say(`Still "differs": ${still.join(', ')}. Does the code now do what the person wanted? Then write that as the rule, take out "Wanted", and set "confirmed" with the same name.`);
    // An AI tool may copy a name from somewhere else. A yes counts only for the row it was given for.
    const was = (pg) => R.git(root, ['show', `HEAD:${cfg.catalog.folder}/${pg}`]), old = new Map(), isNew = (pg, line, status) => { if (!old.has(pg)) old.set(pg, was(pg)); const o = old.get(pg); return !o.split('\n').some((l) => l.includes(status) && (l === line || l.split('|')[1]?.trim() === line.split('|')[1]?.trim())); };
    const claims = [...r.rules.map((x) => ({ id: x.id, by: /^confirmed\s+\S/i.test(x.status), pg: 'rules.md', line: `| ${x.id} |`, status: x.status })), ...w.entries.filter((e) => e.page !== 'flows.md').map((e) => ({ id: e.id, by: e.by, pg: e.page, line: e.line, status: e.status }))].filter((x) => x.by && isNew(x.pg, x.line, x.status));
    if (claims.length) say(`New since the last commit, confirmed by a person: ${claims.map((x) => `${x.id} (${x.status.replace(/^confirmed\s+/i, '')})`).join(', ')}. Did this person say yes to exactly this row? If not, write "code".`);
    // Rules and words also stand on the pages made from the code.
    if (saved('application.md') && !r.bad.length && (fresh.length || args.length)) { facts_ = null; const ch = write(keep()); if (ch.length) say(`Also renewed: ${ch.join(', ')}`); }
    say(`${r.rules.length} rules, ${r.questions.length} open questions${w.files.map((f) => { const l = w.entries.filter((e) => e.page === f); return `, ${f}: ${l.length} ${l[0]?.part ? 'written parts' : 'rows'}`; }).join('')}. ${r.bad.length ? 'Correct the lines above and run this again.' : 'The code behind them is saved in .ctx/rules.json.'}`); if (r.bad.length || r.held.length) process.exitCode = 1; return;
  }
  const verifyAll = () => {
    const r = K.verify(root, cfg), pg = made();
    if (!saved('application.md')) r.out.push({ level: 'warn', file: cfg.catalog.folder, line: 0, msg: 'there is no catalogue yet. Run: node .ctx/ctx.mjs catalog' });
    else for (const f of behind(pg)) r.out.push({ level: 'error', file: `${cfg.catalog.folder}/${f}`, line: 0, msg: 'does not fit the code. Run: node .ctx/ctx.mjs catalog, and commit the result' });
    const b = B.load(root, cfg), rule = (level, msg) => r.out.push({ level, file: b.file, line: 0, msg }), refuse = B.points(root, cfg).filter((p) => p.kind === 'refusal');
    if (b.exists) {
      b.bad.forEach((m) => rule('error', m)); const at = (k) => b.rules.concat(b.other).filter((x) => x.places.some((p) => p.is === k)).map((x) => x.id).join(', ');
      if (at('changed')) rule('error', `the code behind ${at('changed')} changed. Read it, correct the row, then run: node .ctx/ctx.mjs save <id>`); if (at('new')) rule('error', `not saved yet: ${at('new')}. Run: node .ctx/ctx.mjs save`); if (at('moved')) rule('warn', `line numbers moved: ${at('moved')}. "check" corrects them`);
      const u = B.uncovered(refuse, b); if (u.length) rule('warn', `${u.length} of ${refuse.length} refusals in the code are in no rule, for example ${u[0].file}:${u[0].line}`);
    } else if (refuse.length > 4) rule('warn', `no business rules yet, and the code refuses something in ${refuse.length} places. Tell your AI tool: extract the business rules`);
    const w = mine(); r.written = w.entries.length; w.bad.forEach((x) => r.out.push({ level: 'error', file: `${cfg.catalog.folder}/${x.page}`, line: 0, msg: x.msg })); const gl = words_(); gl.bad.forEach((m) => r.out.push({ level: 'error', file: 'glossary.md', line: 0, msg: m })); gl.look.forEach((m) => r.out.push({ level: 'warn', file: 'glossary.md', line: 0, msg: m })); for (const [l, what] of [[W.unsaved(w), 'not saved yet. Run: node .ctx/ctx.mjs save'], [W.changed(w), 'the code behind it changed. Read it, correct what is written, then run: node .ctx/ctx.mjs save <id>']]) for (const f of new Set(l.map((e) => e.page))) r.out.push({ level: 'warn', file: `${cfg.catalog.folder}/${f}`, line: 0, msg: `${l.filter((e) => e.page === f).map((e) => e.id).join(', ')}: ${what}` });
    const empty = ['id', 'owner', 'criticality', 'lifecycle'].filter((k) => !cfg.application[k] && !(k === 'owner' && /\| Owner \| (?!not filled in)/.test(pg['application.md'] || ''))); if (empty.length) r.out.push({ level: 'warn', file: '.ctx/config.json', line: 0, msg: `application: ${empty.join(', ')} not filled in` });
    return { ...r, pg, b, w };
  };
  if (cmd === 'verify') {
    const r = verifyAll(), pg = r.pg, man = R.readJson(path.join(root, '.ctx/manifest.json'));
    const err = r.out.filter((o) => o.level === 'error'); r.out.forEach((o) => say(`${o.level === 'error' ? 'ERROR' : 'warn '}  ${o.file}${o.line ? `:${o.line}` : ''}  ${o.msg}`));
    say(`${r.files} context files, ${r.b.rules.length} business rules, ${r.written} other written rows and parts${r.facts ? `, ${r.facts} facts` : ''}, ${Object.keys(pg).length} pages made from the code: ${err.length} errors, ${r.out.length - err.length} warnings.${man ? ` Kit ${man.version}.` : ''}`); if (err.length) process.exitCode = 1; return;
  }
  if (cmd === 'readiness') {
    const o = look(); o.linked = !!(shared().dir || Object.keys(shared().live).length); const v = verifyAll(), list = V.topics(o, v.w, v.b, cfg, root, { ...v.pg, ...Object.fromEntries(WRITTEN.filter((f) => saved(f)).map((f) => [f, saved(f)])) }, v);
    if (flags.has('--numbers')) return say(list.map((t) => `${t.name}\t${t.rating}`).join('\n'));
    const ev = M.readLog(root).filter((x) => x.cmd === 'evaluate' && x.n >= 10).at(-1), found = ev ? `Lookup test of ${ev.at.slice(0, 10)}: at least one right file for ${ev.hit} of the last ${ev.n} finished changes.` : 'Lookup test: not run yet. `node .ctx/ctx.mjs evaluate` counts how often the lookup names the files that were really changed.', s = V.readyPage(root, cfg, o, list, v.b, v.w, v.pg, v, K.today()).replace(/^(\*\*.*\n)/m, `$1\n${found}\n`); fs.mkdirSync(path.join(root, cfg.catalog.folder), { recursive: true }); fs.writeFileSync(path.join(root, cfg.catalog.folder, 'readiness.md'), s);
    say(s.split('\n').find((l) => l.startsWith('**')).replace(/\*\*/g, '')); list.forEach((t) => say(`${t.rating}  ${t.name.padEnd(24)}${t.ev.filter((e) => !e[1]).map((e) => e[0]).join(', ') || (t.seen ? '' : 'a person has to check the pages')}`)); return say(`Written: ${cfg.catalog.folder}/readiness.md`);
  }
  if (cmd === 'review') {
    const p = made(), name = by || R.git(root, ['config', 'user.name']).trim(); if (saved('application.md') && behind(p).length) throw new Error(`These pages are behind the code: ${behind(p).join(', ')}. Run "catalog" first.`);
    if (!args.length) return say(Object.keys(p).map((f) => { const x = V.state(root, f, p[f].replace(/^\*\*Checked:\*\* .*\n\n/m, '')); return `${f.padEnd(16)}${x ? `${x.by}, ${x.date}${x.changed.length ? `. Different since then: ${x.changed.join(', ')}` : ''}` : 'nobody has checked it yet'}`; }).join('\n'));
    if (!name) throw new Error('Whose check is this? Add --by "<name>".'); for (const f of args) { const g = f.endsWith('.md') ? f : `${f}.md`; if (!MADE.includes(g)) throw new Error(`${g} is not a page made from the code. In the pages that people write, each row has its own status.`); V.review(root, g, p[g], name, K.today()); } write(made()); return say(`Checked by ${name}: ${args.join(', ')}. Commit ${cfg.catalog.folder} and .ctx/reviews.json.`);
  }
  if (cmd === 'pages') {
    if (!saved('application.md')) throw new Error('There are no pages yet. Make them first: node .ctx/ctx.mjs catalog'); const w = mine(), W1 = 26;
    overview(root, cfg, now(), w.entries).forEach(([f, a, b, c]) => say(`${f.padEnd(W1)}${a}, ${b}${c}`)); const biz = B.load(root, cfg);
    for (const f of WRITTEN) { const l = f === RULES ? biz.rules.map((r) => ({ by: /^confirmed/i.test(r.status) })) : w.entries.filter((e) => e.page === f); say(`${f.padEnd(W1)}${l.length ? `${l.length} rows, ${l.filter((e) => e.by).length} confirmed by a person` : 'not started'}`); }
    return say('\nHow a page is built: .ctx/pages/<page>. Write a missing part between its two "written" marks in the page, then: node .ctx/ctx.mjs save');
  }
  if (cmd === 'patterns') {
    const p = shared(), all = [[cfg.application.name, root], ...Object.entries(p.live).map(([n, x]) => [n, x.root])], rows = draft(all.map(([n, d]) => [n, d, ways(R.listFiles(d, R.loadConfig(d)), (f) => R.read(d, f))])), have = L.patternsFor(mine(), common(p), techs(look().all));
    say(draftTable(rows) || 'No library or technique known to this command was found.'); if (have.length) say(`\nAlready agreed: ${have.map((x) => `${x.e.id} ${x.e.cells.For} (${x.app || 'this application'})`).join(', ')}`);
    return say(`\nThis is what the code does, not what is wanted. A person chooses, then it goes into patterns.md ${p.dir ? `in ${path.relative(root, p.dir) || p.dir}, one list for all applications. Only what is different here goes into ${cfg.catalog.folder}/patterns.md` : `in ${cfg.catalog.folder}. With several applications, keep one list in the product context folder`}.`);
  }
  if (cmd === 'publish') return say(publish(root, cfg, shareable(made())));
  if (cmd === 'sync' && !cfg.product.repo && !cfg.product.folder) { const l = Object.keys(product(root, cfg).live); return say(`No product context is set for this repository, and none is needed as long as the repositories lie next to each other.${l.length ? ` Read directly: ${l.join(', ')}.` : ' None with the kit lies next to this one.'}\nTo make one: node .ctx/ctx.mjs refresh --new ../product-context`); }
  if (cmd === 'sync') { const p = product(root, cfg, { force: true }); if (p.note) { say(p.note); process.exitCode = 1; } else say(`Product context is up to date: ${path.relative(root, p.dir) || p.dir}`); return; }
  if (cmd === 'report') return say(M.report(root, Number(days_) || 0).join('\n'));
  if (cmd === 'evaluate') {
    if (ask_) { const near = kitRepos(path.dirname(root)).filter((d) => path.resolve(d) !== path.resolve(root)); return say(M.ask(root, ask_, { near, only: args, log: (r) => say(`${r.id} ${r.kind.padEnd(7)} ${r.right} of ${r.of}, ${r.sec} s`) }).join('\n')); }
    const p = shared(), n = Number(args[0]) || 40, r = M.replay(root, cfg, ix(), L.catalogue(root, cfg, p, now()), n), qs = M.questions(root).length; say(M.replayText(r, MADE.filter((f) => saved(f))).join('\n')); say(`\n${qs ? `${qs} questions are in ${M.QUESTIONS}. Ask them with and without the kit: evaluate --ask "<command of your AI tool>". Each question is two AI runs.` : `No questions yet. Ten questions with agreed answers show more: say "write our ten questions".`}`); log({ n: r.n, hit: r.hit }); return;
  }
  throw new Error(`Unknown command "${cmd}". Run: node .ctx/ctx.mjs help`);
}

// Hooks for Claude Code and GitHub Copilot. Each speaks once, and never blocks when anything goes wrong.
function hook(root, cfg) {
  try {
    const i = JSON.parse(fs.readFileSync(0, 'utf8') || '{}'), session = i.session_id || i.sessionId || 'none', st = G.loadState(root), seen = st.hooks?.session === session ? st.hooks : { session };
    if (args[0] === 'compact') { const t = T.current(root); if (t && Date.now() - Date.parse(t.last) < 2 * 864e5) { M.note(root, { cmd: 'hook', what: 'compact', spoke: true }); say(JSON.stringify({ hookSpecificOutput: { hookEventName: 'SessionStart', additionalContext: `The chat was shortened. Open work here: "${t.title}". What was agreed and done: node .ctx/ctx.mjs resume` } })); } return; }
    if (args[0] === 'edit') {
      const tool = i.tool_name || i.toolName || ''; let a = i.tool_input || i.toolArgs || {}; if (typeof a === 'string') try { a = JSON.parse(a); } catch { a = {}; }
      if (!/edit|write|create|replace|insert|patch/i.test(tool)) return; const f = a.file_path || a.filePath || a.path || ''; if (f && !R.isCode(f)) return;
      const first = !seen.edited, fresh = st.at && Date.now() - Date.parse(st.at) < 12 * 36e5; G.saveState(root, { ...st, hooks: { ...seen, edited: true } });
      if (!first || fresh) return M.note(root, { cmd: 'hook', what: 'edit' }); M.note(root, { cmd: 'hook', what: 'edit', spoke: true }); const why = 'Before the first change, look up the context: run "node .ctx/ctx.mjs start -" with the request on standard input, read what it lists, then make this change again. This reminder comes only once.';
      return say(JSON.stringify({ permissionDecision: 'deny', permissionDecisionReason: why, hookSpecificOutput: { hookEventName: 'PreToolUse', permissionDecision: 'deny', permissionDecisionReason: why } }));
    }
    if (args[0] === 'finish') {
      // Only for work done in this chat: a chat that edits nothing and looked nothing up, such as a review, is left alone.
      const log = i.transcript_path || i.transcriptPath, born = log && fs.existsSync(log) ? fs.statSync(log).birthtimeMs || 0 : 0, here = st.ticket && !(born && Date.parse(st.at) < born);
      const chat = log && M.fromChat(root, cfg, log, seen.chat || 0); if (chat) { if (chat.skills?.length || chat.pages?.length) M.note(root, { cmd: 'chat', skills: chat.skills, pages: chat.pages }); if (chat.seen !== seen.chat) { seen.chat = chat.seen; st.hooks = { ...seen }; G.saveState(root, st); } } M.note(root, { cmd: 'hook', what: 'finish' });
      if (i.stop_hook_active || (!here && !seen.edited)) return;
      const ch = [...R.changedFiles(root, R.baseCommit(root, cfg, st)).keys()].filter((f) => R.isCode(f) && !/^\.(ctx|claude|github)\//.test(f)); if (!ch.length) return;
      const tree = R.treeId(root); if (st.tree && !R.git(root, ['diff', '--name-only', st.tree, tree]).split('\n').some((f) => ch.includes(f))) return; if (st.done?.tree === tree || st.nagged === tree) return; G.saveState(root, { ...st, nagged: tree }); M.note(root, { cmd: 'hook', what: 'finish', spoke: true });
      say(JSON.stringify({ decision: 'block', reason: `Code changed in ${path.basename(root)}, but "node .ctx/ctx.mjs done -" has not passed on these files. Run "check" and then "done", or tell the person what is still open.` }));
    }
  } catch (e) { M.note(root, { cmd: 'hook', what: args[0], error: e.message.slice(0, 200) }); /* a hook must never stop the work */ }
}

try { main(); } catch (e) { try { if (cmd !== 'hook') M.note(R.findRoot(), { cmd, error: e.message.slice(0, 200) }); } catch { /* no repository */ } console.error(`ctx: ${process.env.CTX_DEBUG ? e.stack : e.message}`); process.exitCode = 2; }
