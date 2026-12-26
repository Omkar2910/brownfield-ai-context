#!/usr/bin/env node
// Puts the kit into a repo, or updates it. Your own files are never replaced.
//   node install.mjs <repo> [<repo> ...] [--files] [--product <address>] [--tools claude,copilot,codex] [--plugin <address of the kit repository>]
//                           [--ci github|azure|none] [--no-catalog] [--force] [--dry-run] [--remove]
// What is not given is found out: the kit's own address, the pipeline from the repo's Git address, the product context from the repos next to it.
// With a plugin, each person installs the commands once. With --files, the skills, the agents and the hooks are copied into the repo.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import os from 'node:os';
import { execFileSync, spawnSync } from 'node:child_process';

const here = path.dirname(fileURLToPath(import.meta.url)), kit = here, argv = process.argv.slice(2);
const opt = (n) => { const i = argv.indexOf(`--${n}`); return i < 0 ? null : argv[i + 1]; }, has = (n) => argv.includes(`--${n}`);
const vals = new Set(['tools', 'ci', 'plugin', 'product'].map(opt).filter(Boolean)), targets = argv.filter((a) => !a.startsWith('--') && !vals.has(a)), target = targets[0];
if (!target || has('help')) { console.log('node install.mjs <repo> [<repo> ...] [--files] [--product <product context address>] [--tools claude,copilot,codex] [--plugin <kit address>] [--ci github|azure|none] [--no-catalog] [--force] [--dry-run] [--remove]'); process.exit(target ? 0 : 1); }
if (targets.length > 1) { // several repos: one after the other, so that the next one finds the product address of the one before
  let bad = 0; for (const d of targets) { console.log(`\n== ${d}`); if (spawnSync(process.execPath, [fileURLToPath(import.meta.url), d, ...argv.filter((a) => !targets.includes(a))], { stdio: 'inherit' }).status) bad = 1; } process.exit(bad);
}
let root; try { root = execFileSync('git', ['rev-parse', '--show-toplevel'], { cwd: target, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim(); } catch { console.error(`${target} is not a Git repository.`); process.exit(1); }
const version = JSON.parse(fs.readFileSync(path.join(kit, '.claude-plugin/plugin.json'), 'utf8')).version, dry = has('dry-run');
const man = JSON.parse(fs.existsSync(path.join(root, '.ctx/manifest.json')) ? fs.readFileSync(path.join(root, '.ctx/manifest.json'), 'utf8') : '{"files":{}}');
const tools = (opt('tools') || man.tools?.join() || 'claude,copilot').split(',').map((x) => x.trim()), plugin = has('files') ? '' : opt('plugin') ?? man.plugin ?? kitAddress();
const bad = tools.filter((t) => !['claude', 'copilot', 'codex'].includes(t)); if (bad.length) { console.error(`Unknown tool: ${bad.join(', ')}`); process.exit(1); }
const R = (f) => path.join(root, f), readR = (f) => (fs.existsSync(R(f)) ? fs.readFileSync(R(f), 'utf8') : null), sha = (s) => crypto.createHash('sha256').update(s.replace(/\r\n/g, '\n')).digest('hex').slice(0, 16);
const HOOK = 'node .ctx/ctx.mjs hook';
const walk = (d) => fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(path.join(d, e.name)) : [path.join(d, e.name)]));
const next = {}, log = [];
const write = (f, s) => { if (dry) return; fs.mkdirSync(path.dirname(R(f)), { recursive: true }); fs.writeFileSync(R(f), s); };

if (has('remove')) { remove(); process.exit(0); }

