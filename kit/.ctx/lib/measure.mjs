// Is the kit used, and does it help? The log of this computer, a file with counts to send, the replay of finished changes, and questions with agreed answers.
import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { git, isCode, isTest, loadConfig, read, stateDir } from './repo.mjs';
import { rows } from './pages.mjs';
import * as L from './lookup.mjs';

const DAY = 864e5, median = (a) => (a.length ? [...a].sort((x, y) => x - y)[Math.floor(a.length / 2)] : 0), pct = (a, b) => (b ? `${Math.round((a / b) * 100)}%` : '-');
const count = (l) => { const n = {}; for (const x of l) n[x] = (n[x] || 0) + 1; return n; }, top = (n, max = 20) => Object.entries(n).sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1)).slice(0, max);
const logOf = (root) => path.join(stateDir(root), 'log.jsonl');
export const readLog = (root, days) => { let s = ''; try { s = fs.readFileSync(logOf(root), 'utf8'); } catch { return []; } return s.split('\n').flatMap((l) => { try { return l ? [JSON.parse(l)] : []; } catch { return []; } }).filter((x) => !days || Date.now() - Date.parse(x.at) < days * DAY); };
export const note = (root, o) => { try { fs.appendFileSync(logOf(root), `${JSON.stringify({ at: new Date().toISOString(), ...o })}\n`); } catch { /* the log is optional */ } };

// Which skills started and which pages were opened, from the record that Claude Code keeps of a chat. Only the names are taken, never what was said.
export function fromChat(root, cfg, file, seen = 0) {
  let s; try { const size = fs.statSync(file).size; if (size <= seen) return { seen: size }; const f = fs.openSync(file, 'r'), b = Buffer.alloc(size - seen); fs.readSync(f, b, 0, b.length, seen); fs.closeSync(f); s = b.toString('utf8'); } catch { return { seen }; }
  const end = s.lastIndexOf('\n') + 1, skills = [], pages = [], folder = `${cfg.catalog.folder}/`;
  for (const l of s.slice(0, end).split('\n')) {
    if (!l.includes('"tool_use"')) continue; let e; try { e = JSON.parse(l); } catch { continue; }
    for (const c of Array.isArray(e.message?.content) ? e.message.content : []) if (c.type === 'tool_use') {
      if (c.name === 'Skill') { const n = String(c.input?.skill || '').replace(/^.*:/, ''); if (/^ctx-[a-z]+$/.test(n)) skills.push(n); }
      const p = String(c.input?.file_path || c.input?.command || '').replaceAll('\\', '/'); for (const m of p.matchAll(/([\w./-]+\.md)\b/g)) { const i = m[1].indexOf(folder); if (i >= 0 && (c.name === 'Read' || c.name === 'Bash') && !/ctx\.mjs/.test(p)) pages.push(m[1].slice(i + folder.length).replace(/^data\/.*/, 'data/<table>.md')); }
    }
  }
  return { seen: seen + Buffer.byteLength(s.slice(0, end)), skills, pages: [...new Set(pages)] };
}

const facts = (l) => {
  const of = (c) => l.filter((x) => x.cmd === c), start = of('start'), done = of('done'), hook = of('hook');
  return { start: start.length, weak: start.filter((x) => x.weak).length, missing: start.filter((x) => x.missing).length, find: of('find').length + of('impact').length, check: of('check').length, checkFailed: of('check').filter((x) => !x.ok).length, done: done.filter((x) => x.ready).length, refused: done.filter((x) => !x.ready).length, ms: median(start.map((x) => x.ms || 0)), tokens: median(start.map((x) => x.tokens || 0)), skills: count(of('chat').flatMap((x) => x.skills || [])), pages: count(of('chat').flatMap((x) => x.pages || [])), hooks: count(hook.map((x) => (x.error ? 'failed' : x.spoke ? `${x.what}, spoke` : x.what))), errors: l.filter((x) => x.error).length, days: new Set(l.map((x) => x.at.slice(0, 10))).size };
};
const line = (n) => top(n).map(([k, v]) => `${k} ${v}`).join(', ') || 'none seen';

