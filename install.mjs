#!/usr/bin/env node
// Puts the kit into a repo, or updates it. Your own files are never replaced.
//   node install.mjs <repo> [--tools claude,copilot,codex] [--stop-hook] [--ci github|azure] [--force] [--dry-run]
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { execFileSync } from 'node:child_process';

const here = path.dirname(fileURLToPath(import.meta.url)), kit = path.join(here, 'kit'), argv = process.argv.slice(2);
const opt = (n) => { const i = argv.indexOf(`--${n}`); return i < 0 ? null : argv[i + 1]; }, has = (n) => argv.includes(`--${n}`);
const vals = new Set(['tools', 'ci'].map(opt)), target = argv.find((a) => !a.startsWith('--') && !vals.has(a));
if (!target || has('help')) { console.log('node install.mjs <repo> [--tools claude,copilot,codex] [--stop-hook] [--ci github|azure] [--force] [--dry-run]'); process.exit(target ? 0 : 1); }
let root; try { root = execFileSync('git', ['rev-parse', '--show-toplevel'], { cwd: target, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim(); } catch { console.error(`${target} is not a Git repository.`); process.exit(1); }
const version = fs.readFileSync(path.join(here, 'VERSION'), 'utf8').trim(), dry = has('dry-run');
const tools = (opt('tools') || 'claude,copilot,codex').split(',').map((x) => x.trim());
const bad = tools.filter((t) => !['claude', 'copilot', 'codex'].includes(t)); if (bad.length) { console.error(`Unknown tool: ${bad.join(', ')}`); process.exit(1); }
const R = (f) => path.join(root, f), readR = (f) => (fs.existsSync(R(f)) ? fs.readFileSync(R(f), 'utf8') : null), sha = (s) => crypto.createHash('sha256').update(s.replace(/\r\n/g, '\n')).digest('hex').slice(0, 16);
const walk = (d) => fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(path.join(d, e.name)) : [path.join(d, e.name)]));
const man = JSON.parse(readR('.ctx/manifest.json') || '{"files":{}}'), next = {}, log = [];
const write = (f, s) => { if (dry) return; fs.mkdirSync(path.dirname(R(f)), { recursive: true }); fs.writeFileSync(R(f), s); };

// Files the kit owns: replaced on update, unless someone edited them.
const own = [];
for (const f of walk(path.join(kit, '.ctx'))) own.push([path.posix.join('.ctx', path.relative(path.join(kit, '.ctx'), f).split(path.sep).join('/')), f]);
const skillDirs = { claude: '.claude/skills', copilot: '.github/skills', codex: '.agents/skills' };
for (const t of tools) for (const f of walk(path.join(kit, 'skills'))) own.push([`${skillDirs[t]}/${path.relative(path.join(kit, 'skills'), f).split(path.sep).join('/')}`, f]);
if (tools.includes('claude')) own.push(['.claude/agents/ctx-reviewer.md', path.join(kit, 'agents/ctx-reviewer.md')]);
if (tools.includes('copilot')) own.push(['.github/agents/ctx-reviewer.agent.md', path.join(kit, 'agents/ctx-reviewer.md')]);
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
once('.ctx/facts/_example.md', T('fact.md')); once('.ctx/terms.md', T('terms.md'));
once('.ctx/config.json', `${JSON.stringify(detect(), null, 2)}\n`);
const block = T('AGENTS.block.md'), cur = readR('AGENTS.md'), re = /<!-- ctx:start -->[\s\S]*?<!-- ctx:end -->\n?/;
if (cur === null) once('AGENTS.md', T('AGENTS.new.md') + block);
else if (!re.test(cur)) { log.push('changed AGENTS.md (one block added at the end)'); write('AGENTS.md', `${cur.replace(/\n*$/, '\n\n')}${block}`); }
else if (cur.match(re)[0].trim() !== block.trim()) { log.push('changed AGENTS.md (the ctx block)'); write('AGENTS.md', cur.replace(re, block)); }
if (tools.includes('claude')) { const c = readR('CLAUDE.md'); if (c === null) once('CLAUDE.md', '@AGENTS.md\n'); else if (!/@(\.\/)?AGENTS\.md/.test(c) && !fs.lstatSync(R('CLAUDE.md')).isSymbolicLink()) log.push('note    CLAUDE.md does not load AGENTS.md. Add a line "@AGENTS.md" to it'); }
if (opt('ci') === 'github') once('.github/workflows/context.yml', T('ci/github.yml')); if (opt('ci') === 'azure') once('azure-pipelines.context.yml', T('ci/azure.yml'));
if (has('stop-hook')) {
  const cmd = 'node .ctx/ctx.mjs stop-hook', add = (f) => { let j; try { j = JSON.parse(readR(f) || '{}'); } catch { log.push(`note    ${f} is not valid JSON, hook not added`); return; } j.hooks ||= {}; j.hooks.Stop ||= []; if (JSON.stringify(j.hooks.Stop).includes(cmd)) return; j.hooks.Stop.push({ hooks: [{ type: 'command', command: cmd, timeout: 20 }] }); log.push(`changed ${f} (finish hook)`); write(f, `${JSON.stringify(j, null, 2)}\n`); };
  if (tools.includes('claude') || tools.includes('copilot')) add('.claude/settings.json'); if (tools.includes('codex')) add('.codex/hooks.json');
}
if (!dry) write('.ctx/manifest.json', `${JSON.stringify({ version, tools, files: next }, null, 1)}\n`);
console.log(log.length ? log.join('\n') : 'Already up to date.');
console.log(`\n${dry ? 'Nothing was written. ' : ''}Kit ${version}${man.version && man.version !== version ? ` (was ${man.version})` : ''}${kept ? `, ${kept} edited files kept` : ''}.\nNext: ask your AI tool to "set up the context kit in this repo".`);

// Suggests checks from the build files. The setup skill runs and corrects them.
function detect() {
  const c = { baseBranch: '', checks: [], tests: [], ask: [], legacy: [], map: { name: path.basename(root), prefixes: [], org: '' } };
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
