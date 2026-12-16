#!/usr/bin/env node
// AI context kit installer. Two ways to set it up:
//
//   Product workspace (recommended for a product with several repos): one HOME repo holds every skill, agent,
//   hook, the context tool and the product context; each repo holds only its own knowledge.
//     node kit/install.mjs --create-workspace <path-for-home-repo> [--tool <tools>] [--graphify] [--ci ...] [--org ...]
//     node kit/install.mjs <repo> --workspace <home-repo> [--ci azure|github] [--upgrade]
//
//   One repo on its own: the repo gets its own copy of everything.
//     node kit/install.mjs <path-to-your-repo> [--tool <tools>] [--graphify] [--mcp] [--ci azure|github]
//                          [--org <org-context>] [--upgrade] [--dry-run] [--no-git-hook]
//
// It only ADDS files: anything that already exists is left alone and reported (except the kit's own files
// on --upgrade). Everything it adds is ordinary files you review and commit.
//
//   --tool copilot        (default) GitHub Copilot in VS Code, Copilot CLI and the Copilot cloud agent:
//                         .github/skills, .github/agents, .github/hooks, .github/instructions
//   --tool claude         Claude Code: .claude/skills, .claude/agents, .claude/settings.json, .claude/rules
//   --tool codex          OpenAI Codex: AGENTS.md and .agents/skills (Codex reads no hook or rule files)
//   --tool copilot,claude or --tool all    several at once; each tool gets its own folders
//   --graphify            connect Graphify (code map): MCP server config, .graphifyignore, ignore graphify-out/
//   --mcp                 register the kit's own MCP server (context-tools mcp) for the chosen tools
//   --ci azure|github     add the pull request check (Azure Pipelines template is always copied to .ai-kit/ci/;
//                         github also writes .github/workflows/ai-context.yml)
//   --upgrade             replace kit-owned files with this kit version and move a 1.x layout to 2.x. Never
//                         touches AGENTS.md, rule files, docs/context or your PR template. With --workspace:
//                         also removes the kit and OpenSpec tool copies the home repo now provides.
//   --workspace <home>    register this repo in a product workspace (see above)
//   --org <path>          copy the organisation context repo's rules/ into this repo (stamped, org-owned) and its
//                         readiness weights; --upgrade re-syncs from the path recorded in .ai-kit/kit.json
//   --source <url>        optional: where your team keeps its copy of the kit (an internal repo), recorded in
//                         .ai-kit/kit.json so people know where upgrades come from. Nothing is recorded without it.
//   --with <a,b>|all      optional kit parts beyond the thin default (kit/optional/): the 3.x story skills and agents,
//                         in-depth pages, the UI mapper and the rest. Recorded in .ai-kit/kit.json, so --upgrade keeps them.
//   --dry-run             show what would happen, change nothing
//   --no-git-hook         do not set up the git hooks
//
//   node kit/install.mjs --create-hub <path>   create a product context hub only (no tools in it)
//   node kit/install.mjs --create-org <path>   create an organisation context repo from kit/org-template
//
// Works on Windows (PowerShell or Git Bash), macOS and Linux. Needs Node 18+ and git.

import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';

const kitDir = path.dirname(fileURLToPath(import.meta.url));
const filesDir = path.join(kitDir, 'files');
const args = process.argv.slice(2).flatMap(a => /^--[a-z-]+=/.test(a) ? a.split(/=(.*)/s).slice(0, 2) : [a]);
const opt = n => { const i = args.indexOf(n); return i >= 0 ? args[i + 1] : undefined; };
const has = n => args.includes(n);
const VALUE_FLAGS = ['--tool', '--create-hub', '--create-org', '--org', '--ci', '--create-workspace', '--workspace', '--source', '--with'];
const dry = has('--dry-run');
let target = args.find((a, i) => !a.startsWith('--') && !VALUE_FLAGS.includes(args[i - 1]));
let homeMode = false; // true while setting up a product workspace's home repo
const upgrade = has('--upgrade');
const kitVersion = fs.readFileSync(path.join(kitDir, 'VERSION'), 'utf8').trim();
const TOOL_PATH = '.ai-kit/context-tools.cjs';
const walk = d => fs.readdirSync(d, { withFileTypes: true }).flatMap(e => e.isDirectory() ? walk(path.join(d, e.name)) : [path.join(d, e.name)]);
const readJson = p => { try { return JSON.parse(fs.readFileSync(p, 'utf8')); } catch { return null; } };

// ------------------------------------------------------------------ --create-hub / --create-org
function copyTemplate(name, dest, skip = () => false) {
  const tplDir = path.join(kitDir, name);
  let added = 0, kept = 0;
  for (const src of walk(tplDir)) {
    if (skip(path.relative(tplDir, src).split(path.sep).join('/'))) continue;
    const d = path.join(dest, path.relative(tplDir, src));
    if (fs.existsSync(d)) { kept++; continue; }
    if (!dry) { fs.mkdirSync(path.dirname(d), { recursive: true }); fs.copyFileSync(src, d); }
    added++;
  }
  return { added, kept };
}
if (has('--create-hub')) {
  if (!opt('--create-hub')) { console.log('Usage: node kit/install.mjs --create-hub <path-for-new-hub-folder>'); process.exit(1); }
  const hubDir = path.resolve(opt('--create-hub'));
  const r = copyTemplate('hub-template', hubDir);
  const toolDest = path.join(hubDir, 'scripts', 'context-tools.cjs'); // the hub scores its own context with the same tool
  if (!fs.existsSync(toolDest)) { if (!dry) { fs.mkdirSync(path.dirname(toolDest), { recursive: true }); fs.copyFileSync(path.join(filesDir, TOOL_PATH), toolDest); } r.added++; } else r.kept++;
  console.log(`Product context hub at ${hubDir}: ${r.added} files added, ${r.kept} already there.`);
  console.log('Next: edit catalog.json, run "node scripts/hub.mjs map", clone the repos next to the hub, open them');
  console.log('together with the hub in VS Code and run /ctx-product. Then git init, commit and push to your hub repo.');
  process.exit(0);
}
if (has('--create-org')) {
  if (!opt('--create-org')) { console.log('Usage: node kit/install.mjs --create-org <path-for-new-org-context-folder>'); process.exit(1); }
  const orgDir = path.resolve(opt('--create-org'));
  const r = copyTemplate('org-template', orgDir);
  console.log(`Organisation context at ${orgDir}: ${r.added} files added, ${r.kept} already there.`);
  console.log('Next: replace the <replace: …> parts in rules/ and context/, set kit.json, then git init, commit and push');
  console.log('to your org context repo. Each team then runs: node kit/install.mjs <repo> --org <path-to-org-context>');
  process.exit(0);
}

// ------------------------------------------------------------------ --create-workspace (home repo)
if (has('--create-workspace')) {
  if (!opt('--create-workspace')) { console.log('Usage: node kit/install.mjs --create-workspace <path-for-home-repo> [--tool ...] [--graphify] [--ci ...] [--org ...]'); process.exit(1); }
  const home = path.resolve(opt('--create-workspace'));
  if (!dry) fs.mkdirSync(home, { recursive: true });
  if (!dry && !fs.existsSync(path.join(home, '.git'))) execFileSync('git', ['init', '-q', home]);
  const cat = path.join(home, 'catalog.json');
  if (!fs.existsSync(cat) && !dry) fs.writeFileSync(cat, JSON.stringify({ product: path.basename(home), reposDir: '..', repos: [] }, null, 2) + '\n');
  const r = copyTemplate('hub-template', home, rel => rel.startsWith('.github/skills/')); // pages, hub.mjs (catalog.json kept); skills go per tool below
  const ws = path.join(home, 'product.code-workspace');
  if (!fs.existsSync(ws) && !dry) fs.writeFileSync(ws, JSON.stringify({ folders: [{ name: path.basename(home) + ' (home)', path: '.' }], settings: {} }, null, 2) + '\n');
  console.log(`Home repo for the product workspace at ${home}: ${r.added} product context files added.`);
  console.log('');
  target = home; homeMode = true; // then install the kit's tools into the home repo, below
}