export function report(root, days) {
  const l = readLog(root, days), f = facts(l); if (!l.length) return ['Nothing was used on this computer yet.'];
  return [`${days ? `Last ${days} days` : 'Since the kit is here'}, on this computer, on ${f.days} days:`, '',
    `Work started     ${f.start} lookups. ${f.weak} of them WEAK MATCH, ${f.missing} with a missing application. Usually ${(f.ms / 1000).toFixed(1)} s and ${f.tokens} tokens`,
    `More lookups     ${f.find}`, `Checks           ${f.check}, ${f.checkFailed} failed`, `Finished         ${f.done} with proof. ${f.refused} times refused first`,
    `Skills           ${line(f.skills)}`, `Pages opened     ${line(f.pages)}`, `Hooks            ${line(f.hooks)}`, `Errors           ${f.errors}${f.errors ? `, the last one: ${l.filter((x) => x.error).at(-1).error}` : ''}`, '', 'Last 15:',
    ...l.filter((x) => !['hook', 'chat'].includes(x.cmd)).slice(-15).map((x) => `${x.at.slice(0, 16).replace('T', ' ')}  ${x.cmd.padEnd(7)} ${x.title || x.q || (x.files ? `${x.files} files` : '')}${x.weak ? ' WEAK MATCH' : ''}${x.error ? ` ERROR ${x.error}` : ''}`),
    '', 'Skills and pages are seen in Claude Code only, at the end of an answer. This stays on your computer. To send counts: node .ctx/ctx.mjs doctor --share'];
}

// Counts only: no code, no names of people or files, no text of a request.
export function share(root, cfg, doctorLines, version) {
  const l = readLog(root), weeks = {}, monday = (t) => { const d = new Date(t); d.setUTCDate(d.getUTCDate() - ((d.getUTCDay() + 6) % 7)); return d.toISOString().slice(0, 10); };
  for (const x of l) (weeks[monday(x.at)] ||= []).push(x);
  const o = { kit: version, application: cfg.application.name, who: crypto.randomBytes(3).toString('hex'), node: process.versions.node, system: os.platform(), doctor: { fix: doctorLines.filter((x) => x[0] === 'fix').length, look: doctorLines.filter((x) => x[0] === 'look').length }, weeks: Object.fromEntries(Object.entries(weeks).sort().map(([w, x]) => [w, facts(x)])) };
  const id = path.join(stateDir(root), 'share-id'); try { o.who = fs.readFileSync(id, 'utf8'); } catch { fs.writeFileSync(id, o.who); } // the same name for this computer each time, and no person in it
  const f = path.join(process.cwd(), `ctx-share-${o.application.replace(/\W+/g, '-')}-${o.who}.json`); fs.writeFileSync(f, `${JSON.stringify(o, null, 1)}\n`); return { file: f, o };
}
export function join(dirOrFiles) {
  const files = dirOrFiles.flatMap((d) => (fs.statSync(d).isDirectory() ? fs.readdirSync(d).filter((x) => /^ctx-share-.*\.json$/.test(x)).map((x) => path.join(d, x)) : [d])), all = files.map((f) => JSON.parse(fs.readFileSync(f, 'utf8'))); if (!all.length) throw new Error('No ctx-share-*.json there.');
  const latest = [...new Map(all.map((o) => [`${o.application} ${o.who}`, o])).values()], weeks = [...new Set(latest.flatMap((o) => Object.keys(o.weeks)))].sort(), sum = (l, k) => l.reduce((a, x) => a + (x[k] || 0), 0), add = (l, k) => { const n = {}; for (const x of l) for (const [a, b] of Object.entries(x[k] || {})) n[a] = (n[a] || 0) + b; return n; };
  const every = latest.flatMap((o) => Object.values(o.weeks)), used = add(every, 'skills'), pages = add(every, 'pages'), kinds = new Set(latest.map((o) => o.kit));
  const out = [`# Use of the kit: ${new Set(latest.map((o) => o.application)).size} applications, ${latest.length} computers`, '', '| Week from | Computers in use | Lookups | Weak match | Finished with proof | Refused first | Checks failed |', '|---|---|---|---|---|---|---|'];
  for (const w of weeks) { const x = latest.filter((o) => o.weeks[w]).map((o) => o.weeks[w]), s = sum(x, 'start'); out.push(`| ${w} | ${x.filter((y) => y.start || y.find).length} | ${s} | ${pct(sum(x, 'weak'), s)} | ${sum(x, 'done')} | ${sum(x, 'refused')} | ${sum(x, 'checkFailed')} of ${sum(x, 'check')} |`); }
  const fin = sum(every, 'done'), st = sum(every, 'start');
  out.push('', '| Application | Computers | Lookups | Finished with proof | To fix (doctor) | Errors |', '|---|---|---|---|---|---|', ...[...new Set(latest.map((o) => o.application))].sort().map((a) => { const o = latest.filter((x) => x.application === a), w = o.flatMap((x) => Object.values(x.weeks)); return `| ${a} | ${o.length} | ${sum(w, 'start')} | ${sum(w, 'done')} | ${o.reduce((n, x) => n + x.doctor.fix, 0)} | ${sum(w, 'errors')} |`; }));
  out.push('', `Skills: ${line(used)}.`, `Pages opened: ${line(pages)}.`, `Hooks: ${line(add(every, 'hooks'))}.`, '', '**Look at this:**');
  const look = []; if (st && sum(every, 'weak') / st > 0.2) look.push('More than one lookup in five was a weak match. Add the words of the tickets to the glossary, and make shorter requests more exact.'); if (st > 5 && fin / st < 0.3) look.push(`Only ${fin} of ${st} lookups ended with a finished change. Some are questions. Ask the team where they stop.`); if (kinds.size > 1) look.push(`Different versions of the kit are in use: ${[...kinds].join(', ')}.`); if (latest.some((o) => o.doctor.fix)) look.push('At least one computer has something to fix: run doctor there.'); const quiet = weeks.length > 1 ? latest.filter((o) => !o.weeks[weeks.at(-1)]).length : 0; if (quiet) look.push(`${quiet} computers did not use the kit in the last week.`); if (sum(every, 'errors')) look.push('There were errors: "report" on that computer shows the last one.');
  return [...out, ...(look.length ? look : ['Nothing stands out.']).map((x) => `- ${x}`), '', 'Counts show use, not benefit. Compare the team with itself: days to the merge, rounds of review and bugs, four weeks before and after.'];
}

