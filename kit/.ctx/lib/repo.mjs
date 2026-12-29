// Git and file helpers. No dependencies.
import { execFileSync, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { fileURLToPath } from 'node:url';

export function git(cwd, args, opts = {}) {
  try {
    return execFileSync('git', args, {
      cwd, encoding: 'utf8', maxBuffer: 1 << 29, stdio: ['ignore', 'pipe', 'ignore'], ...opts,
    });
  } catch (e) {
    if (opts.must) throw new Error(`git ${args[0]} failed in ${cwd}`);
    return '';
  }
}

export function findRoot(cwd = process.cwd()) {
  const r = git(cwd, ['rev-parse', '--show-toplevel']).trim(), own = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
  // Started from a folder above the repositories: node customer/.ctx/ctx.mjs means the repository customer.
  if (!fs.existsSync(path.join(r || cwd, '.ctx/ctx.mjs')) && path.basename(path.dirname(path.dirname(fileURLToPath(import.meta.url)))) === '.ctx' && !path.relative(cwd, own).startsWith('..') && fs.existsSync(path.join(own, '.git'))) return own;
  if (!r) throw new Error('Not inside a Git repository.');
  return r;
}

// Private, uncommitted state lives inside .git, so nothing has to be ignored.
export function stateDir(root) {
  const d = path.join(git(root, ['rev-parse', '--absolute-git-dir'], { must: true }).trim(), 'ctx');
  fs.mkdirSync(d, { recursive: true });
  return d;
}
export const readJson = (f, dflt = null) => {
  try { return JSON.parse(fs.readFileSync(f, 'utf8')); } catch { return dflt; }
};
export function writeJson(f, v) {
  fs.mkdirSync(path.dirname(f), { recursive: true });
  const t = `${f}.${process.pid}.tmp`;
  fs.writeFileSync(t, JSON.stringify(v));
  fs.renameSync(t, f);
}
export const read = (root, f) => { try { return fs.readFileSync(path.join(root, f), 'utf8'); } catch { return ''; } };
// Folders with samples and test data are not the application. A Java package may have such a name: org.springframework.samples.
export const isAside = (f) => /(^|\/)(component-test|e2e|test-?data|fixtures|samples?|examples?|\.mvn|src\/site)\//i.test(f.replace(/(^|\/)src\/main\/(java|kotlin|scala|groovy)\/.*\//, '$1src/main/'));
export const exists = (root, f) => fs.existsSync(path.join(root, f));

export const DEFAULT_CONFIG = {
  baseBranch: '', checks: [], tests: [], ask: [], legacy: [], ignore: [], names: '', plans: '',
  slowTests: ['**/{e2e,playwright,cypress}/**', '**/integration-{test,tests}/**', '**/integrationTest/**', '**/*IT.{java,kt}'],
  application: { name: '', id: '', purpose: '', owner: '', criticality: '', lifecycle: '' },
  product: { repo: '', branch: '', folder: '', applications: [] },
  catalog: { folder: 'docs/catalog', events: [], reports: [], access: [], schema: [] },
  limits: { agentsLines: 100, factLines: 25, historyCommits: 3000 },
};
export function loadConfig(root) {
  const f = path.join(root, '.ctx/config.json');
  if (!fs.existsSync(f)) return structuredClone(DEFAULT_CONFIG);
  let c;
  try { c = JSON.parse(fs.readFileSync(f, 'utf8')); } catch (e) { throw new Error(`.ctx/config.json is not valid JSON: ${e.message}`); }
  return { ...DEFAULT_CONFIG, ...c, application: { ...DEFAULT_CONFIG.application, ...c.application }, product: { ...DEFAULT_CONFIG.product, ...c.product }, catalog: { ...DEFAULT_CONFIG.catalog, ...c.catalog }, limits: { ...DEFAULT_CONFIG.limits, ...c.limits } };
}

export const BINARY = /\.(png|jpe?g|gif|ico|svg|webp|bmp|cur|mov|mp4|webm|mp3|wav|woff2?|ttf|otf|eot|pdf|zip|gz|jar|class|map|lock|xlsx?|docx?|pptx?|p12|jks|keystore|min\.js|min\.css|snap)$|(^|\/)(package-lock\.json|yarn\.lock|pnpm-lock\.yaml)$/i;
export const SKIP = /(^|\/)(node_modules|dist|build|target|out|vendor|\.git|\.gradle|coverage|__pycache__|\.ctx)\//i;
export function listFiles(root, cfg) {
  const out = git(root, ['ls-files', '-co', '--exclude-standard', '-z']).split('\0').filter(Boolean);
  const ig = (cfg?.ignore || []).map(globRe);
  const l = [...new Set(out)], docs = generatedDocs(l), own = `${cfg?.catalog?.folder || 'docs/catalog'}/`;
  return l.filter((f) => !SKIP.test(f) && !BINARY.test(f) && !ig.some((r) => r.test(f)) && !(docs.length && isGenerated(f, docs, own)));
}
// A folder that Compodoc, Javadoc, TypeDoc or Doxygen wrote. It repeats the code, so it is not read. Texts and contracts that people keep beside it are.
export const generatedDocs = (l) => [...new Set(l.map((f) => f.match(/^(.+\/)(?:js\/(?:compodoc|menu-wc)\.js|element-list|package-list|allclasses(?:-index|-frame|-noframe)?\.html|doxygen\.css|assets\/(?:typedoc-github-style\.css|navigation\.js))$/)?.[1]).filter(Boolean))];
export const isGenerated = (f, docs, own = 'docs/catalog/') => docs.some((d) => f.startsWith(d)) && !f.startsWith(own) && !/\.(md|adoc|rst|ya?ml|raml)$/i.test(f);

export const globRe = (g) => new RegExp(`^${globSrc(g)}$`);
function globSrc(g) {
  let s = '';
  for (let i = 0; i < g.length; i++) {
    const c = g[i];
    if (c === '*') {
      if (g[i + 1] === '*') { i++; if (g[i + 1] === '/') { i++; s += '(?:.*/)?'; } else s += '.*'; } else s += '[^/]*';
    } else if (c === '?') s += '[^/]';
    else if (c === '{') { const e = g.indexOf('}', i); if (e < 0) { s += '\\{'; } else { s += `(?:${g.slice(i + 1, e).split(',').map(globSrc).join('|')})`; i = e; } }
    else s += esc(c);
  }
  return s;
}
export const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
export const matchAny = (f, globs) => (globs || []).some((g) => globRe(g).test(f));

// Class names are compared with their capitals, because Visit, Credit and Latest are no tests. What lies in src/main is the application, whatever its name.
export const isTest = (f) => { const main = f.search(/(^|\/)src\/main\//), p = main < 0 ? f : f.slice(0, main + 1); return /\.(spec|test)\.[cm]?[jt]sx?$/i.test(f) || /(^|\/)(test|tests|__tests__|spec|e2e|integration-tests?)\/|\.(spec|test)\.[cm]?[jt]sx?$|(^|\/)test_[^/]+\.py$|_test\.(py|go)$/i.test(p) || (main < 0 && /(Tests?|TestCase|IT|ITCase|Spec)\.(java|kt|cs|scala)$/.test(p)); };
export const isCode = (f) => /\.(java|kt|kts|scala|cs|ts|tsx|js|jsx|mjs|cjs|vue|svelte|py|go|rb|php|html|cshtml|sql)$/i.test(f);

// The source with its comments as blanks, so that lines and positions stay. What somebody commented out does nothing.
export function noComments(s) {
  if (!s.includes('//') && !s.includes('/*')) return s; const out = []; let from = 0, i = 0; const n = s.length;
  const blank = (a, b) => { out.push(s.slice(from, a), s.slice(a, b).replace(/[^\r\n]/g, ' ')); from = i = b; };
  while (i < n) {
    const c = s[i];
    if (c === '"' && s.startsWith('"""', i)) { const e = s.indexOf('"""', i + 3); i = e < 0 ? n : e + 3; continue; }
    if (c === '"' || c === "'" || c === '`') { let k = i + 1; while (k < n && s[k] !== c && (c === '`' || s[k] !== '\n')) k += s[k] === '\\' ? 2 : 1; i = k + 1; continue; }
    // "://" and "\\//" stand in an address or a pattern.
    if (c === '/' && s[i + 1] === '/' && s[i - 1] !== '\\' && s[i - 1] !== ':') { const e = s.indexOf('\n', i); blank(i, e < 0 ? n : e); continue; }
    if (c === '/' && s[i + 1] === '*' && s[i - 1] !== '\\') { const e = s.indexOf('*/', i + 2); blank(i, e < 0 ? n : e + 2); continue; }
    i++;
  }
  out.push(s.slice(from)); return out.join('');
}
export const COMMENTED = /\.(java|kt|kts|scala|cs|[cm]?[jt]sx?)$/;

// The branch the work started from. Falls back to HEAD when nothing better is known.
export function baseCommit(root, cfg, state) {
  if (state?.base && git(root, ['cat-file', '-t', state.base]).trim() === 'commit') return state.base;
  const names = [cfg.baseBranch, 'origin/HEAD', 'origin/main', 'origin/master', 'origin/develop', 'main', 'master', 'develop'].filter(Boolean);
  for (const n of names) for (const ref of cfg.baseBranch === n ? [`origin/${n}`, n] : [n]) {
    const m = git(root, ['merge-base', 'HEAD', ref]).trim();
    if (m) return m;
  }
  return git(root, ['rev-parse', 'HEAD']).trim();
}

// Files changed since base, committed or not.
export function changedFiles(root, base) {
  const m = new Map();
  for (const l of git(root, ['diff', '--no-renames', '--name-status', '-z', base]).split('\0').reduce((a, x, i, all) => (i % 2 ? a : [...a, [x, all[i + 1]]]), [])) if (l[1]) m.set(l[1], l[0][0]);
  for (const f of git(root, ['ls-files', '-o', '--exclude-standard', '-z']).split('\0').filter(Boolean)) m.set(f, 'A');
  return m;
}

// Identity of the working files: the same content gives the same id, committed or not.
export function treeId(root) {
  const idx = git(root, ['rev-parse', '--git-path', 'index']).trim();
  const src = path.isAbsolute(idx) ? idx : path.join(root, idx);
  const tmp = path.join(os.tmpdir(), `ctx-index-${process.pid}`);
  try {
    if (fs.existsSync(src)) {
      fs.copyFileSync(src, tmp);
      // Keep the old time on the copy. Git compares it with file times to notice edits made in the same moment.
      const t = Math.floor(fs.statSync(src).mtimeMs / 1000); fs.utimesSync(tmp, t, t);
    }
    const env = { ...process.env, GIT_INDEX_FILE: tmp };
    execFileSync('git', ['add', '-A'], { cwd: root, env, stdio: 'ignore' });
    return execFileSync('git', ['write-tree'], { cwd: root, env, encoding: 'utf8' }).trim();
  } finally { fs.rmSync(tmp, { force: true }); fs.rmSync(`${tmp}.lock`, { force: true }); }
}

export function run(root, cmd, timeoutSec = 3600) {
  const t = Date.now();
  const r = spawnSync(cmd, { cwd: root, shell: true, encoding: 'utf8', maxBuffer: 1 << 29, timeout: timeoutSec * 1000, env: { ...process.env, CI: process.env.CI || 'true' } });
  return { code: r.status ?? 1, out: `${r.stdout || ''}${r.stderr || ''}${r.error ? `\n${r.error.message}` : ''}`, ms: Date.now() - t };
}
