// Is the kit set up correctly here? Every line says what was checked, and what to do when it is not right. It changes nothing.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import crypto from 'node:crypto';
import { spawnSync } from 'node:child_process';
import { git, readJson, stateDir, listFiles } from './repo.mjs';
import { LIMIT } from './parts.mjs';
import { kitRepos, hasNote } from './workspace.mjs';

const sha = (s) => crypto.createHash('sha256').update(s.replace(/\r\n/g, '\n')).digest('hex').slice(0, 16), json = (f) => { try { return JSON.parse(fs.readFileSync(f, 'utf8').replace(/^\s*\/\/.*$/gm, '').replace(/,(\s*[}\]])/g, '$1')); } catch { return null; } };
// The tool that starts the tests of an Angular application is named in angular.json. A command for another tool finds no set-up and fails.
export const NG_TEST = /"(?:@angular\/build:unit-test|@angular(?:-devkit)?\/build(?:-angular)?:karma)"/;
export function wrongTests(angular, tests) { const t = NG_TEST.test(angular || '') && (tests || []).find((x) => /\b(vitest|jest)\b/.test(x.run)); return t ? `the test command "${t.run}" does not fit: angular.json runs the tests with "ng test"` : ''; }
export const NG_RUN = 'npx ng test --watch=false --include {files:each}';
export function doctor(root, cfg, { behind, written, scope, note, unread }) {
  const out = [], ok = (t) => out.push(['ok', t]), warn = (t, how) => out.push(['look', t, how]), fix = (t, how) => out.push(['fix', t, how]), R = (f) => path.join(root, f), man = readJson(R('.ctx/manifest.json')), up = path.dirname(root), home = os.homedir();
  // The computer
  if (Number(process.versions.node.split('.')[0]) >= 20) ok(`Node ${process.versions.node}`); else fix(`Node ${process.versions.node} is too old`, 'install Node 20 or later');
  const v = git(root, ['--version']).trim(); if (v) ok(v); if (git(root, ['rev-parse', '--is-shallow-repository']).trim() === 'true') warn('this clone has only part of the history, so earlier changes help less in a lookup', 'git fetch --unshallow');
  // The kit
  if (!man) fix('there is no .ctx/manifest.json, so the kit was not installed with its installer', 'node <kit>/install.mjs .'); else {
    const miss = [], edit = []; for (const [f, h] of Object.entries(man.files)) { if (!fs.existsSync(R(f))) miss.push(f); else if (h && !f.startsWith('.ctx/pages/') && sha(fs.readFileSync(R(f), 'utf8')) !== h) edit.push(f); }
    if (miss.length) fix(`${miss.length} files of the kit are missing, for example ${miss[0]}`, 'run the installer again'); if (edit.length) warn(`${edit.length} files of the kit were changed here, for example ${edit[0]}. An update keeps them as they are`, 'move the change into a file of your own, then run the installer with --force'); if (!miss.length && !edit.length) ok(`kit ${man.version}, all ${Object.keys(man.files).length} files in place`);
    const other = kitRepos(up).filter((d) => d !== root).map((d) => [path.basename(d), readJson(path.join(d, '.ctx/manifest.json'))?.version]).filter(([, x]) => x && x !== man.version); if (other.length) warn(`other versions of the kit next to this one: ${other.map((x) => x.join(' ')).join(', ')}`, 'run the installer on all repositories together');
    // The AI tools
    for (const t of man.tools || []) {
      if (man.plugin && t !== 'codex') {
        if (t === 'claude') { const l = readJson(path.join(process.env.CLAUDE_CONFIG_DIR || path.join(home, '.claude'), 'plugins/installed_plugins.json')); if (l && JSON.stringify(l).includes('ctx@ctx-kit')) ok('Claude Code: the plugin is installed for you'); else warn('Claude Code: the plugin is not installed for you', `claude plugin install ctx --marketplace ${man.plugin}`); }
        else warn('Copilot: this program cannot see whether the plugin is installed', `ask Copilot "which ctx skills do you have?". If none: "Chat: Install Plugin from Source" with ${man.plugin}`);
      } else { const d = { claude: '.claude/skills', copilot: '.github/skills', codex: '.agents/skills' }[t]; if (fs.existsSync(R(`${d}/ctx-story/SKILL.md`))) ok(`${t}: skills in ${d}`); else fix(`${t}: no skills in ${d}`, 'run the installer again with --files'); }
    }
    if (man.plugin && man.tools?.includes('copilot')) { const f = [path.join(home, 'Library/Application Support/Code/User/settings.json'), path.join(home, '.config/Code/User/settings.json'), path.join(process.env.APPDATA || home, 'Code/User/settings.json')].find((x) => fs.existsSync(x)), s = f && json(f); if (f && !(s && s['chat.plugins.enabled'])) warn('VS Code: plugins are not switched on in your settings', 'set "chat.plugins.enabled" to true, or install the kit with --files'); }
    const hooks = JSON.stringify(json(R('.claude/settings.json'))?.hooks || json(R('.github/copilot/settings.json'))?.hooks || {}).includes('.ctx/ctx.mjs'); if (!man.plugin && man.tools?.some((t) => t !== 'codex')) { if (hooks) ok('hooks are in the settings'); else warn('the two reminders (hooks) are not in .claude/settings.json', 'run the installer again. Without them everything works, but nobody is reminded'); }
  }
  const h = spawnSync(process.execPath, [R('.ctx/ctx.mjs'), 'hook', 'edit'], { cwd: root, input: '{"tool_name":"none"}', encoding: 'utf8', timeout: 20_000 }); if (h.status === 0) ok('the hook runs and does not block'); else fix('the hook ends with an error', `node .ctx/ctx.mjs hook edit says: ${(h.stderr || '').trim().split('\n')[0]}`);
  const ag = fs.existsSync(R('AGENTS.md')) ? fs.readFileSync(R('AGENTS.md'), 'utf8') : ''; if (/<!-- ctx:start -->/.test(ag)) { ok('AGENTS.md names the kit'); if (/^# About this repository\n+<!-- How to fill/m.test(ag)) warn('AGENTS.md is still the empty form', 'tell your AI tool: create the context'); } else fix('AGENTS.md does not name the kit, so an AI tool does not know about it', 'run the installer again');
  if (fs.existsSync(R('CLAUDE.md')) && !/AGENTS\.md/.test(fs.readFileSync(R('CLAUDE.md'), 'utf8'))) warn('CLAUDE.md does not load AGENTS.md', 'write @AGENTS.md in its first line');
  // The context
  const c = R(cfg.catalog.folder); if (!fs.existsSync(path.join(c, 'application.md'))) fix('there are no pages yet', 'node .ctx/ctx.mjs catalog'); else {
    if (behind.length) warn(`these pages are behind the code: ${behind.join(', ')}`, 'node .ctx/ctx.mjs catalog, then commit'); else ok('the pages fit the code');
    if (git(root, ['status', '--porcelain', '--', cfg.catalog.folder, '.ctx']).trim()) warn('pages or settings of the kit are not committed, so nobody else has them', `git add ${cfg.catalog.folder} .ctx, and commit`);
    const big = listFiles(root, { ignore: [] }).filter((f) => f.startsWith(`${cfg.catalog.folder}/`) && f.endsWith('.md') && fs.existsSync(R(f)) && fs.statSync(R(f)).size > LIMIT * 1.25); if (big.length) warn(`long for one reading: ${big.join(', ')}`, 'split what people wrote there by subject');
    if (unread.length) warn(`${unread.length} kinds of files are on no page. The most important: ${unread.slice(0, 3).map(([a, b]) => `${a.replace(/: not read$/, '')} (${b.split(':')[0]})`).join('; ')}`, 'see "What the scripts could not read" in application.md');
  }
  if (written.bad.length) fix(`${written.bad.length} rows that people wrote are not right, for example ${written.bad[0].page}: ${written.bad[0].msg}`, 'node .ctx/ctx.mjs save'); if (fs.existsSync(path.join(c, 'architecture.md')) && !written.entries.some((e) => e.page === 'architecture.md')) warn('the architecture page has only lists, and nobody has explained yet what each block is for', 'tell your AI tool: create the context');
  if (!written.entries.some((e) => !e.part) && !fs.existsSync(path.join(c, 'rules.md'))) warn('nothing written by people yet: no rules, traps, words or decisions', 'tell your AI tool: extract the business rules');
  if (!cfg.checks.length && !cfg.tests.length) warn('no checks and no tests are set up, so "check" cannot prove a change', 'fill in checks and tests in .ctx/config.json'); else if (!cfg.tests.length) warn(`${cfg.checks.length} checks are set up, but no test command, so "check" cannot run the tests that belong to a change`, 'fill in tests in .ctx/config.json, or tell your AI tool: set up the tests of the kit'); else ok(`${cfg.checks.length} checks and ${cfg.tests.length} kinds of tests are set up`);
  const wrong = wrongTests(fs.existsSync(R('angular.json')) && fs.readFileSync(R('angular.json'), 'utf8'), cfg.tests); if (wrong) warn(wrong, `write "run": "${NG_RUN}" in .ctx/config.json`);
  // The other applications
  if (cfg.product.folder && !fs.existsSync(path.resolve(root, cfg.product.folder, 'product.md'))) fix(`the product context folder ${cfg.product.folder} is not there or empty`, `node .ctx/ctx.mjs refresh --new ${cfg.product.folder}, or take it out of .ctx/config.json`); if (note) warn(note, 'check the address in product.repo');
  for (const l of scope) (/^(No other|MISSING)/.test(l) ? warn : ok)(l.replace(/^(Open|Known)/, (x) => `other applications: ${x.toLowerCase()}`), 'open the other repositories next to this one, or name them in product.applications of .ctx/config.json');
  if (kitRepos(up).length > 1 && !hasNote(up)) warn(`${up} holds several repositories with the kit, but has no note for AI tools that open this folder`, 'node .ctx/ctx.mjs workspace');
  // Use
  let log = []; try { log = fs.readFileSync(path.join(stateDir(root), 'log.jsonl'), 'utf8').split('\n').filter(Boolean).map((x) => JSON.parse(x)); } catch { /* not used yet */ } const s = log.filter((x) => x.cmd === 'start').slice(-5);
  if (!s.length) warn('no lookup was made on this computer yet', 'ask your AI tool for a small change and see whether it runs "start"'); else { const ms = s.map((x) => x.ms).sort((a, b) => a - b)[Math.floor(s.length / 2)]; ok(`last lookup ${s.at(-1).at.slice(0, 10)}, usually ${(ms / 1000).toFixed(1)} s and ${Math.round(s.reduce((a, x) => a + (x.tokens || 0), 0) / s.length)} tokens`); }
  return out;
}
export const report = (l) => { const n = (k) => l.filter((x) => x[0] === k).length, T = { ok: 'OK  ', look: 'LOOK', fix: 'FIX ' }; return [...l.map(([k, t, how]) => `${T[k]}  ${t}${k !== 'ok' && how ? `\n      -> ${how}` : ''}`), '', n('fix') ? `${n('fix')} to fix, ${n('look')} to look at.` : n('look') ? `The kit works here. ${n('look')} to look at.` : 'The kit works here.'].join('\n'); };