// Files the kit owns: replaced on update, unless someone edited them.
const own = [];
for (const f of walk(path.join(kit, '.ctx'))) own.push([path.posix.join('.ctx', path.relative(path.join(kit, '.ctx'), f).split(path.sep).join('/')), f]);
const skillDirs = { claude: '.claude/skills', copilot: '.github/skills', codex: '.agents/skills' };
const files = (t) => tools.includes(t) && (!plugin || t === 'codex'); // Codex has no plugin in this form, so it always gets files
for (const t of Object.keys(skillDirs)) if (files(t)) for (const f of walk(path.join(kit, 'skills'))) own.push([`${skillDirs[t]}/${path.relative(path.join(kit, 'skills'), f).split(path.sep).join('/')}`, f]);
for (const a of fs.readdirSync(path.join(kit, 'agents'))) { if (files('claude')) own.push([`.claude/agents/${a}`, path.join(kit, 'agents', a)]); if (files('copilot')) own.push([`.github/agents/${a.replace(/\.md$/, '.agent.md')}`, path.join(kit, 'agents', a)]); }
let kept = 0;
for (const [f, src] of own) {
  const s = fs.readFileSync(src, 'utf8'), cur = readR(f), h = sha(s);
  if (cur !== null && sha(cur) !== h && man.files[f] !== sha(cur) && !has('force')) { log.push(`kept    ${f} (edited here; --force replaces it)`); kept++; next[f] = man.files[f] || ''; continue; }
  next[f] = h; if (cur !== null && sha(cur) === h) continue;
  log.push(`${cur === null ? 'added  ' : 'updated'} ${f}`); write(f, s);
}
for (const f of Object.keys(man.files)) if (!next[f] && !(f in next) && readR(f) !== null) { if (sha(readR(f)) === man.files[f]) { log.push(`removed ${f}`); if (!dry) fs.rmSync(R(f)); } else log.push(`kept    ${f} (no longer part of the kit, but edited here)`); }

// Files the team owns: created once.
const once = (f, s) => { if (readR(f) !== null) return false; log.push(`added   ${f} (yours to edit)`); write(f, s); return true; };
const T = (f) => fs.readFileSync(path.join(kit, 'templates', f), 'utf8');
once('.ctx/facts/_example.md', T('fact.md')); 
const product = opt('product') || (readR('.ctx/config.json') === null ? neighbour() : ''); once('.ctx/config.json', `${JSON.stringify(detect(), null, 2)}\n`);
const block = T('AGENTS.block.md'), cur = readR('AGENTS.md'), re = /<!-- ctx:start -->[\s\S]*?<!-- ctx:end -->\n?/;
if (cur === null) once('AGENTS.md', T('AGENTS.new.md') + block);
else if (!re.test(cur)) { log.push('changed AGENTS.md (one block added at the end)'); write('AGENTS.md', `${cur.replace(/\n*$/, '\n\n')}${block}`); }
else if (cur.match(re)[0].trim() !== block.trim()) { log.push('changed AGENTS.md (the ctx block)'); write('AGENTS.md', cur.replace(re, block)); }
if (tools.includes('claude')) { // Claude Code reads AGENTS.md by itself, unless there is a CLAUDE.md
  const c = readR('CLAUDE.md'); if (c !== null && !/@(\.\/)?AGENTS\.md/.test(c) && !fs.lstatSync(R('CLAUDE.md')).isSymbolicLink()) { log.push('changed CLAUDE.md (first line loads AGENTS.md)'); write('CLAUDE.md', `@AGENTS.md\n\n${c}`); }
}
const ci = opt('ci') || pipeline(); if (ci === 'github') once('.github/workflows/context.yml', T('ci/github.yml')); if (ci === 'azure') once('azure-pipelines.context.yml', T('ci/azure.yml'));
// Hooks and plugin. Copilot reads .claude/settings.json too, so with both tools one file is enough and nothing runs twice.
const setFile = tools.includes('claude') ? '.claude/settings.json' : tools.includes('copilot') ? '.github/copilot/settings.json' : null;
if (setFile) settings(setFile, (j) => {
  dropOurs(j);
  if (plugin) { (j.extraKnownMarketplaces ||= {})['ctx-kit'] = { source: source(plugin) }; (j.enabledPlugins ||= {})['ctx@ctx-kit'] = true; return; }
  const h = (j.hooks ||= {}); (h.PreToolUse ||= []).push({ matcher: 'Edit|Write|MultiEdit|NotebookEdit', hooks: [{ type: 'command', command: `${HOOK} edit`, timeout: 20 }] }); (h.Stop ||= []).push({ hooks: [{ type: 'command', command: `${HOOK} finish`, timeout: 60 }] });
});
if (!readR('.gitattributes')?.includes('docs/catalog/')) { log.push('changed .gitattributes (the catalogue is folded in reviews)'); write('.gitattributes', `${(readR('.gitattributes') || '').replace(/\n*$/, (x) => (x ? '\n' : ''))}docs/catalog/** linguist-generated=true\ndocs/catalog/rules.md -linguist-generated\n.ctx/rules.json linguist-generated=true\n`); }
if (!dry) write('.ctx/manifest.json', `${JSON.stringify({ version, tools, plugin, files: next }, null, 1)}\n`);
console.log(log.length ? log.join('\n') : 'Already up to date.');
if (!dry && !has('no-catalog')) { const c = spawnSync(process.execPath, ['.ctx/ctx.mjs', 'catalog'], { cwd: root, encoding: 'utf8' }); console.log(c.status ? `note    the catalogue could not be made: ${(c.stderr || c.stdout).trim().split('\n')[0]}` : 'made    docs/catalog (from the code)'); }
console.log(`\n${dry ? 'Nothing was written. ' : ''}Kit ${version}${man.version && man.version !== version ? ` (was ${man.version})` : ''}${kept ? `, ${kept} edited files kept` : ''}.\nNext: open the repo in your AI tool and say "set this up".${product || man.version ? '' : '\nNo product context yet: links to other applications are missing until you give --product <address>.'}${plugin ? `\nEach person installs the plugin once:${tools.includes('claude') ? `\n  Claude Code: claude plugin install ctx --marketplace ${plugin}` : ''}${tools.includes('copilot') ? `\n  Copilot CLI: copilot plugin marketplace add ${plugin} && copilot plugin install ctx@ctx-kit\n  VS Code: command "Chat: Install Plugin from Source", then ${plugin}` : ''}` : ''}`);