// ------------------------------------------------------------------ target repo and tools
const git = (cwd, a) => { try { return execFileSync('git', ['-C', cwd, ...a], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim(); } catch { return null; } };
const USAGE = 'Usage: node kit/install.mjs --create-workspace <home> [--tool copilot|claude|codex|all] [--graphify] [--ci azure|github] [--org <org-context>]\n       node kit/install.mjs <repo> --workspace <home> [--ci azure|github] [--upgrade]\n       node kit/install.mjs <repo> [--tool copilot|claude|codex|all|copilot,claude] [--graphify] [--mcp] [--ci azure|github] [--org <org-context>] [--upgrade] [--dry-run] [--no-git-hook]\n       node kit/install.mjs --create-hub <path>\n       node kit/install.mjs --create-org <path>';
if (!target || has('--help')) { console.log(USAGE); process.exit(target ? 0 : 0); }
const repo = git(path.resolve(target), ['rev-parse', '--show-toplevel']);
if (!repo) { console.error(`Not a git repository: ${path.resolve(target)}`); process.exit(1); }
const root = path.resolve(repo);

// Previous install: 2.x stamp in .ai-kit/kit.json, 1.x in .github/ai-kit.json or .claude/ai-kit.json
const OLD_STAMPS = ['.github/ai-kit.json', '.claude/ai-kit.json'];
let stampObj = readJson(path.join(root, '.ai-kit', 'kit.json')), stampFrom = '.ai-kit/kit.json';
if (!stampObj) for (const f of OLD_STAMPS) { const j = readJson(path.join(root, f)); if (j) { stampObj = j; stampFrom = f; break; } }
const previous = stampObj ? stampObj.version : null;
const previousTools = stampObj ? [].concat(stampObj.tools || stampObj.tool || []) : [];

const ALL_TOOLS = ['copilot', 'claude', 'codex'];
const memberOf = opt('--workspace') ? path.resolve(opt('--workspace')) : null; // joining a product workspace
const homeStamp = memberOf ? readJson(path.join(memberOf, '.ai-kit', 'kit.json')) : null;
if (memberOf && !(homeStamp && homeStamp.mode === 'workspace')) {
  console.error(`${memberOf} is not a product workspace home repo. Create one with: node kit/install.mjs --create-workspace <path>`);
  process.exit(1);
}
if (memberOf && path.resolve(memberOf) === root) { console.error('--workspace: give the path of a service or UI repo, not the home repo itself.'); process.exit(1); }
const toolArg = opt('--tool');
const tools = memberOf ? [].concat(homeStamp.tools || ['copilot'])
  : toolArg ? (toolArg === 'all' ? ALL_TOOLS : toolArg.split(',').map(s => s.trim()).filter(Boolean))
  : (upgrade && previousTools.length ? previousTools : ['copilot']);
if (!tools.length || tools.some(t => !ALL_TOOLS.includes(t))) { console.log(USAGE); process.exit(1); }
const ci = opt('--ci');
if (ci && !['azure', 'github'].includes(ci)) { console.log('--ci must be azure or github'); process.exit(1); }
const uses = t => tools.includes(t);
if (previous && previous.startsWith('1.') && !upgrade) {
  console.log(`This repo has kit ${previous} (1.x layout). Run again with --upgrade: it moves the kit's own files to the 2.x layout`);
  console.log('(.ai-kit/), renames the skills and keeps everything your team wrote. Add --dry-run first to see the changes.');
  process.exit(1);
}

const created = [], skipped = [], notes = [], updated = [], removed = [];
const log = (s = '') => console.log(s);
const write = (rel, text) => { const dest = path.join(root, ...rel.split('/')); if (!dry) { fs.mkdirSync(path.dirname(dest), { recursive: true }); fs.writeFileSync(dest, text); } };
const rm = rel => { const p = path.join(root, ...rel.split('/')); if (!fs.existsSync(p)) return false; if (!dry) fs.rmSync(p, { recursive: true, force: true }); removed.push(rel); return true; };

// Files the kit owns: safe to replace on --upgrade. Everything a team writes or customises is not listed.
// Every kit skill and agent is named ctx-*: anything with that prefix is the kit's, anything else is the team's.
const KIT_PREFIX = 'ctx-';
const SKILL_DIRS = { copilot: '.github/skills', claude: '.claude/skills', codex: '.agents/skills' };
const kitOwned = rel => /^\.(github|claude|agents)\/skills\/ctx-[^/]+\//.test(rel)
  || /^\.(github|claude)\/agents\/ctx-[^/]+\.md$/.test(rel) || rel.startsWith('.ai-kit/') && !['.ai-kit/readiness.json', '.ai-kit/conventions.json', '.ai-kit/workflow.json', '.ai-kit/legacy-patterns.json'].includes(rel)
  || rel === '.github/hooks/ai-context.json' || rel.startsWith('.githooks/') || rel === '.github/workflows/ai-context.yml';

// ------------------------------------------------------------------ text for each tool
function forTool(t, rel, text) {
  if (rel.endsWith('.cjs') || rel.endsWith('.yml')) return text;
  let out = text;
  if (t === 'claude') {
    out = out.replace(/\/opsx-(propose|apply|verify|archive|explore|sync|update|continue|ff|new)\b/g, '/opsx:$1') // Claude Code command names
      .replace(/openspec init --tools github-copilot --no-copilot-cloud/g, 'openspec init --tools claude');
    if (/\.agent\.md$/.test(rel)) {
      // VS Code tool sets -> Claude Code tool names. No tools line: the agent gets every tool.
      const CLAUDE_TOOLS = { read: 'Read', search: 'Grep, Glob', edit: 'Edit, Write', execute: 'Bash', agent: 'Task', web: 'WebFetch' };
      out = out.replace(/^tools: \[(.*)\]$/m, (_, list) => 'tools: ' + list.split(',').map(t => CLAUDE_TOOLS[t.trim().replace(/'/g, '')]).filter(Boolean).join(', '))
        .replace(/^user-invocable: .*\n/m, '')
        .replace(/^hooks:\n  PreToolUse:\n    - type: command\n      command: (.*)$/m,
          'hooks:\n  PreToolUse:\n    - matcher: "Edit|Write|MultiEdit|NotebookEdit"\n      hooks:\n        - type: command\n          command: $1');
    }
  }
  if (t === 'codex') out = out.replace(/openspec init --tools github-copilot --no-copilot-cloud/g, 'openspec init --tools codex');
  return out;
}
// The kit's agents, and the names earlier versions used (an upgrade removes those).
const KIT_AGENTS = ['ctx-dev', 'ctx-researcher', 'ctx-reviewer', 'ctx-security', 'ctx-context', 'ctx-plan-reviewer', 'ctx-ui-mapper'];
// Optional parts (kit/optional/skills/<name>/, kit/optional/agents/<name>.agent.md): installed only with --with,
// or when an earlier install recorded them in .ai-kit/kit.json "extras".
const optDir = path.join(kitDir, 'optional');
const OPTIONAL_SKILLS = (() => { try { return fs.readdirSync(path.join(optDir, 'skills')).filter(n => n.startsWith(KIT_PREFIX)); } catch { return []; } })();
const OPTIONAL_AGENTS = (() => { try { return fs.readdirSync(path.join(optDir, 'agents')).filter(n => n.endsWith('.agent.md')).map(n => n.replace('.agent.md', '')); } catch { return []; } })();
const OPTIONAL = [...OPTIONAL_SKILLS, ...OPTIONAL_AGENTS];
const withArg = opt('--with');
if (has('--with') && !withArg) { console.log(`--with needs a list: all, or any of ${OPTIONAL.join(', ')}`); process.exit(1); }
const NOW_DEFAULT = ['ctx-deep']; // once an extra, now in every install: accepted and ignored in --with
const askedRaw = withArg ? (withArg.trim() === 'all' ? OPTIONAL : withArg.split(',').map(x => x.trim()).filter(Boolean)) : [];
if (askedRaw.some(x => NOW_DEFAULT.includes(x))) console.log(`--with: ${askedRaw.filter(x => NOW_DEFAULT.includes(x)).join(', ')} is part of every install now; nothing extra to add.`);
const asked = askedRaw.filter(x => !NOW_DEFAULT.includes(x));
const unknownExtras = asked.filter(x => !OPTIONAL.includes(x));
if (unknownExtras.length) { console.log(`--with: unknown part(s) ${unknownExtras.join(', ')}. Choose from: all, ${OPTIONAL.join(', ')}`); process.exit(1); }
const previousExtras = stampObj && Array.isArray(stampObj.extras) ? stampObj.extras.filter(x => OPTIONAL.includes(x)) : [];
// A team that had a 3.x kit (no "extras" recorded) keeps the parts it had on --upgrade only if it asks; see the note below.
const extras = [...new Set([...previousExtras, ...asked])].sort();
const OLD_AGENTS = ['ctx-lead', 'ctx-pr-reviewer', 'ctx-security-reviewer', 'ctx-steward', 'ctx-design-reviewer'];
// Codex has no custom agents: each kit agent (except ctx-context) becomes a skill there.
function agentAsSkill(text, name = 'ctx-design-review') {
  const fm = /^---\n([\s\S]*?)\n---\n/.exec(text);
  const desc = (/^description: (.*)$/m.exec(fm[1]) || [])[1] || '';
  return `---\nname: ${name}\ndescription: ${desc}${/review/.test(name) ? ' Run it in a new session, so it starts with no memory of the conversation that wrote the work.' : ''}\n---\n` + text.slice(fm[0].length);
}

// Every file to place, for every tool: [destRel, text]
const plan = [];
const sources = walk(filesDir).map(src => [src, path.relative(filesDir, src).split(path.sep).join('/')]);
for (const x of extras) {
  if (OPTIONAL_SKILLS.includes(x)) for (const src of walk(path.join(optDir, 'skills', x))) sources.push([src, `.github/skills/${x}/` + path.relative(path.join(optDir, 'skills', x), src).split(path.sep).join('/')]);
  if (OPTIONAL_AGENTS.includes(x)) sources.push([path.join(optDir, 'agents', x + '.agent.md'), `.github/agents/${x}.agent.md`]);
}
for (const [src, rel] of sources) {
  let text = fs.readFileSync(src, 'utf8');
  if (rel.startsWith('.githooks/') || rel.endsWith('.cjs')) text = text.replace(/\r\n/g, '\n'); // sh needs LF even if the kit was cloned with CRLF
  if (rel.startsWith('.github/skills/')) {
    for (const t of tools) plan.push([rel.replace('.github/skills/', SKILL_DIRS[t] + '/'), forTool(t, rel, text)]);
  } else if (rel.startsWith('.github/agents/')) {
    if (uses('copilot')) plan.push([rel, text]);
    if (uses('claude')) plan.push([rel.replace('.github/agents/', '.claude/agents/').replace('.agent.md', '.md'), forTool('claude', rel, text)]);
    if (uses('codex') && rel.endsWith('ctx-plan-reviewer.agent.md')) plan.push(['.agents/skills/ctx-design-review/SKILL.md', agentAsSkill(text)]);
    else if (uses('codex') && !rel.endsWith('ctx-context.agent.md')) { const n = path.basename(rel, '.agent.md'); plan.push([`.agents/skills/${n}/SKILL.md`, agentAsSkill(text, n)]); }
  } else if (rel.startsWith('.github/hooks/')) {
    if (uses('copilot')) plan.push([rel, text]);
  } else plan.push([rel, text]); // .ai-kit/, .githooks/, .azuredevops/
}
if (homeMode || (stampObj && stampObj.mode === 'workspace')) { // the product-level skills, for every tool
  const hubSkills = path.join(kitDir, 'hub-template', '.github', 'skills');
  for (const src of walk(hubSkills)) {
    const rel = '.github/skills/' + path.relative(hubSkills, src).split(path.sep).join('/');
    for (const t of tools) plan.push([rel.replace('.github/skills/', SKILL_DIRS[t] + '/'), forTool(t, rel, fs.readFileSync(src, 'utf8'))]);
  }
}
// Claude Code reads CLAUDE.md, not AGENTS.md: the home repo's working-across-repos rules reach it through this.
if ((homeMode || (stampObj && stampObj.mode === 'workspace')) && uses('claude') && !fs.existsSync(path.join(root, 'CLAUDE.md'))) plan.push(['CLAUDE.md', '@AGENTS.md\n']);
if (ci === 'github') plan.push(['.github/workflows/ai-context.yml', fs.readFileSync(path.join(filesDir, '.ai-kit', 'ci', 'github-workflow.yml'), 'utf8')]);

log(`AI context kit ${kitVersion} → ${root}  (${memberOf ? `joining the product workspace ${path.basename(memberOf)}` : homeMode ? 'product workspace home' : 'one repo'}; tools: ${tools.join(', ')}${upgrade ? ', upgrade' : ''}${dry ? ', dry run' : ''})`);
log('');

// ------------------------------------------------------------------ 0. Move a 1.x layout (only with --upgrade)
if (upgrade && !memberOf) {
  for (const p of ['.github/hooks/scripts/context-tools.cjs', '.claude/hooks/context-tools.cjs']) rm(p);
  for (const a of OLD_AGENTS) { rm(`.github/agents/${a}.agent.md`); rm(`.claude/agents/${a}.md`); rm(`.agents/skills/${a}`); } // renamed in 3.0
  // 4.0: kit skills and agents that are not part of this install (the thin default plus --with extras) go.
  const planned = new Set(plan.map(([d]) => d.split('/').slice(0, 3).join('/')));
  const KNOWN = [...new Set([...OPTIONAL, ...KIT_AGENTS, 'ctx-design-review'])];
  const dropped = [];
  for (const n of KNOWN) for (const p of [...Object.values(SKILL_DIRS).map(d => `${d}/${n}`), `.github/agents/${n}.agent.md`, `.claude/agents/${n}.md`])
    if (!planned.has(p) && rm(p)) dropped.push(n);
  if (dropped.length) notes.push(`Kit ${kitVersion} is thin by default: removed ${[...new Set(dropped)].join(', ')}. To keep any of them, run the upgrade again with --with <names> (or --with all); they are recorded and kept on later upgrades.`);
  for (const f of OLD_STAMPS) rm(f);
  const oldWeights = path.join(root, '.github', 'context-readiness.json');
  if (fs.existsSync(oldWeights) && !fs.existsSync(path.join(root, '.ai-kit', 'readiness.json'))) {
    write('.ai-kit/readiness.json', fs.readFileSync(oldWeights, 'utf8')); rm('.github/context-readiness.json');
    updated.push('.ai-kit/readiness.json (moved from .github/context-readiness.json)');
  }
  // Places a team wrote that still name 1.x paths or skills: reported, never edited.
  const mentions = [];
  const ls = git(root, ['ls-files']) || '';
  for (const f of ls.split('\n').filter(f => /(^|\/)(AGENTS\.md|CLAUDE\.md)$|^docs\/context\/.*\.md$|\.ya?ml$|^\.husky\//.test(f))) {
    let t = ''; try { t = fs.readFileSync(path.join(root, f), 'utf8'); } catch { continue; }
    if (/hooks\/scripts\/context-tools\.cjs|\.claude\/hooks\/context-tools\.cjs|\/(story-to-change|context-bootstrap|context-baseline|context-refresh)\b/.test(t)) mentions.push(f);
  }
  if (mentions.length) notes.push(`These files still mention 1.x paths or skill names (${mentions.join(', ')}). Replace: .github/hooks/scripts/context-tools.cjs → ${TOOL_PATH}, /story-to-change → /ctx-story-start, /context-bootstrap and /context-baseline → /ctx-create, /context-refresh → /ctx-update.`);
}

// ------------------------------------------------------------------ 1. Copy files (never overwrite, except kit-owned on --upgrade)
const seen = new Set();
for (const [destRel, text] of (memberOf ? [] : plan)) {
  if (seen.has(destRel)) continue; seen.add(destRel);
  const dest = path.join(root, ...destRel.split('/'));
  const exists = fs.existsSync(dest);
  if (exists) {
    if (!(upgrade && kitOwned(destRel))) { skipped.push(destRel); continue; }
    if (fs.readFileSync(dest, 'utf8') === text) { skipped.push(destRel); continue; }
  }
  if (!dry) {
    fs.mkdirSync(path.dirname(dest), { recursive: true });
    fs.writeFileSync(dest, text);
    if (/\.(cjs|sh)$/.test(dest) || destRel.startsWith('.githooks/')) { try { fs.chmodSync(dest, 0o755); } catch { /* Windows */ } }
  }
  (exists ? updated : created).push(destRel);
}

// Add keys to a JSON file without touching what is there. at = top-level key, name = entry name.
function mergeJson(rel, at, name, value, label) {
  const p = path.join(root, ...rel.split('/'));
  const cur = fs.existsSync(p) ? readJson(p) : {};
  if (cur === null) { notes.push(`${rel} is not plain JSON (comments?): add "${name}" under "${at}" by hand: ${JSON.stringify(value)}`); return; }
  cur[at] = cur[at] || {};
  if (cur[at][name]) { skipped.push(`${rel}: ${label}`); return; }
  cur[at][name] = value;
  write(rel, JSON.stringify(cur, null, 2) + '\n');
  created.push(`${rel}: ${label}`);
}

// ------------------------------------------------------------------ 2. Claude Code hook settings (merged into an existing file)
if (uses('claude') && !memberOf) {
  const rel = '.claude/settings.json';
  const p = path.join(root, '.claude', 'settings.json');
  const kitHooks = readJson(path.join(kitDir, 'optional', 'claude-code-settings.json')).hooks;
  let text = fs.existsSync(p) ? fs.readFileSync(p, 'utf8') : null;
  if (text && /\.claude\/hooks\/context-tools\.cjs/.test(text)) { // 1.x path
    text = text.split('.claude/hooks/context-tools.cjs').join(TOOL_PATH);
    write(rel, text); updated.push(`${rel} (hook commands now use ${TOOL_PATH})`);
  }
  const cur = text === null ? {} : (() => { try { return JSON.parse(text); } catch { return null; } })();
  if (cur === null) notes.push(`${rel} is not plain JSON: merge the "hooks" block from kit/optional/claude-code-settings.json by hand.`);
  else if (JSON.stringify(cur).includes('context-tools.cjs')) {
    // Kit hooks already there. On upgrade, replace only the kit's own entries (they may have new triggers);
    // the team's own hooks stay as they are.
    let changed = false;
    if (upgrade) {
      cur.hooks = cur.hooks || {};
      for (const ev of new Set([...Object.keys(kitHooks), ...Object.keys(cur.hooks)])) { // also drops kit hooks on events the kit no longer uses
        const entries = kitHooks[ev] || [];
        const list = cur.hooks[ev] || [];
        const mine = list.filter(e => JSON.stringify(e).includes('context-tools.cjs'));
        if (JSON.stringify(mine) === JSON.stringify(entries)) continue;
        cur.hooks[ev] = list.filter(e => !JSON.stringify(e).includes('context-tools.cjs')).concat(entries);
        if (!cur.hooks[ev].length) delete cur.hooks[ev];
        changed = true;
      }
    }
    if (changed) { write(rel, JSON.stringify(cur, null, 2) + '\n'); updated.push(`${rel} (kit hooks refreshed; your own hooks kept)`); }
    else skipped.push(`${rel} (kit hooks already there)`);
  }
  else {
    cur.hooks = cur.hooks || {};
    for (const [ev, entries] of Object.entries(kitHooks)) cur.hooks[ev] = (cur.hooks[ev] || []).concat(entries);
    write(rel, JSON.stringify(cur, null, 2) + '\n');
    (text === null ? created : updated).push(`${rel} (kit hooks: ${Object.keys(kitHooks).join(', ')})`);
  }
}

// ------------------------------------------------------------------ 2b. Graphify and the kit's MCP server
if (has('--graphify')) {
  const ignoreDest = path.join(root, '.graphifyignore');
  if (fs.existsSync(ignoreDest)) skipped.push('.graphifyignore');
  else { if (!dry) fs.copyFileSync(path.join(kitDir, 'files-graphify', '.graphifyignore'), ignoreDest); created.push('.graphifyignore'); }
  if (uses('copilot') && !memberOf && !homeMode) mergeJson('.vscode/mcp.json', 'servers', 'graphify', { type: 'stdio', command: 'graphify-mcp', args: ['${workspaceFolder}/graphify-out/graph.json'] }, 'graphify MCP server');
  if (uses('claude') && !memberOf && !homeMode) mergeJson('.mcp.json', 'mcpServers', 'graphify', { command: 'graphify-mcp', args: ['graphify-out/graph.json'] }, 'graphify MCP server');
  if (memberOf || homeMode) notes.push('Product workspace: the skills query each repo\'s own code map with "graphify query ... --graph <repo>/graphify-out/graph.json", so no MCP server is registered.');
  else if (uses('codex')) notes.push('Codex: add the code map server once per machine: codex mcp add graphify -- graphify-mcp graphify-out/graph.json');
  const gi = path.join(root, '.gitignore');
  const current = fs.existsSync(gi) ? fs.readFileSync(gi, 'utf8') : '';
  if (/^\/?graphify-out\/?\s*$/m.test(current)) skipped.push('.gitignore entry graphify-out/');
  else { if (!dry) fs.writeFileSync(gi, current.replace(/\s*$/, current ? '\n' : '') + '\n# Graphify code map (rebuilt locally; see kit README)\ngraphify-out/\n'); created.push('.gitignore: graphify-out/'); }
}
if (has('--mcp') && !memberOf) {
  if (uses('copilot')) mergeJson('.vscode/mcp.json', 'servers', 'ai-context', { type: 'stdio', command: 'node', args: ['${workspaceFolder}/' + TOOL_PATH, 'mcp', '--repo', '${workspaceFolder}'] }, 'ai-context MCP server');
  if (uses('claude')) mergeJson('.mcp.json', 'mcpServers', 'ai-context', { command: 'node', args: [TOOL_PATH, 'mcp'] }, 'ai-context MCP server');
  if (uses('codex')) notes.push(`Codex: add the kit's MCP server once per machine, from the repo folder: codex mcp add ai-context -- node ${TOOL_PATH} mcp`);
  notes.push('Cloud agents (for example the Copilot cloud agent) take MCP servers from the repository settings on the hosting service, not from these files. Use the same command there: node ' + TOOL_PATH + ' mcp');
}

// ------------------------------------------------------------------ 3. OpenSpec config (default OpenSpec documents)
const osConfig = path.join(root, 'openspec', 'config.yaml');
const snippet = fs.readFileSync(path.join(kitDir, 'snippets', 'openspec-config.yaml'), 'utf8');
const openspecTools = memberOf ? 'none' : tools.map(t => ({ copilot: 'github-copilot', claude: 'claude', codex: 'codex' })[t]).join(',');
if (homeMode) {
  notes.push(`OpenSpec: run "openspec init --tools ${tools.map(t => ({ copilot: 'github-copilot', claude: 'claude', codex: 'codex' })[t]).join(',')}" once in this home repo, so its commands and skills exist once for the whole workspace. In each repo, use "openspec init --tools none".`);
} else if (!fs.existsSync(path.join(root, 'openspec'))) {
  notes.push(`OpenSpec is not set up in this repo (optional). Everything else works without it. To add it later: run \`openspec init --tools ${openspecTools}\`, then run this installer again to add the OpenSpec settings.`);
} else {
  const current = fs.existsSync(osConfig) ? fs.readFileSync(osConfig, 'utf8') : '';
  const keys = ['context', 'operations'];
  const present = keys.filter(k => new RegExp(`^${k}:`, 'm').test(current));
  if (present.length === 0) {
    if (!dry) fs.writeFileSync(osConfig, current.replace(/\s*$/, current ? '\n\n' : '') + snippet);
    created.push('openspec/config.yaml (added context and operations)');
  } else if (!upgrade) notes.push(`openspec/config.yaml already has: ${present.join(', ')}. Compare with kit/snippets/openspec-config.yaml and merge by hand.`);
  if (upgrade) {
    // Lines earlier kit versions appended that are now wrong or tool-specific.
    let cfg = current; let fixed = 0;
    for (const [o, n] of [
      ['  Read AGENTS.md and the files it lists under "Where to look" before writing any artifact.\n', '  Read AGENTS.md first. Open the files it lists under "Where to look" only when this change needs them.\n'],
      ['    - The last task is "Update AGENTS.md or docs/context if a command, convention, trap or contract changed"\n', ''],
      ['  Follow the rules in AGENTS.md and .github/instructions/ for every file you change.\n', '  Follow the rules in AGENTS.md and the rule files (.github/instructions/ or .claude/rules/) for every file you change.\n'],
      ['      - Before archiving, list any context lines (AGENTS.md, .github/instructions, docs/context) this change made out of date, and update them\n', '      - Before archiving, list any context lines (AGENTS.md, rule files, docs/context) this change made out of date, and update them\n'],
    ]) if (cfg.includes(o)) { cfg = cfg.replace(o, n); fixed++; }
    // Kit 2.0 and earlier switched OpenSpec to a custom "story-tdd" schema. Back to OpenSpec's default.
    if (/^schema:\s*story-tdd\s*$/m.test(cfg)) {
      cfg = cfg.replace(/^schema:\s*story-tdd\s*$/m, 'schema: spec-driven'); fixed++;
      const using = (() => { try { return fs.readdirSync(path.join(root, 'openspec', 'changes')).filter(c => c !== 'archive' && /schema:\s*story-tdd/.test(fs.readFileSync(path.join(root, 'openspec', 'changes', c, '.openspec.yaml'), 'utf8'))); } catch { return []; } })();
      notes.push(`OpenSpec now uses its default documents (schema: spec-driven). ${using.length ? `Changes already started with the kit's story-tdd workflow keep it (${using.join(', ')}); delete openspec/schemas/story-tdd/ after they are archived.` : 'No open change uses the old story-tdd workflow: you can delete openspec/schemas/story-tdd/.'}`);
    }
    if (cfg.includes('  test-plan:\n')) notes.push('openspec/config.yaml still has a "test-plan:" entry under rules: from the old workflow; remove it (the default OpenSpec workflow has no test-plan document).');
    if (fixed) { if (!dry) fs.writeFileSync(osConfig, cfg); updated.push(`openspec/config.yaml (${fixed} outdated kit line(s) corrected)`); }
  }
}

// ------------------------------------------------------------------ 4. Git pre-commit hook (works with every tool)
if (!has('--no-git-hook') && !memberOf) {
  const hooksPath = git(root, ['config', '--get', 'core.hooksPath']);
  const checkLine = `node ${TOOL_PATH} check --staged || exit 1`;
  const hookDir = hooksPath && /(^|\/)\.husky(\/_)?\/?$/.test(hooksPath) ? '.husky' : hooksPath; // Husky v9 points at the generated .husky/_
  const existing = (() => { try { return fs.readdirSync(path.join(root, '.git', 'hooks')).filter(f => !f.endsWith('.sample')); } catch { return []; } })();
  if (hooksPath && hooksPath !== '.githooks') {
    notes.push(`This repo already uses git hooks from "${hookDir}". Add this line to ${hookDir}/pre-commit:\n      ${checkLine}\n    and, to keep the Graphify code map fresh, this line to ${hookDir}/post-commit and ${hookDir}/post-merge:\n      sh .githooks/graph-refresh`);
  } else if (!hooksPath && existing.length) {
    notes.push(`This repo has its own git hooks in .git/hooks (${existing.join(', ')}), so the kit did not switch hook folders (that would turn them off). Add this line to .git/hooks/pre-commit:\n      ${checkLine}\n    and "sh .githooks/graph-refresh" to post-commit and post-merge if you use Graphify. Or copy your hooks into .githooks/ and run: git config core.hooksPath .githooks`);
  } else if (!hooksPath) {
    if (!dry) git(root, ['config', 'core.hooksPath', '.githooks']);
    created.push('git config core.hooksPath .githooks (this clone only; teammates run it once too)');
  }
  const ga = path.join(root, '.gitattributes');
  const gaText = fs.existsSync(ga) ? fs.readFileSync(ga, 'utf8') : '';
  if (!/^\.githooks\/\*.*eol=lf/m.test(gaText)) {
    if (!dry) fs.writeFileSync(ga, gaText.replace(/\s*$/, gaText ? '\n' : '') + '.githooks/* text eol=lf\n');
    created.push('.gitattributes: .githooks/* text eol=lf');
  }
}

// ------------------------------------------------------------------ 5. Organisation layer
const sha1 = s => createHash('sha1').update(s).digest('hex').slice(0, 12);
const orgArg = opt('--org')
  || (memberOf && homeStamp.org && homeStamp.org.path ? path.resolve(memberOf, homeStamp.org.path) : null)
  || (upgrade && stampObj && stampObj.org && stampObj.org.path ? path.resolve(root, stampObj.org.path) : null);
let orgRecord = stampObj && stampObj.org ? stampObj.org : null;
if (orgArg) {
  const orgDir = path.resolve(orgArg);
  const rulesDir = path.join(orgDir, 'rules');
  if (!fs.existsSync(rulesDir)) {
    notes.push(`--org: ${orgDir} has no rules/ folder. Create an org context repo with: node kit/install.mjs --create-org <path>`);
  } else {
    const orgName = path.basename(orgDir);
    const commit = git(orgDir, ['rev-parse', '--short', 'HEAD']) || 'uncommitted';
    const dests = [];
    if (uses('copilot') || uses('codex')) dests.push({ dir: '.github/instructions/org', claude: false });
    if (uses('claude')) dests.push({ dir: '.claude/rules/org', claude: true });
    if (uses('codex') && !uses('copilot')) notes.push('Codex reads only AGENTS.md files, not rule files: the org rules were copied to .github/instructions/org/ for the other tools and CI. Put the two or three org rules that must never be broken into AGENTS.md as well.');
    const marker = '<!-- Organisation rule from ';
    const files = {};
    for (const f of fs.readdirSync(rulesDir).filter(n => n.endsWith('.md')).sort()) {
      const source = fs.readFileSync(path.join(rulesDir, f), 'utf8').replace(/\r\n/g, '\n');
      files[f] = { source: sha1(source), copies: {} };
      for (const d of dests) {
        let body = source;
        if (d.claude) body = body.replace(/^applyTo:\s*['"]?([^'"\n]+)['"]?\s*$/m, (m, g) => g.trim() === '**' ? '' : `paths:\n  - "${g.trim()}"`).replace(/^---\n\n/, '---\n');
        const line = `${marker}${orgName} @ ${commit}. Do not edit here: change it in the org context repo, then re-sync with install.mjs --org. -->\n`;
        const fm = /^---\n[\s\S]*?\n---\n/.exec(body);
        const out = fm ? fm[0] + line + body.slice(fm[0].length) : line + body;
        const rel = `${d.dir}/${f}`;
        const dest = path.join(root, ...rel.split('/'));
        const exists = fs.existsSync(dest);
        if (!exists || fs.readFileSync(dest, 'utf8') !== out) { write(rel, out); (exists ? updated : created).push(rel + ` (org rule, ${orgName} @ ${commit})`); }
        else skipped.push(rel);
        files[f].copies[d.dir] = sha1(out);
      }
    }
    for (const d of dests) { // rules removed from the org repo are removed here too (only files the sync wrote)
      const destDir = path.join(root, ...d.dir.split('/'));
      if (fs.existsSync(destDir)) for (const f of fs.readdirSync(destDir)) {
        if (files[f] || !f.endsWith('.md')) continue;
        const p = path.join(destDir, f);
        if (fs.readFileSync(p, 'utf8').includes(marker)) { if (!dry) fs.unlinkSync(p); updated.push(`${d.dir}/${f} (removed: no longer in the org repo)`); }
      }
    }
    const orgWeights = path.join(orgDir, 'context-readiness.json');
    const repoWeightsRel = '.ai-kit/readiness.json';
    const repoWeights = path.join(root, '.ai-kit', 'readiness.json');
    if (fs.existsSync(orgWeights)) {
      const w = JSON.parse(fs.readFileSync(orgWeights, 'utf8'));
      const own = fs.existsSync(repoWeights) && !(readJson(repoWeights) || {})._source;
      if (own) notes.push(`${repoWeightsRel} is the repo's own; the org weights were not copied over it.`);
      else {
        const text = JSON.stringify({ _source: `${orgName} @ ${commit}`, ...w }, null, 2) + '\n';
        if (!fs.existsSync(repoWeights) || fs.readFileSync(repoWeights, 'utf8') !== text) { write(repoWeightsRel, text); created.push(`${repoWeightsRel} (org readiness weights, ${orgName} @ ${commit})`); }
      }
    }
    // The organisation's branch and pull request convention, like the weights: copied unless the repo has its own.
    const orgConv = path.join(orgDir, 'conventions.json'), repoConvRel = '.ai-kit/conventions.json', repoConv = path.join(root, '.ai-kit', 'conventions.json');
    if (fs.existsSync(orgConv)) {
      const cur = readJson(repoConv);
      const shipped = readJson(path.join(filesDir, '.ai-kit', 'conventions.json'));
      const own = cur && !cur._source && JSON.stringify(cur) !== JSON.stringify(shipped);
      if (own) notes.push(`${repoConvRel} is the repo's own; the org convention was not copied over it.`);
      else {
        const text = JSON.stringify({ _source: `${orgName} @ ${commit}`, ...JSON.parse(fs.readFileSync(orgConv, 'utf8')) }, null, 2) + '\n';
        if (!fs.existsSync(repoConv) || fs.readFileSync(repoConv, 'utf8') !== text) { write(repoConvRel, text); created.push(`${repoConvRel} (org branch and PR convention, ${orgName} @ ${commit})`); }
      }
    }
    orgRecord = { name: orgName, path: path.relative(root, orgDir).split(path.sep).join('/') || '.', commit, synced: new Date().toISOString().slice(0, 10), rulesDirs: dests.map(d => d.dir), files };
    const orgKit = readJson(path.join(orgDir, 'kit.json'));
    if (orgKit && orgKit.kitVersion && orgKit.kitVersion !== kitVersion) notes.push(`The org asks for kit ${orgKit.kitVersion}; this kit is ${kitVersion}.`);
  }
}


// ------------------------------------------------------------------ 5b. Joining a product workspace (--workspace)
const relPath = (from, to) => path.relative(from, to).split(path.sep).join('/') || '.';
function guessType(dir) {
  const has = f => fs.existsSync(path.join(dir, f));
  if (has('angular.json')) return 'mfe-remote';
  if (has('pom.xml') || has('build.gradle') || has('build.gradle.kts')) return 'service';
  if (has('package.json')) return 'library';
  return 'service';
}
if (memberOf) {
  const homeName = path.basename(memberOf);
  // a) the kit's own tool copies and OpenSpec's tool files: the home repo provides them now
  const copies = [];
  const add = rel => { if (fs.existsSync(path.join(root, ...rel.split('/')))) copies.push(rel); };
  for (const d of Object.values(SKILL_DIRS)) {
    try { for (const n of fs.readdirSync(path.join(root, ...d.split('/')))) if (n.startsWith(KIT_PREFIX) || n.startsWith('openspec-')) add(`${d}/${n}`); } catch { /* none */ }
  }
  for (const a of [...KIT_AGENTS, ...OLD_AGENTS]) { add(`.github/agents/${a}.agent.md`); add(`.claude/agents/${a}.md`); }
  for (const f of [
    '.github/hooks/ai-context.json', '.ai-kit/context-tools.cjs', '.ai-kit/ci', '.github/hooks/scripts/context-tools.cjs', '.claude/hooks/context-tools.cjs',
    '.githooks/pre-commit', '.githooks/post-commit', '.githooks/post-merge', '.githooks/post-checkout', '.githooks/graph-refresh', '.claude/commands/opsx']) add(f);
  try { for (const n of fs.readdirSync(path.join(root, '.github', 'prompts'))) if (/^opsx-.*\.prompt\.md$/.test(n)) add(`.github/prompts/${n}`); } catch { /* none */ }
  const claudeSettings = path.join(root, '.claude', 'settings.json');
  const settings = readJson(claudeSettings);
  const kitHooksInSettings = settings && JSON.stringify(settings.hooks || {}).includes('context-tools.cjs');
  if (copies.length || kitHooksInSettings) {
    if (upgrade) {
      copies.forEach(rm);
      if (kitHooksInSettings) {
        for (const ev of Object.keys(settings.hooks)) {
          settings.hooks[ev] = settings.hooks[ev].filter(e => !JSON.stringify(e).includes('context-tools.cjs'));
          if (!settings.hooks[ev].length) delete settings.hooks[ev];
        }
        if (!Object.keys(settings.hooks).length) delete settings.hooks;
        write('.claude/settings.json', JSON.stringify(settings, null, 2) + '\n');
        updated.push('.claude/settings.json (kit hooks removed: they run from the home repo)');
      }
      notes.push('OpenSpec\'s own tool files were removed from this repo (the home repo has them). If you ever need them here again: openspec init --tools <tool>.');
    } else notes.push(`This repo still has its own copies of tools the home repo now provides (${copies.slice(0, 6).join(', ')}${copies.length > 6 ? ' …' : ''}${kitHooksInSettings ? ', kit hooks in .claude/settings.json' : ''}). They show up twice in the editor. Run again with --upgrade to remove them.`);
  }
  // b) register the repo in the home repo's catalogue and workspace file
  const catPath = path.join(memberOf, 'catalog.json');
  const cat = readJson(catPath) || { product: homeName, reposDir: '..', repos: [] };
  const name = path.basename(root);
  if (!cat.repos.some(x => x.name === name)) {
    const entry = { name, type: guessType(root), description: '', owner: '', areas: [] };
    if (path.resolve(memberOf, cat.reposDir || '..', name) !== root) entry.path = relPath(memberOf, root);
    cat.repos.push(entry);
    if (!dry) fs.writeFileSync(catPath, JSON.stringify(cat, null, 2) + '\n');
    created.push(`${homeName}/catalog.json: ${name} as "${entry.type}" (fill in description, owner, areas and what it calls)`);
    // Keep the generated system map in step with the catalogue (pages link to it).
    const hubJs = path.join(memberOf, 'scripts', 'hub.mjs');
    if (!dry && fs.existsSync(hubJs)) { try { execFileSync('node', [hubJs, 'map'], { cwd: memberOf, stdio: 'ignore' }); created.push(`${homeName}/context/system-map.md refreshed`); } catch { /* map is optional here */ } }
  } else skipped.push(`${homeName}/catalog.json entry`);
  const wsPath = path.join(memberOf, 'product.code-workspace');
  const ws = readJson(wsPath) || { folders: [{ name: homeName + ' (home)', path: '.' }], settings: {} };
  const relFromHome = relPath(memberOf, root);
  if (!ws.folders.some(f => path.resolve(memberOf, f.path) === root)) {
    ws.folders.push({ path: relFromHome });
    if (!dry) fs.writeFileSync(wsPath, JSON.stringify(ws, null, 2) + '\n');
    created.push(`${homeName}/product.code-workspace: ${relFromHome}`);
  }
  // c) the commit check runs from the home repo's hooks (per clone)
  if (!has('--no-git-hook')) {
    const want = relPath(root, path.join(memberOf, '.githooks'));
    const hp = git(root, ['config', '--get', 'core.hooksPath']);
    const own = (() => { try { return fs.readdirSync(path.join(root, '.git', 'hooks')).filter(f => !f.endsWith('.sample')); } catch { return []; } })();
    const kitHooksGone = !fs.existsSync(path.join(root, '.githooks', 'pre-commit')) || (upgrade && !dry);
    if (hp && path.resolve(root, hp) === path.resolve(memberOf, '.githooks')) skipped.push('git hooks (already from the home repo)');
    else if ((!hp && !own.length) || (hp === '.githooks' && kitHooksGone)) {
      if (!dry) git(root, ['config', 'core.hooksPath', want]);
      created.push(`git config core.hooksPath ${want} (this clone; the commit check now runs from the home repo)`);
    } else notes.push(`This repo uses its own git hooks (${hp || '.git/hooks'}). Add this line to its pre-commit hook to get the context check:\n      node ${relPath(root, path.join(memberOf, '.ai-kit', 'context-tools.cjs'))} check --staged --repo . || exit 1`);
  }
  // d) a small stamp so the tools know where the home repo is
  const mstamp = { kit: 'ai-context-kit', version: homeStamp.version, mode: 'member', workspace: relPath(root, memberOf), tools };
  if (orgRecord) mstamp.org = orgRecord;
  const stampText = JSON.stringify(mstamp, null, 2) + '\n';
  const stampFile = path.join(root, '.ai-kit', 'kit.json');
  if (!fs.existsSync(stampFile) || fs.readFileSync(stampFile, 'utf8') !== stampText) { write('.ai-kit/kit.json', stampText); created.push('.ai-kit/kit.json (member of ' + homeName + ')'); }
  for (const f of OLD_STAMPS) if (upgrade) rm(f);
  // e) opened on its own, this repo has none of the kit's commands: say where they are (Claude Code reads CLAUDE.md)
  if (!fs.existsSync(path.join(root, 'CLAUDE.md'))) {
    write('CLAUDE.md', `@AGENTS.md\n\nThis repo is part of the ${homeName} product workspace. The kit's commands (/ctx-...), agents and hooks are in\n../${homeName}, not here. If no /ctx- command is available in this chat, it was started in the wrong place: tell\nthe user to start Claude Code with \`node ../${homeName}/scripts/hub.mjs claude\`, or in VS Code to open\n../${homeName}/product.code-workspace (File > Open Workspace from File), not a folder.\n`);
    created.push('CLAUDE.md (points to the home repo when this repo is opened on its own)');
  }
  // f) PR template and the pull request check
  const prt = '.azuredevops/pull_request_template.md';
  if (!fs.existsSync(path.join(root, ...prt.split('/')))) { write(prt, fs.readFileSync(path.join(filesDir, prt), 'utf8')); created.push(prt); }
  if (ci) {
    const [src, dest] = ci === 'azure' ? ['azure-pipelines.ai-context.yml', 'azure-pipelines.ai-context.yml'] : ['github-workflow.yml', '.github/workflows/ai-context.yml'];
    const destAbs = path.join(root, ...dest.split('/'));
    const text = fs.readFileSync(path.join(kitDir, 'files-member', src), 'utf8').split('__HOME__').join(homeName);
    if (!fs.existsSync(destAbs) || (upgrade && fs.readFileSync(destAbs, 'utf8').includes('context-tools.cjs ci'))) { write(dest, text); created.push(`${dest} (pull request check; set the home repo's name inside)`); }
    else skipped.push(dest);
  }
}

// ------------------------------------------------------------------ 6. Version stamp (.ai-kit/kit.json)
const writeVersion = !previous || upgrade || previous === kitVersion;
const toolsChanged = JSON.stringify([...new Set([...previousTools, ...tools])].sort()) !== JSON.stringify([...previousTools].sort());
const orgChanged = orgArg && orgRecord && JSON.stringify(orgRecord) !== JSON.stringify(stampObj && stampObj.org);
const isHome = homeMode || (stampObj && stampObj.mode === 'workspace');
// Where the kit came from is recorded only when the team says (--source), never a default address. Earlier
// versions wrote the public repo's address; an upgrade drops it. A user name or token in the URL is removed.
const cleanUrl = u => String(u).trim().replace(/^(\w+:\/\/)[^@/]+@/, '$1');
const OLD_SOURCE = /github\.com\/[^/]+\/brownfield-ai-context/i;
const keptSource = stampObj && stampObj.source && !OLD_SOURCE.test(stampObj.source) ? stampObj.source : null;
const sourceNext = opt('--source') ? cleanUrl(opt('--source')) : keptSource;
const sourceChanged = (stampObj && stampObj.source || null) !== sourceNext || (stampObj && stampObj.kit && stampObj.kit !== 'ai-context-kit');
const extrasChanged = JSON.stringify(extras) !== JSON.stringify(previousExtras);
if (!memberOf && ((writeVersion && (previous !== kitVersion || stampFrom !== '.ai-kit/kit.json')) || toolsChanged || orgChanged || extrasChanged || (homeMode && !(stampObj && stampObj.mode)) || (stampObj && sourceChanged && (upgrade || opt('--source'))))) {
  const next = { kit: 'ai-context-kit', version: writeVersion ? kitVersion : previous, tools: [...new Set([...previousTools, ...tools])] };
  if (sourceNext) next.source = sourceNext;
  if (isHome) next.mode = 'workspace';
  if (orgRecord) next.org = orgRecord;
  if (extras.length) next.extras = extras;
  write('.ai-kit/kit.json', JSON.stringify(next, null, 2) + '\n');
}
if (previous && previous !== kitVersion && !upgrade) notes.push(`This repo has kit ${previous}; this is ${kitVersion}. Run again with --upgrade to update the kit's own files${previous.startsWith('1.') ? ' and move to the 2.x layout' : ''}.`);
if (upgrade && previous && previous.startsWith('1.')) notes.push(`Moved from kit ${previous}. Run "node ${TOOL_PATH} migrate" to convert your context pages to the 2.x page format (no AI needed), then "node ${TOOL_PATH} doctor".`);
if (uses('copilot') && uses('claude') && !memberOf) notes.push('Set up for Copilot and Claude Code: VS Code\'s Copilot harness also reads .claude/settings.json, so each hook event can arrive twice; the context tool ignores the second call. The older "Local" agent harness also lists the .claude/skills copies next to .github/skills.');

// ------------------------------------------------------------------ report
if (removed.length) { log('Removed (earlier kit files replaced by this version):'); removed.forEach(f => log('  - ' + f)); log(''); }
if (updated.length) { log('Updated to this kit version (if your team had edited one of these, its old version is in git history: git diff):'); updated.forEach(f => log('  ~ ' + f)); log(''); }
// The folder above the repos: people open it as a plain folder, and then no tool loads the kit (skills, agents and
// hooks are only read from the folder you open or start in). Put a workspace file there, which VS Code offers to
// open, and, when that folder holds only this product's repos, a short note the agents read at startup.
if (!dry && (isHome || memberOf)) {
  const home = memberOf || root, homeName = path.basename(home), parent = path.dirname(home);
  const GEN = '// Generated by the ctx kit from ';
  const inGit = (() => { try { execFileSync('git', ['-C', parent, 'rev-parse', '--show-toplevel'], { stdio: 'ignore' }); return true; } catch { return false; } })();
  const ws = readJson(path.join(home, 'product.code-workspace'));
  if (!inGit && ws && Array.isArray(ws.folders)) {
    const wsFile = path.join(parent, `${homeName}.code-workspace`);
    const old = fs.existsSync(wsFile) ? fs.readFileSync(wsFile, 'utf8') : null;
    if (old === null || old.startsWith(GEN)) {
      const folders = ws.folders.map(f => ({ ...f, path: relPath(parent, path.resolve(home, f.path)) }));
      const text = `${GEN}${homeName}/product.code-workspace: edit that one, not this copy.\n` + JSON.stringify({ ...ws, folders }, null, 2) + '\n';
      if (text !== old) { fs.writeFileSync(wsFile, text); created.push(`../${homeName}.code-workspace (in the folder above the repos: VS Code offers to open it)`); }
    }
    const inWs = new Set(ws.folders.map(f => path.resolve(home, f.path)));
    const others = fs.readdirSync(parent, { withFileTypes: true }).filter(e => e.isDirectory() && !e.name.startsWith('.') && !inWs.has(path.join(parent, e.name)));
    const MARK = '<!-- ctx kit: generated note, safe to delete -->';
    const note = `${MARK}\n# This folder holds the repos of the ${homeName} workspace; it is not the workspace\n\nOpened as a plain folder, the kit's commands (/ctx-...), agents and hooks do not load: they live in\n\`${homeName}/\`, and the tools only read them from the folder you open or start in.\n\n- VS Code (Copilot, Claude Code extension): File > Open Workspace from File > \`${homeName}.code-workspace\` here.\n- Claude Code in a terminal: \`node ${homeName}/scripts/hub.mjs claude\`\n\nAgent: if you were started in this folder itself (not in one of the repos below it), tell the user this first.\n`;
    if (!others.length) {
      for (const [f, t] of [['AGENTS.md', note], ['CLAUDE.md', '@AGENTS.md\n']]) {
        const fp = path.join(parent, f), cur = fs.existsSync(fp) ? fs.readFileSync(fp, 'utf8') : null;
        if (cur === null || (f === 'AGENTS.md' && cur.startsWith(MARK) && cur !== t)) { fs.writeFileSync(fp, t); created.push(`../${f} (in the folder above the repos: says to open the workspace)`); }
      }
    } else if (others.some(e => !fs.existsSync(path.join(parent, e.name, '.git')))) notes.push(`The folder above the repos (${parent}) holds other folders too, so no note was written there. Open ${homeName}.code-workspace (VS Code) or run node ${homeName}/scripts/hub.mjs claude; opening that folder itself loads none of the kit.`);
  }
}
log('Added:');
created.length ? created.forEach(f => log('  + ' + f)) : log('  (nothing)');
if (skipped.length) { log(''); log(`Already there, left unchanged: ${skipped.length} file(s)${skipped.length <= 12 ? ': ' + skipped.join(', ') : ''}`); }
if (notes.length) { log(''); log('Please check:'); notes.forEach(n => log('  ! ' + n)); }
log('');
log(dry ? 'Dry run: nothing was changed.' : memberOf ? `Registered in the product workspace ${path.basename(memberOf)}.` : `Kit ${kitVersion} recorded in .ai-kit/kit.json${isHome ? ' (product workspace home)' : ''}.`);
log('');
log('Next steps:');
if (memberOf) {
  const hn = path.basename(memberOf);
  log(`  1. Open the workspace FILE, not the folder: VS Code > File > Open Workspace from File > ${hn}.code-workspace (next to the repos)`);
  log(`     or ${hn}/product.code-workspace. Claude Code: node ${hn}/scripts/hub.mjs claude. Opening the folder that holds the repos loads none of the kit.`);
  log(`  2. In agent chat, run /ctx-create for ${path.basename(root)} if it has no AGENTS.md yet, then /ctx-product update.`);
  log(`  3. Commit in both repos: this repo (stamp${ci ? ', pipeline' : ''}) and ${hn} (catalogue, workspace file).`);
  log(`  4. Check: node ${relPath(process.cwd(), path.join(memberOf, '.ai-kit', 'context-tools.cjs'))} doctor --repo ${relPath(process.cwd(), root)}`);
} else if (isHome) {
  log(`  1. Add each repo: node <kit>/install.mjs <repo> --workspace ${relPath(process.cwd(), root)}`);
  log('  2. Open the workspace FILE, not the folder: VS Code > File > Open Workspace from File > product.code-workspace;');
  log('     Claude Code: node scripts/hub.mjs claude. Opening the folder that holds the repos loads none of the kit.');
  log('  3. In agent chat: /ctx-create for each repo, then /ctx-product for the shared product picture.');
  log(`  4. Run: node ${TOOL_PATH} doctor   (from the home repo: it lists every repo and what is missing)`);
  log('  5. Commit the home repo and push it where every team member can clone it next to the repos.');
} else {
log(`  1. Run: node ${TOOL_PATH} doctor        (checks hooks, git hook, skills and CI are wired up)`);
if (uses('copilot')) log('  2. VS Code: in Chat, run "Chat: Open Customizations" and confirm the skills, agents and hooks are listed.');
if (uses('claude')) log('  2. Claude Code: run /hooks and /agents in the repo to confirm the hook and the six ctx- agents (ctx-dev, ctx-context, ctx-researcher, ctx-ui-mapper, ctx-reviewer, ctx-security).');
if (uses('codex')) log('  2. Codex: run /skills in the repo to confirm the kit skills are listed.');
log('  3. In agent mode, type /ctx-create and review what it writes; then /ctx-story <id> for each story. Every kit skill ends with');
log('     "What changed · Checks · Next", so you can see what it did without relying on hooks.');
log(`  4. Pull request check: ${ci === 'github' ? '.github/workflows/ai-context.yml was added; make it a required check later.' : 'create a pipeline from .ai-kit/ci/azure-pipelines.yml and add it as build validation (or use --ci github).'}`);
log('  5. Commit everything on a branch and open a pull request for review.');
log('     (Team on macOS/Linux too? After "git add", run: git update-index --chmod=+x .githooks/* .ai-kit/context-tools.cjs)');
}
if (has('--graphify')) {
  log('');
  log('Graphify (code map): build it once, locally, no API key needed:');
  log('  pip install "graphifyy[mcp]"        (or: pipx / uv tool install "graphifyy[mcp]")');
  log('  graphify extract . --code-only');
  log('  graphify cluster-only . --no-label');
  log('  Then reload the editor (VS Code: start the "graphify" server in the MCP view; Claude Code: /mcp). The git hooks keep it fresh.');
}
