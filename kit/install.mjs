#!/usr/bin/env node
// Puts the kit into a repo, or updates it. Your own files are never replaced.
//   node install.mjs <repo> [<repo> ...] [--files] [--product <address>] [--tools claude,copilot,codex] [--plugin <address of the kit repository>]
//                           [--ci github|azure] [--no-catalog] [--force] [--dry-run] [--remove]
// What is not given is found out: the kit's own address, and the product context from the repos next to it. A pipeline file is added only when you ask for it.
// --workspace, with several repositories in one folder: also write AGENTS.md in that folder, for people who open it as one workspace.
// With a plugin, each person installs the commands once. With --files, the skills, the agents and the hooks are copied into the repo.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import os from 'node:os';
import { execFileSync, spawnSync } from 'node:child_process';
import { NG_TEST, NG_RUN, wrongTests } from './.ctx/lib/doctor.mjs';

const here = path.dirname(fileURLToPath(import.meta.url)), kit = here, argv = process.argv.slice(2);
const opt = (n) => { const i = argv.indexOf(`--${n}`); return i < 0 ? null : argv[i + 1]; }, has = (n) => argv.includes(`--${n}`);
const vals = new Set(['tools', 'ci', 'plugin', 'product'].map(opt).filter(Boolean)), targets = argv.filter((a) => !a.startsWith('--') && !vals.has(a)), target = targets[0];
if (!target || has('help')) { console.log('node install.mjs <repo> [<repo> ...] [--files] [--product <product context address>] [--tools claude,copilot,codex] [--plugin <kit address>] [--workspace] [--ci github|azure] [--no-catalog] [--force] [--dry-run] [--remove]'); process.exit(target ? 0 : 1); }
if (targets.length > 1) { // several repos: one after the other, so that the next one finds the product address of the one before
  let bad = 0; for (const d of targets) { console.log(`\n== ${d}`); if (spawnSync(process.execPath, [fileURLToPath(import.meta.url), d, ...argv.filter((a) => !targets.includes(a) && a !== '--workspace')], { stdio: 'inherit' }).status) bad = 1; }
  const up = path.dirname(path.resolve(targets[0])), one = path.join(path.resolve(targets[0]), '.ctx/ctx.mjs');
  if (!has('dry-run') && !has('remove') && targets.every((d) => path.dirname(path.resolve(d)) === up)) { if (has('workspace')) spawnSync(process.execPath, [one, 'workspace', up], { stdio: 'inherit' }); else console.log(`\nDo you open ${up} as one workspace in your AI tool? Then run once: node ${path.relative(process.cwd(), one)} workspace`); }
  process.exit(bad);
}
let root; try { root = execFileSync('git', ['rev-parse', '--show-toplevel'], { cwd: target, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim(); } catch {
  let l = []; try { l = fs.readdirSync(target).filter((d) => fs.existsSync(path.join(target, d, '.git')) && path.resolve(target, d) !== path.dirname(kit)); } catch { /* no such folder */ }
  console.error(`${target} is not a Git repository.${l.length ? `\nRepositories in it: ${l.join(', ')}\nName the ones you want, for example: node ${path.relative(process.cwd(), fileURLToPath(import.meta.url))} ${l.slice(0, 2).map((d) => path.join(target, d)).join(' ')}` : fs.existsSync(target) ? ' New code? Run "git init" there first.' : ''}`); process.exit(1);
}
// Unpacked inside the repository, the kit would be read as if it were the application.
if (!has('remove') && real(kit).startsWith(real(root) + path.sep)) { console.error(`The kit lies inside this repository (${path.relative(real(root), real(kit))}). Move its folder out, next to the repository, and run the installer from there.`); process.exit(1); }
const version = JSON.parse(fs.readFileSync(path.join(kit, '.claude-plugin/plugin.json'), 'utf8')).version, dry = has('dry-run');
const man = JSON.parse(fs.existsSync(path.join(root, '.ctx/manifest.json')) ? fs.readFileSync(path.join(root, '.ctx/manifest.json'), 'utf8') : '{"files":{}}');
const tools = (opt('tools') || man.tools?.join() || 'claude,copilot').split(',').map((x) => x.trim()), asked = has('files') ? '' : opt('plugin') ?? man.plugin ?? kitAddress(), folderOnly = /^(\/|\.\.?\/|~|[A-Za-z]:[\\/])/.test(asked) && !/\.git$/.test(asked), plugin = folderOnly ? '' : asked;
const bad = tools.filter((t) => !['claude', 'copilot', 'codex'].includes(t)); if (bad.length) { console.error(`Unknown tool: ${bad.join(', ')}`); process.exit(1); }
// The kit's own files, counted by folder. What was kept or changed in a file of the team is always named.
function short(l) {
  const n = new Map(), key = (x) => (x.match(/^(added  |updated|removed) ((?:\.ctx|\.claude|\.github|\.agents)\/[\w.-]+)\/\S+$/) || []).slice(1).join(' '), out = []; for (const x of l) if (key(x)) n.set(key(x), (n.get(key(x)) || 0) + 1);
  for (const x of l) { const k = key(x), c = n.get(k); if (!k || c < 4) out.push(x); else if (c) { out.push(`${k}/ (${c} files)`); n.set(k, NaN); } } return out;
}
function real(p) { return fs.realpathSync.native(p); }
const R = (f) => path.join(root, f), readR = (f) => (fs.existsSync(R(f)) ? fs.readFileSync(R(f), 'utf8') : null), sha = (s) => crypto.createHash('sha256').update(s.replace(/\r\n/g, '\n')).digest('hex').slice(0, 16);
// The hook command finds the repository from the changed file, because an AI tool can start it in any folder. It never ends with an error:
// some tools refuse the edit when a hook fails. No characters that a shell or PowerShell reads differently: no $, no backtick, no inner double quote.
const HOOK = (what) => `node -e "try{const f=require('fs'),p=require('path'),s=f.readFileSync(0,'utf8'),i=JSON.parse(s);let a=i.tool_input||i.toolArgs||{};if(typeof a=='string')a=JSON.parse(a);let d=p.resolve(i.cwd||'.',a.file_path||a.filePath||a.path||'.');while(f.existsSync(p.join(d,'.ctx/ctx.mjs'))==false){const u=p.dirname(d);if(u==d)process.exit(0);d=u}const r=require('child_process').spawnSync(process.execPath,['.ctx/ctx.mjs','hook','${what}'],{cwd:d,input:s,encoding:'utf8'});process.stdout.write(r.stdout||'')}catch(e){}"`;
const walk = (d) => fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(path.join(d, e.name)) : [path.join(d, e.name)]));
const next = {}, log = [];
const write = (f, s) => { if (dry) return; fs.mkdirSync(path.dirname(R(f)), { recursive: true }); fs.writeFileSync(R(f), s); };