// The address people install the plugin from: where this copy of the kit came from. Without one, the files are copied.
function kitAddress() {
  const clean = (u) => u.trim().replace(/^(https?:\/\/)[^/@]*@/, '$1'); // never a user name or token
  if (fs.existsSync(path.join(kit, '../.claude-plugin/marketplace.json'))) { const u = remote(kit); if (u) return clean(u); }
  try { const s = JSON.parse(fs.readFileSync(path.join(process.env.CLAUDE_CONFIG_DIR || path.join(os.homedir(), '.claude'), 'plugins/known_marketplaces.json'), 'utf8'))['ctx-kit'].source; return clean(s.url || s.path || (s.repo ? `https://github.com/${s.repo}` : '')); } catch { return ''; }
}
function remote(d) { try { return execFileSync('git', ['remote', 'get-url', 'origin'], { cwd: d, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim(); } catch { return ''; } }
function pipeline() { const u = remote(root); return /dev\.azure\.com|visualstudio\.com/.test(u) ? 'azure' : /github\./.test(u) ? 'github' : 'none'; }
// The product context that a repo next to this one already uses. Two different ones: nobody guesses.
function neighbour() {
  const up = path.dirname(root), found = new Set();
  for (const e of fs.readdirSync(up, { withFileTypes: true })) if (e.isDirectory()) try { const a = JSON.parse(fs.readFileSync(path.join(up, e.name, '.ctx/config.json'), 'utf8')).product?.repo; if (a) found.add(a); } catch { /* not a repo with the kit */ }
  if (found.size !== 1) return ''; const [a] = found; log.push(`note    product context ${a} (used by a repo next to this one)`); return a;
}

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
  for (const [f, h] of Object.entries(man.files)) if (readR(f) !== null) { if (sha(readR(f)) === h || has('force')) { log.push(`removed ${f}`); if (!dry) fs.rmSync(R(f)); } else log.push(`kept    ${f} (edited here; --force removes it)`); }
  for (const f of ['.claude/settings.json', '.github/copilot/settings.json']) if (readR(f)) settings(f, dropOurs);
  const a = readR('AGENTS.md'), re = /\n*<!-- ctx:start -->[\s\S]*?<!-- ctx:end -->\n?/; if (a && re.test(a)) { log.push('changed AGENTS.md (the ctx block is gone)'); write('AGENTS.md', a.replace(re, '\n')); }
  if (!dry) { fs.rmSync(R('.ctx/manifest.json'), { force: true }); for (const f of ['application', 'api', 'events', 'data', 'config']) fs.rmSync(R(`docs/catalog/${f}.md`), { force: true }); if (has('force')) fs.rmSync(R('docs/catalog'), { recursive: true, force: true }); if (has('force')) fs.rmSync(R('.ctx'), { recursive: true, force: true }); for (const d of ['.ctx/lib', '.claude/skills', '.claude/agents', '.claude', '.github/skills', '.github/agents', '.github/copilot', '.github', '.agents/skills', '.agents', 'docs']) empty(d); }
  log.push('removed docs/catalog'); console.log(log.join('\n')); console.log(has('force') ? '\nThe kit is gone.' : '\nThe kit is gone. Your rules in .ctx/facts and docs/catalog/rules.md, and .ctx/config.json, are still there.');
}
function empty(d) { if (!fs.existsSync(R(d))) return; for (const e of fs.readdirSync(R(d), { withFileTypes: true })) if (e.isDirectory()) empty(path.join(d, e.name)); if (!fs.readdirSync(R(d)).length) fs.rmdirSync(R(d)); }


// Suggests checks from the build files. The setup skill runs and corrects them.
function detect() {
  const c = { application: { name: path.basename(root), purpose: '', owner: '', criticality: '', lifecycle: '' }, product: { name: '', repo: product }, baseBranch: '', checks: [], tests: [], ask: [], legacy: [], catalog: { events: [], reports: [], access: [] } };
  const pj = readR('package.json'); let p = null; try { p = pj && JSON.parse(pj); } catch { /* invalid */ }
  if (p) {
    const s = p.scripts || {}, d = { ...p.dependencies, ...p.devDependencies };
    if (d.typescript) { const ng = (readR('angular.json') || '').match(/"tsConfig"\s*:\s*"([^"]+)"/); const t = [ng?.[1], 'tsconfig.app.json', 'tsconfig.json'].find((x) => x && readR(x) !== null); if (t) c.checks.push({ name: 'types', run: `npx tsc --noEmit -p ${t}`, paths: ['**/*.ts', '**/*.tsx'] }); }
    if (d.eslint) c.checks.push({ name: 'lint', run: 'npx eslint {files}', paths: ['**/*.{ts,tsx,js,jsx}'] }); else if (s.lint) c.checks.push({ name: 'lint', run: 'npm run lint', when: 'full' });
    if (s.build) c.checks.push({ name: 'build', run: 'npm run build', when: 'full' });
    const r = d.vitest ? 'npx vitest run {files}' : d.jest || d['jest-preset-angular'] || d['@angular-builders/jest'] ? 'npx jest {files}' : null; if (r) c.tests.push({ match: '**/*.{spec,test}.{ts,tsx,js,jsx}', run: r });
  }
  const gw = readR('gradlew') !== null, g = readR('build.gradle') !== null || readR('build.gradle.kts') !== null;
  if (g) { const x = gw ? './gradlew' : 'gradle', multi = readR('settings.gradle') || readR('settings.gradle.kts'); c.tests.push(multi && /include/.test(multi) ? { match: '**/src/test/**/*.{java,kt}', run: `${x} :{module}:test --tests {classes:each}`, moduleSeparator: ':' } : { match: '**/src/test/**/*.{java,kt}', run: `${x} test --tests {classes:each}` }); }
  if (readR('pom.xml') !== null) { const x = readR('mvnw') !== null ? './mvnw' : 'mvn'; c.tests.push({ match: '**/src/test/**/*.{java,kt}', run: /<modules>/.test(readR('pom.xml')) ? `${x} -q -pl {module} -am test -Dtest={classes} -Dsurefire.failIfNoSpecifiedTests=false` : `${x} test -Dtest={classes}` }); }
  if (['pytest.ini', 'pyproject.toml', 'setup.cfg'].some((f) => readR(f) !== null)) c.tests.push({ match: '**/{test_*,*_test}.py', run: 'python -m pytest -q {files}' });
  const top = fs.readdirSync(root); if (top.some((f) => /\.(sln|slnx|csproj)$/.test(f))) c.checks.push({ name: 'build', run: 'dotnet build --nologo -v q' }, { name: 'tests', run: 'dotnet test --nologo', when: 'full' });
  return c;
}
