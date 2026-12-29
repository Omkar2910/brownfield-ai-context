// A plugin is active in every folder a person opens. This finds the repository of the file that is changed and hands over
// to the kit there. Where a repository does not use the kit, it says nothing.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';

function kitRepo(d) { for (;;) { if (fs.existsSync(path.join(d, '.ctx/ctx.mjs'))) return d; const up = path.dirname(d); if (up === d || fs.existsSync(path.join(d, '.git'))) return null; d = up; } }

// A folder above several repositories has no AGENTS.md of its own, so the tool does not know what the code below it is about. Inside a repository: silent.
function opened(cwd) {
  if (kitRepo(cwd)) return;
  const repos = fs.readdirSync(cwd, { withFileTypes: true }).filter((e) => e.isDirectory() && fs.existsSync(path.join(cwd, e.name, '.ctx/ctx.mjs'))).map((e) => e.name); if (!repos.length) return;
  const text = `This folder holds repositories that use the context kit: ${repos.join(', ')}. Take what the person says as being about this software, unless it clearly is not. Before you search the code yourself, start the skill that fits: ctx-story to build or change something, ctx-bug when something is wrong or slow, ctx-screen for a screen, ctx-refactor to clean up or upgrade, ctx-explain for a question, ctx-impact for what a change would break, ctx-architecture for the big picture, ctx-rules to write down business rules or to remember a rule, ctx-create-context to create or refresh the context, ctx-setup to install or update the kit. Run its commands in the folder of the repository concerned.`;
  process.stdout.write(JSON.stringify({ hookSpecificOutput: { hookEventName: 'SessionStart', additionalContext: text } }));
}

// Opened above several repositories: the ones that were looked at in the last hours.
function below(cwd) { return fs.readdirSync(cwd, { withFileTypes: true }).filter((e) => e.isDirectory()).map((e) => path.join(cwd, e.name)).filter((d) => { try { return fs.existsSync(path.join(d, '.ctx/ctx.mjs')) && Date.now() - fs.statSync(path.join(d, '.git/ctx/log.jsonl')).mtimeMs < 12 * 36e5; } catch { return false; } }); }

try {
  const input = fs.readFileSync(0, 'utf8'), i = JSON.parse(input || '{}'), cwd = i.cwd || process.cwd(), what = process.argv[2];
  if (what === 'open') {
    // After a long chat was shortened: the notes of the open work.
    const d = kitRepo(cwd); if (d && i.source === 'compact') process.stdout.write(spawnSync(process.execPath, ['.ctx/ctx.mjs', 'hook', 'compact'], { cwd: d, input, encoding: 'utf8' }).stdout || ''); else opened(cwd);
    process.exit(0);
  }
  let a = i.tool_input || i.toolArgs || {}; if (typeof a === 'string') a = JSON.parse(a); const file = a.file_path || a.filePath || a.path || '';
  // The repositories changed in this chat, so the finish check also covers one that is not the opened folder.
  const list = path.join(os.tmpdir(), `ctx-${String(i.session_id || i.sessionId || 'none').replace(/\W/g, '')}.json`), seen = fs.existsSync(list) ? JSON.parse(fs.readFileSync(list, 'utf8')) : [];
  const here = kitRepo(file ? path.dirname(path.resolve(cwd, file)) : cwd), repos = what === 'finish' ? [...new Set([here, ...seen, ...(here ? [] : below(cwd))])] : [here];
  if (what === 'edit' && here && !seen.includes(here)) fs.writeFileSync(list, JSON.stringify([...seen, here]));
  for (const d of repos) if (d && fs.existsSync(path.join(d, '.ctx/ctx.mjs'))) {
    const r = spawnSync(process.execPath, ['.ctx/ctx.mjs', 'hook', what], { cwd: d, input, encoding: 'utf8' });
    if (r.stdout) { process.stdout.write(r.stdout); break; } // one message at a time
  }
} catch { /* a hook must never stop the work */ }