// Finished changes again: does the lookup name the files that were really changed? The history after a change is hidden, but the code is the code of today.
export function replay(root, cfg, ix, cat, max = 40) {
  const log = git(root, ['log', '-n', '3000', '--no-merges', '--name-only', '--format=%x01%H %s']).split('\x01').slice(1).map((b) => { const l = b.split('\n').filter(Boolean); return { h: l[0].slice(0, 40), s: l[0].slice(41), f: l.slice(1).filter((f) => ix.files[f] && isCode(f) && !isTest(f)) }; })
    .filter((c) => c.f.length && c.f.length <= 8 && c.s.split(' ').length > 4 && !/^(bump|revert|merge|update dependenc|format|lint|chore|release)/i.test(c.s)).slice(0, max);
  const offered = new Map(), missed = []; let hit = 0, first = 0, share_ = 0;
  for (const c of log) {
    const out = L.start(root, cfg, ix, cat, [], () => false, c.s.replace(/^[A-Z]+-\d+:?\s*|^\w+(\([^)]*\))?!?:\s*/, '').replace(/\(#\d+\)/, ''), { before: `${c.h}~1` });
    const got = out.shown, found = c.f.filter((f) => got.includes(f)); share_ += found.length / c.f.length; if (found.length) hit++; else missed.push(c); if (c.f.includes(got[0])) first++; for (const p of new Set(out.pages)) offered.set(p, (offered.get(p) || 0) + 1);
  }
  return { n: log.length, hit, first, share: log.length ? share_ / log.length : 0, missed, offered };
}
export function replayText(r, made) {
  if (r.n < 10) return [`Only ${r.n} finished changes can be used: they need a message of five words or more and at most eight files of code. That is too few for a number. Use the ten questions.`];
  const never = made.filter((p) => !r.offered.has(p));
  return [`The last ${r.n} finished changes, looked up again by their commit message:`, '', `At least one right file named   ${r.hit} of ${r.n}`, `The first file was right        ${r.first} of ${r.n}`, `Files found of all changed      ${Math.round(r.share * 100)}%`, '',
    `Pages that gave a line: ${top(Object.fromEntries(r.offered)).map(([k, v]) => `${k} ${v}`).join(', ') || 'none'}`, ...(never.length ? [`Never: ${never.join(', ')}. They may still be right for questions.`] : []),
    ...(r.missed.length ? ['', 'Not found, for example:', ...new Set(r.missed.slice(0, 8).map((c) => `- "${c.s.slice(0, 100)}" changed ${c.f.slice(0, 3).join(', ')}`)), '', 'Do your people use other words than the code? Then those words belong into glossary.md.'] : []),
    '', 'This counts files, not good answers. The code is as it is today, only the history after each change is hidden. Compare the number with the same repository later, not with another one.'];
}

// Questions with agreed answers, in .ctx/questions.md: | Id | Question | Must be in the answer | Status |. Points are separated by ";", other words for the same point by " or ".
export const QUESTIONS = '.ctx/questions.md';
export const questions = (root) => rows('', 'questions.md', read(root, QUESTIONS)).filter((r) => r.cells.Question).map((r) => ({ id: r.cells.Id, q: r.cells.Question, points: (r.cells['Must be in the answer'] || '').split(';').map((p) => p.trim()).filter(Boolean), status: r.cells.Status || '' }));
export const score = (answer, points) => { const a = answer.toLowerCase().replaceAll('`', ''); return points.map((p) => p.toLowerCase().replaceAll('`', '').split(/ or /).some((w) => a.includes(w.trim()))); };

const strip = (d) => { const c = loadConfig(d); for (const f of ['.ctx', c.catalog.folder, '.ctx-workspace.json']) fs.rmSync(path.join(d, f), { recursive: true, force: true }); for (const t of ['.claude', '.github', '.agents']) for (const k of ['skills', 'agents']) { const p = path.join(d, t, k); if (fs.existsSync(p)) for (const x of fs.readdirSync(p)) if (x.startsWith('ctx-')) fs.rmSync(path.join(p, x), { recursive: true, force: true }); } for (const f of ['AGENTS.md', 'CLAUDE.md']) { const p = path.join(d, f); if (fs.existsSync(p)) fs.writeFileSync(p, fs.readFileSync(p, 'utf8').replace(/<!-- ctx:start -->[\s\S]*?<!-- ctx:end -->\n?/, '').split('\n').filter((l) => !/\.ctx\b|\bctx-[a-z]+|docs\/catalog/.test(l)).join('\n')); } for (const f of ['.claude/settings.json', '.github/copilot/settings.json']) { const p = path.join(d, f); try { const j = JSON.parse(fs.readFileSync(p, 'utf8')); delete j.enabledPlugins; delete j.extraKnownMarketplaces; delete j.hooks; fs.writeFileSync(p, JSON.stringify(j)); } catch { /* not there */ } }
  // Without the history, because the pages of the kit are in it.
  fs.rmSync(path.join(d, '.git'), { recursive: true, force: true }); for (const a of [['init', '-q'], ['add', '-A'], ['-c', 'user.name=copy', '-c', 'user.email=copy@localhost', '-c', 'commit.gpgsign=false', 'commit', '-q', '--no-verify', '-m', 'Copy']]) git(d, a); };
// Asks each question twice in copies of the repositories: once as they are, once without the kit. The questions file is in neither, so that nobody can read the answers there.
export function ask(root, command, { near = [], log = () => {}, only = [] } = {}) {
  const qs = questions(root).filter((q) => !only.length || only.includes(q.id)); if (!qs.length) throw new Error(`No questions in ${QUESTIONS}.`); const base = fs.mkdtempSync(path.join(os.tmpdir(), 'ctx-questions-')), out = path.join(stateDir(root), 'answers'), res = []; fs.rmSync(out, { recursive: true, force: true }); fs.mkdirSync(out, { recursive: true });
  try {
    for (const kind of ['with', 'without']) for (const d of [root, ...near]) { const to = path.join(base, kind, path.basename(d)); fs.mkdirSync(path.dirname(to), { recursive: true }); git(root, ['clone', '-q', '--shared', d, to]); if (!fs.existsSync(to)) throw new Error(`Could not copy ${d}.`); if (kind === 'without') strip(to); fs.rmSync(path.join(to, QUESTIONS), { force: true }); }
    const win = process.platform === 'win32', parts = command.match(/"[^"]*"|\S+/g).map((x) => x.replace(/^"|"$/g, '')), holds = parts.some((x) => x.includes('{question}')) && !win;
    for (const q of qs) for (const kind of ['with', 'without']) {
      const t = Date.now(), text = `${q.q}\nAnswer with file names, in at most 250 words. Change nothing.`, a = parts.map((x) => x.replace('{question}', holds ? text : '')), r = spawnSync(a[0], a.slice(1), { cwd: path.join(base, kind, path.basename(root)), input: holds ? '' : text, encoding: 'utf8', timeout: 10 * 60000, maxBuffer: 5e7, shell: win });
      if (r.error || (r.status && !r.stdout)) throw new Error(`"${command}" did not work: ${r.error?.message || r.stderr.slice(0, 300)}`);
      fs.writeFileSync(path.join(out, `${q.id}-${kind}.txt`), r.stdout); const s = score(r.stdout, q.points); res.push({ id: q.id, kind, right: s.filter(Boolean).length, of: s.length, miss: q.points.filter((_, i) => !s[i]), sec: Math.round((Date.now() - t) / 1000) }); log(res.at(-1));
    }
  } finally { fs.rmSync(base, { recursive: true, force: true }); }
  const sum = (k, f) => res.filter((r) => r.kind === k).reduce((n, r) => n + r[f], 0);
  return ['', '| Question | With the kit | Without | Missing with the kit |', '|---|---|---|---|', ...qs.map((q) => { const a = res.find((r) => r.id === q.id && r.kind === 'with'), b = res.find((r) => r.id === q.id && r.kind === 'without'); return `| ${q.id} | ${a.right} of ${a.of} | ${b.right} of ${b.of} | ${a.miss.join('; ') || '-'} |`; }), `| **All** | **${sum('with', 'right')} of ${sum('with', 'of')}**, ${sum('with', 'sec')} s | **${sum('without', 'right')} of ${sum('without', 'of')}**, ${sum('without', 'sec')} s | |`, '', `The answers are in ${path.relative(root, out)}. Read them: this only looks for the agreed words, and does not see a wrong sentence next to a right word. The copy without the kit has no Git history, because the pages of the kit are in it. One run says little. A difference counts when it comes back in a second run.`];
}