if (has('remove')) { remove(); process.exit(0); }

// Files the kit owns: replaced on update, unless someone edited them.
const own = [];
if (folderOnly) log.push(`note    ${asked} is a folder on this computer, so others could not install the plugin from it. The skills are copied into the repository instead`);
for (const f of walk(path.join(kit, '.ctx'))) own.push([path.posix.join('.ctx', path.relative(path.join(kit, '.ctx'), f).split(path.sep).join('/')), f]);
const skillDirs = { claude: '.claude/skills', copilot: '.github/skills', codex: '.agents/skills' };
const files = (t) => tools.includes(t) && (!plugin || t === 'codex'); // Codex has no plugin in this form, so it always gets files
// ctx-setup needs this installer, so it stays in the kit's folder and in the plugin.
for (const t of Object.keys(skillDirs)) if (files(t)) for (const f of walk(path.join(kit, 'skills')).filter((x) => !path.relative(path.join(kit, 'skills'), x).startsWith('ctx-setup'))) own.push([`${skillDirs[t]}/${path.relative(path.join(kit, 'skills'), f).split(path.sep).join('/')}`, f]);
for (const a of fs.readdirSync(path.join(kit, 'agents'))) { if (files('claude')) own.push([`.claude/agents/${a}`, path.join(kit, 'agents', a)]); if (files('copilot')) own.push([`.github/agents/${a.replace(/\.md$/, '.agent.md')}`, path.join(kit, 'agents', a)]); }
let kept = 0;
// A skill or agent of the team that has the name of one of ours is theirs. It is never replaced, also not with --force, and our other files are not put beside it.
const theirs = new Map(); for (const [f, src] of own) if (/^\.(claude|github|agents)\//.test(f) && !man.files[f] && readR(f) !== null && sha(readR(f)) !== sha(fs.readFileSync(src, 'utf8'))) theirs.set((f.match(/^\.\w+\/skills\/[^/]+\//) || [f])[0], f);
for (const f of theirs.values()) { log.push(`kept    ${f} (your own file with the name of one of the kit. The kit's is NOT installed. Rename yours and run this again to have both)`); kept++; }
for (const [f, src] of own) {
  if ([...theirs.keys()].some((d) => f.startsWith(d))) continue;
  const s = fs.readFileSync(src, 'utf8'), cur = readR(f), h = sha(s);
  if (cur !== null && sha(cur) !== h && man.files[f] !== sha(cur) && (!has('force') || f.startsWith('.ctx/pages/'))) { log.push(`kept    ${f} (${f.startsWith('.ctx/pages/') ? 'your team changed how this page is built' : 'edited here; --force replaces it'})`); kept++; next[f] = man.files[f] || ''; continue; }
  next[f] = h; if (cur !== null && sha(cur) === h) continue;
  log.push(`${cur === null ? 'added  ' : 'updated'} ${f}`); write(f, s);
}
for (const f of Object.keys(man.files)) if (!next[f] && !(f in next) && readR(f) !== null) { if (sha(readR(f)) === man.files[f]) { log.push(`removed ${f}`); if (!dry) { fs.rmSync(R(f)); for (let d = path.dirname(R(f)); d !== root && /skills|agents|lib|pages/.test(d) && !fs.readdirSync(d).length; d = path.dirname(d)) fs.rmdirSync(d); } } else log.push(`kept    ${f} (no longer part of the kit, but edited here)`); }

// Files the team owns: created once.
const once = (f, s) => { if (readR(f) !== null) return false; log.push(`added   ${f} (yours to edit)`); write(f, s); return true; };
function T(f) { return fs.readFileSync(path.join(kit, 'templates', f), 'utf8'); }
once('.ctx/facts/_example.md', T('fact.md')); 
const product = opt('product') || (readR('.ctx/config.json') === null ? neighbour() : ''); once('.ctx/config.json', `${JSON.stringify(detect(), null, 2)}\n`);
{ let c = null; try { c = JSON.parse(readR('.ctx/config.json')); } catch { /* doctor says so */ } const w = wrongTests(readR('angular.json'), c?.tests); if (w) log.push(`note    .ctx/config.json: ${w}. Write "run": "${NG_RUN}"`); }
const block = T('AGENTS.block.md'), cur = readR('AGENTS.md'), re = /<!-- ctx:start -->[\s\S]*?<!-- ctx:end -->\n?/;
if (cur === null) once('AGENTS.md', T('AGENTS.new.md') + block);
else if (!re.test(cur)) { log.push('changed AGENTS.md (one block added at the end)'); write('AGENTS.md', `${cur.replace(/\n*$/, '\n\n')}${block}`); }
else if (cur.match(re)[0].trim() !== block.trim()) { log.push('changed AGENTS.md (the ctx block)'); write('AGENTS.md', cur.replace(re, block)); }
if (tools.includes('claude')) { // Claude Code reads AGENTS.md by itself, unless there is a CLAUDE.md
  const c = readR('CLAUDE.md'); if (c !== null && !/@(\.\/)?AGENTS\.md/.test(c) && !fs.lstatSync(R('CLAUDE.md')).isSymbolicLink()) { man.claude = true; log.push('changed CLAUDE.md (first line loads AGENTS.md)'); write('CLAUDE.md', `@AGENTS.md\n\n${c}`); }
}
const ci = opt('ci') || 'none'; if (ci === 'github') once('.github/workflows/context.yml', T('ci/github.yml')); if (ci === 'azure') once('azure-pipelines.context.yml', T('ci/azure.yml'));
// Hooks and plugin. Copilot reads .claude/settings.json too, so with both tools one file is enough and nothing runs twice.
const setFile = tools.includes('claude') ? '.claude/settings.json' : tools.includes('copilot') ? '.github/copilot/settings.json' : null;
if (setFile) settings(setFile, (j) => {
  dropOurs(j);
  if (plugin) { (j.extraKnownMarketplaces ||= {})['ctx-kit'] = { source: source(plugin) }; (j.enabledPlugins ||= {})['ctx@ctx-kit'] = true; return; }
  const h = (j.hooks ||= {}); (h.PreToolUse ||= []).push({ matcher: 'Edit|Write|MultiEdit|NotebookEdit', hooks: [{ type: 'command', command: HOOK('edit'), timeout: 20 }] }); (h.Stop ||= []).push({ hooks: [{ type: 'command', command: HOOK('finish'), timeout: 60 }] });
});
{
  const have = readR('.gitattributes') || '', want = attributes().filter((l) => !have.includes(l));
  if (want.length) { log.push('changed .gitattributes (pages made by the program are folded in reviews, pages with written text are not)'); write('.gitattributes', `${have.replace(/[^\n]$/, '$&\n')}${want.join('\n')}\n`); }
}
if (!dry) write('.ctx/manifest.json', `${JSON.stringify({ version, tools, plugin, ...(man.claude ? { claude: true } : {}), files: next }, null, 1)}\n`);
console.log(log.length ? short(log).join('\n') : 'Already up to date.');
if (!dry && !has('no-catalog')) { const c = spawnSync(process.execPath, ['.ctx/ctx.mjs', 'catalog'], { cwd: root, encoding: 'utf8' }), mixed = log.filter((x) => /^kept    \.ctx\/(lib\/|ctx\.mjs)/.test(x)).map((x) => x.split(' ').filter(Boolean)[1]); console.log(c.status ? `note    the catalogue could not be made: ${mixed.length ? `${mixed.join(', ')} was changed here and does not fit this version of the program. Keep a copy of your change, then run this again with --force` : (c.stderr || c.stdout).trim().split('\n').find((l) => /Error|^ctx:/.test(l)) || (c.stderr || c.stdout).trim().split('\n')[0]}` : 'made    docs/catalog (from the code)'); }
console.log(`\n${dry ? 'Nothing was written. ' : ''}Kit ${version}${man.version && man.version !== version ? ` (was ${man.version})` : ''}${kept ? `, ${kept} edited files kept` : ''}.\nNext: open the repository in your AI tool, in a new chat, and say "${fs.existsSync(R('docs/catalog/rules.md')) ? 'refresh the context' : 'create the context'}".${product || man.version ? '' : '\nNo product context: repositories that lie next to each other read each other directly. For people who open only one: node .ctx/ctx.mjs refresh --new ../product-context'}${plugin ? `\nEach person installs the plugin once:${tools.includes('claude') ? `\n  Claude Code: claude plugin install ctx --marketplace ${plugin}` : ''}${tools.includes('copilot') ? `\n  Copilot CLI: copilot plugin marketplace add ${plugin} && copilot plugin install ctx@ctx-kit\n  VS Code: command "Chat: Install Plugin from Source", then ${plugin}` : ''}` : ''}`);

// The address people install the plugin from: where this copy of the kit came from. Without one, the files are copied.
function kitAddress() {
  const clean = (u) => u.trim().replace(/^(https?:\/\/)[^/@]*@/, '$1'); // never a user name or token
  // Only when this folder is itself a clone of the kit. Unpacked inside another repository, the address would be that one's.
  const top = path.dirname(kit); if (fs.existsSync(path.join(top, '.claude-plugin/marketplace.json')) && fs.existsSync(path.join(top, '.git'))) { const u = remote(kit); if (u) return clean(u); }
  try { const s = JSON.parse(fs.readFileSync(path.join(process.env.CLAUDE_CONFIG_DIR || path.join(os.homedir(), '.claude'), 'plugins/known_marketplaces.json'), 'utf8'))['ctx-kit'].source; return clean(s.url || s.path || (s.repo ? `https://github.com/${s.repo}` : '')); } catch { return ''; }
}
function remote(d) { try { return execFileSync('git', ['remote', 'get-url', 'origin'], { cwd: d, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim(); } catch { return ''; } }
// The product context that a repo next to this one already uses. Two different ones: nobody guesses.
function neighbour() {
  const up = path.dirname(root), found = new Set();
  for (const e of fs.readdirSync(up, { withFileTypes: true })) if (e.isDirectory()) try { const a = JSON.parse(fs.readFileSync(path.join(up, e.name, '.ctx/config.json'), 'utf8')).product?.repo; if (a) found.add(a); } catch { /* not a repo with the kit */ }
  if (found.size !== 1) return ''; const [a] = found; log.push(`note    product context ${a} (used by a repo next to this one)`); return a;
}

function attributes() { return ['docs/catalog/** linguist-generated=true', ...['application', 'architecture', 'features/*', 'rules', 'traps', 'patterns', 'glossary', 'decisions', 'flows'].map((x) => `docs/catalog/${x}.md -linguist-generated`), '.ctx/rules.json linguist-generated=true']; }

// JSON settings that the team may have filled already: only our own entries are touched.
function settings(f, change) {
  let j; try { j = JSON.parse(readR(f) || '{}'); } catch { log.push(`note    ${f} is not valid JSON, so it was not changed`); return; }
  const before = JSON.stringify(j); change(j); if (JSON.stringify(j) === before) return; if (!Object.keys(j).length) { log.push(`removed ${f}`); if (!dry) fs.rmSync(R(f)); return; }
  log.push(`changed ${f} (${plugin ? 'names the plugin' : 'two hooks'})`); write(f, `${JSON.stringify(j, null, 2)}\n`);
}
function dropOurs(j) {
  for (const [e, l] of Object.entries(j.hooks || {})) { j.hooks[e] = l.filter((x) => !JSON.stringify(x).includes('.ctx/ctx.mjs')); if (!j.hooks[e].length) delete j.hooks[e]; }
  delete j.extraKnownMarketplaces?.['ctx-kit']; delete j.enabledPlugins?.['ctx@ctx-kit']; for (const k of ['hooks', 'extraKnownMarketplaces', 'enabledPlugins']) if (j[k] && !Object.keys(j[k]).length) delete j[k];
}
function source(a) { const gh = a.match(/^(?:https:\/\/github\.com\/)?([\w.-]+\/[\w.-]+?)(?:\.git)?$/); return gh ? { source: 'github', repo: gh[1] } : /^(\/|\.\.?\/|[A-Z]:)/.test(a) && !/\.git$/.test(a) ? { source: 'directory', path: a } : { source: 'git', url: a }; }
// Takes the kit out again. Rules, settings and your own text in AGENTS.md stay unless --force is given.
function remove() {
  for (const [f, h] of Object.entries(man.files)) if (h && readR(f) !== null) { if (sha(readR(f)) === h || has('force')) { log.push(`removed ${f}`); if (!dry) fs.rmSync(R(f)); } else log.push(`kept    ${f} (edited here; --force removes it)`); }
  for (const f of ['.claude/settings.json', '.github/copilot/settings.json']) if (readR(f)) settings(f, dropOurs);
  const a = readR('AGENTS.md'), re = /\n*<!-- ctx:start -->[\s\S]*?<!-- ctx:end -->\n?/; if (a && re.test(a)) { log.push('changed AGENTS.md (the ctx block is gone)'); 
    const rest = a.replace(re, '\n'); if (rest.trim() === T('AGENTS.new.md').trim()) { log[log.length - 1] = 'removed AGENTS.md (nobody had filled it)'; if (!dry) fs.rmSync(R('AGENTS.md')); } else write('AGENTS.md', rest); }
  const c = readR('CLAUDE.md'); if (c !== null && man.claude && c.startsWith('@AGENTS.md\n')) { if (dry || !fs.existsSync(R('AGENTS.md')) || a === null) { log.push('changed CLAUDE.md (the first line is gone)'); write('CLAUDE.md', c.replace(/^@AGENTS\.md\n\n?/, '')); } else log.push('kept    CLAUDE.md (its first line still loads your AGENTS.md)'); }
  const g = readR('.gitattributes'); if (g !== null) { const l = g.split('\n').filter((x) => !attributes().includes(x)).join('\n'); if (l !== g) { log.push(`${l.trim() ? 'changed' : 'removed'} .gitattributes`); if (l.trim()) write('.gitattributes', l); else if (!dry) fs.rmSync(R('.gitattributes')); } }
  if (!dry) { fs.rmSync(R('.ctx/manifest.json'), { force: true }); for (const f of ['application', 'architecture', 'api', 'screens', 'components', 'styling', 'events', 'data', 'config', 'security', 'operations', 'testing', 'health', 'readiness']) {
      const d = `docs/catalog/${f}`; for (const x of [`${d}.md`, ...(fs.existsSync(R(d)) ? walk(R(d)).map((p) => path.relative(root, p)) : [])]) { const s = readR(x); if (s === null || (x !== `${d}.md` && !s.startsWith('<!-- A part of'))) continue; if (/<!-- written: .+? -->\s*(?!<!-- \/written)\S/.test(s) && !has('force')) log.push(`kept    ${x} (it holds written text)`); else fs.rmSync(R(x)); }
    }
    if (has('force')) fs.rmSync(R('docs/catalog'), { recursive: true, force: true }); if (has('force')) fs.rmSync(R('.ctx'), { recursive: true, force: true }); for (const d of ['.ctx/lib', '.ctx/pages', '.claude/skills', '.claude/agents', '.claude', '.github/skills', '.github/agents', '.github/copilot', '.github', '.agents/skills', '.agents', 'docs']) empty(d); }
  log.push('removed the pages that were made from the code'); aboveIt(); console.log(short(log).join('\n')); console.log(has('force') ? '\nThe kit is gone.' : '\nThe kit is gone. The pages that people wrote in docs/catalog, .ctx/facts and .ctx/config.json are still there.');
}
// The folder above, when "workspace" was run there: its note and skills call the program in the repositories.
function aboveIt() {
  const up = path.dirname(root), list = path.join(up, '.ctx-workspace.json'), notes = path.join(up, 'AGENTS.md'), A = '<!-- ctx:workspace:start -->', B = '<!-- ctx:workspace:end -->', s = fs.existsSync(notes) ? fs.readFileSync(notes, 'utf8') : ''; if (!s.includes(A) && !fs.existsSync(list)) return;
  const others = fs.readdirSync(up).filter((d) => path.join(up, d) !== root && fs.existsSync(path.join(up, d, '.ctx/ctx.mjs')));
  if (others.length) { log.push(`note    ${up} still names this repository. Run once: node ${path.join(up, others[0], '.ctx/ctx.mjs')} workspace ${up}`); return; }
  let was = {}; try { was = JSON.parse(fs.readFileSync(list, 'utf8')); } catch { /* only the note was written */ }
  log.push(`removed the note and the skills in ${up}, because no repository with the kit is left there`); if (dry) return;
  for (const [f, h] of Object.entries(was)) { const p = path.join(up, f); if (fs.existsSync(p) && crypto.createHash('sha256').update(fs.readFileSync(p, 'utf8')).digest('hex').slice(0, 16) === h) fs.rmSync(p); }
  fs.rmSync(list, { force: true }); if (s.includes(A)) { const t = `${s.slice(0, s.indexOf(A))}${s.slice(s.indexOf(B) + B.length)}`.trim(); if (t) fs.writeFileSync(notes, `${t}\n`); else fs.rmSync(notes); }
  const tidy = (d) => { if (!fs.existsSync(d)) return; for (const e of fs.readdirSync(d, { withFileTypes: true })) if (e.isDirectory()) tidy(path.join(d, e.name)); if (!fs.readdirSync(d).length) fs.rmdirSync(d); };
  for (const d of ['.claude/skills', '.claude/agents', '.github/skills', '.github/agents', '.agents/skills']) tidy(path.join(up, d)); for (const d of ['.claude', '.github', '.agents']) if (fs.existsSync(path.join(up, d)) && !fs.readdirSync(path.join(up, d)).length) fs.rmdirSync(path.join(up, d));
}
function empty(d) { if (!fs.existsSync(R(d))) return; for (const e of fs.readdirSync(R(d), { withFileTypes: true })) if (e.isDirectory()) empty(path.join(d, e.name)); if (!fs.readdirSync(R(d)).length) fs.rmdirSync(R(d)); }


// Suggests checks from the build files. The setup skill runs and corrects them.
function detect() {
  const c = { application: { name: path.basename(root), id: '', purpose: '', owner: '', criticality: '', lifecycle: '', users: '' }, product: { name: '', repo: product }, baseBranch: '', checks: [], tests: [], ask: [], legacy: [], catalog: { events: [], reports: [], access: [] } };
  const pj = readR('package.json'); let p = null; try { p = pj && JSON.parse(pj); } catch { /* invalid */ }
  if (p) {
    const s = p.scripts || {}, d = { ...p.dependencies, ...p.devDependencies };
    if (d.typescript) { const ng = (readR('angular.json') || '').match(/"tsConfig"\s*:\s*"([^"]+)"/); const t = [ng?.[1], 'tsconfig.app.json', 'tsconfig.json'].find((x) => x && readR(x) !== null); if (t) c.checks.push({ name: 'types', run: `npx tsc --noEmit -p ${t}`, paths: ['**/*.ts', '**/*.tsx'] }); }
    if (d.eslint) c.checks.push({ name: 'lint', run: 'npx eslint {files}', paths: ['**/*.{ts,tsx,js,jsx}'] }); else if (s.lint) c.checks.push({ name: 'lint', run: 'npm run lint', when: 'full' });
    if (s.build) c.checks.push({ name: 'build', run: 'npm run build', when: 'full' });
    const ng = NG_TEST.test(readR('angular.json') || ''); const r = ng ? NG_RUN : d.vitest ? 'npx vitest run {files}' : d.jest || d['jest-preset-angular'] || d['@angular-builders/jest'] ? 'npx jest {files}' : null; if (r) c.tests.push({ match: '**/*.{spec,test}.{ts,tsx,js,jsx}', run: r });
  }
  const gw = readR('gradlew') !== null, g = readR('build.gradle') !== null || readR('build.gradle.kts') !== null;
  if (g) { const x = gw ? './gradlew' : 'gradle', multi = readR('settings.gradle') || readR('settings.gradle.kts'); c.tests.push(multi && /include/.test(multi) ? { match: '**/src/test/**/*.{java,kt}', run: `${x} :{module}:test --tests {classes:each}`, moduleSeparator: ':' } : { match: '**/src/test/**/*.{java,kt}', run: `${x} test --tests {classes:each}` }); }
  if (readR('pom.xml') !== null) { const x = readR('mvnw') !== null ? './mvnw' : 'mvn'; c.tests.push({ match: '**/src/test/**/*.{java,kt}', run: /<modules>/.test(readR('pom.xml')) ? `${x} -q -pl {module} -am test -Dtest={classes} -Dsurefire.failIfNoSpecifiedTests=false` : `${x} test -Dtest={classes}` }); }
  if (['pytest.ini', 'pyproject.toml', 'setup.cfg'].some((f) => readR(f) !== null)) c.tests.push({ match: '**/{test_*,*_test}.py', run: 'python -m pytest -q {files}' });
  const top = fs.readdirSync(root); if (top.some((f) => /\.(sln|slnx|csproj)$/.test(f))) c.checks.push({ name: 'build', run: 'dotnet build --nologo -v q' }, { name: 'tests', run: 'dotnet test --nologo', when: 'full' });
  if (top.some((f) => /\.(sln|slnx)$/.test(f)) && execFileSync('git', ['ls-files', '--', '*.csproj'], { cwd: root, encoding: 'utf8' }).split('\n').some((f) => f && /Microsoft\.NET\.Test\.Sdk/.test(readR(f) || ''))) c.tests.push({ match: '**/*.cs', run: 'dotnet test --nologo --filter {classes:dotnet}' });
  return c;
}
