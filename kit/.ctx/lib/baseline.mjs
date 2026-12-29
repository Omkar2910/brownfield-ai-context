// Was this check already failing before the change? Runs the same command on a private copy of the starting commit.
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path';
import { git, run, stateDir, readJson, writeJson } from './repo.mjs';

const OUTPUT = /(^|\/)(build|dist|target|out|bin|obj|coverage|\.gradle|\.angular|\.next|\.git)\/$/;
export const clean = (s) => s.replace(/\x1b\[[0-9;]*m/g, '');
const PROBLEM = /\b(error|errors|failed|failure|exception|warning)\b|^\s*(FAIL|✕|●|✖|×|not ok)\b|^\s*[●✕✖×]/i;
// Line numbers and durations move, so they are left out of the comparison.
const key = (l, root) => l.split(root).join('').replace(/\d+/g, '#').trim();
export const problems = (out) => clean(out).split('\n').filter((l) => PROBLEM.test(l));

// The copy shares installed packages with the real folder and is removed afterwards.
export function copyOf(root, base, fn) {
  const d = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'ctx-base-')), path.basename(root));
  try {
    // A repository of its own that borrows the objects. Some build plugins cannot read a linked worktree.
    const at = (n) => path.resolve(root, git(root, ['rev-parse', '--git-path', n]).trim()); let own = false;
    try { git(os.tmpdir(), ['init', '-q', d], { must: true }); fs.writeFileSync(path.join(d, '.git/objects/info/alternates'), `${at('objects')}\n`); if (fs.existsSync(at('shallow'))) fs.copyFileSync(at('shallow'), path.join(d, '.git/shallow')); git(d, ['checkout', '-q', '--detach', base], { must: true }); own = true; } catch { fs.rmSync(d, { recursive: true, force: true }); }
    if (!own) git(root, ['worktree', 'add', '--detach', '-f', d, base], { must: true });
    for (const f of git(root, ['ls-files', '-o', '-i', '--exclude-standard', '--directory', '-z']).split('\0').filter(Boolean)) {
      if (OUTPUT.test(f)) continue;
      const from = path.join(root, f), to = path.join(d, f); if (fs.existsSync(to.replace(/\/$/, ''))) continue;
      fs.mkdirSync(path.dirname(to), { recursive: true });
      if (f.endsWith('/') || fs.lstatSync(from).isSymbolicLink()) fs.symlinkSync(fs.realpathSync(from), to.replace(/\/$/, ''), 'junction');
      else if (fs.statSync(from).size < 1e6) fs.copyFileSync(from, to);
    }
    return fn(d);
  } finally {
    git(root, ['worktree', 'remove', '--force', d]); fs.rmSync(path.dirname(d), { recursive: true, force: true }); git(root, ['worktree', 'prune']);
  }
}

// Returns the problem lines that are new. null means: no proof that the failure is old, so it counts as new.
export function newProblems(root, base, cmd, out, added, timeout) {
  const mine = problems(out); if (!mine.length) return null;
  const file = path.join(stateDir(root), 'baseline.json'), cache = readJson(file, {}) || {}; let before = cache[`${base} ${cmd}`];
  if (!before) {
    const known = cmd.split(' ').filter((w) => !added.includes(w.replace(/^'|'$/g, ''))).join(' ');
    try { before = copyOf(root, base, (d) => { const r = run(d, known, timeout); return { code: r.code, lines: problems(r.out).map((l) => key(l, d)) }; }); } catch { return null; }
    writeJson(file, { ...Object.fromEntries(Object.entries(cache).slice(-20)), [`${base} ${cmd}`]: before });
  }
  if (before.code === 0) return null;
  const left = new Map(); for (const l of before.lines) left.set(l, (left.get(l) || 0) + 1);
  return mine.filter((l) => { const k = key(l, root), n = left.get(k) || 0; if (n) left.set(k, n - 1); return !n; });
}
