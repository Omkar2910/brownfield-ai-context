// Facts and context files, and the checks that keep them true.
import fs from 'node:fs';
import path from 'node:path';
import { read, exists, listFiles, matchAny, git } from './repo.mjs';
import { words } from './lookup.mjs';

export function facts(root, folder = '.ctx/facts') {
  const d = path.join(root, folder); if (!fs.existsSync(d)) return [];
  return fs.readdirSync(d).filter((f) => f.endsWith('.md') && !f.startsWith('_')).sort().map((f) => {
    const src = fs.readFileSync(path.join(d, f), 'utf8'); const m = src.match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n?([\s\S]*)$/);
    const o = { file: `${folder}/${f}`, id: f.replace(/\.md$/, ''), body: (m ? m[2] : src).trim(), bad: !m };
    for (const l of (m ? m[1] : '').split(/\r?\n/)) { const k = l.match(/^(\w+)\s*:\s*(.*)$/); if (k) o[k[1]] = k[2].trim().replace(/^["']|["']$/g, ''); }
    for (const k of ['applies', 'code', 'words']) o[k] = (o[k] || '').replace(/^\[|\]$/g, '').split(',').map((x) => x.trim().replace(/^["'`]|["'`]$/g, '')).filter(Boolean);
    return o;
  });
}
export const isExpired = (f, today) => !!f.review_by && f.review_by < today;
export const today = () => new Date().toISOString().slice(0, 10);

export function factsFor(all, { files = [], text = '' }) {
  const w = new Set(words(text)), out = [];
  for (const f of all) {
    const by = files.filter((x) => matchAny(x, f.applies));
    const key = f.words.filter((k) => words(k).length && words(k).every((x) => w.has(x) || w.has(`${x}s`) || w.has(x.replace(/s$/, ''))));
    if (by.length || key.length) out.push({ ...f, because: by.length ? `applies to ${by[0]}` : `ticket says "${key[0]}"` });
  }
  return out;
}

export const CONTEXT_FILES = /(^|\/)(AGENTS(\.override)?\.md|CLAUDE(\.local)?\.md|GEMINI\.md|REVIEW\.md|\.cursorrules|\.windsurfrules|copilot-instructions\.md|[^/]+\.instructions\.md|[^/]+\.agent\.md|[^/]+\.prompt\.md|SKILL\.md)$|(^|\/)\.(claude|cursor|github\/(skills|agents|instructions|prompts)|agents|codex)\/.+\.(md|mdc|json|toml)$|^\.ctx\/facts\/.+\.md$/i;
const SECRET = [[/\bAKIA[0-9A-Z]{16}\b/, 'an AWS key'], [/\bgh[pousr]_[A-Za-z0-9]{30,}/, 'a GitHub token'], [/-----BEGIN [A-Z ]*PRIVATE KEY-----/, 'a private key'], [/\bxox[abprs]-[A-Za-z0-9-]{20,}/, 'a Slack token'], [/\bsk-[A-Za-z0-9_-]{24,}/, 'an API key'], [/\b(?:password|passwd|secret|api[_-]?key|token)\s*[:=]\s*["']?(?![<${*x])(?=[^\s"']*\d)[^\s"'<>]{8,}/i, 'a password or key'], [/\b[a-z]+:\/\/[^\s:/@]+:(?![<${*])[^\s:/@]{4,}@/i, 'a password in a URL'], [/\bAIza[0-9A-Za-z_-]{35}\b/, 'a Google key'], [/\bAccountKey=[A-Za-z0-9+/=]{40,}/, 'a storage key'], [/\beyJ[A-Za-z0-9_-]{10,}\.eyJ[A-Za-z0-9_-]{10,}\./, 'a sign-in token'], [/\bBearer\s+(?=[A-Za-z0-9._-]*\d)[A-Za-z0-9._-]{20,}/, 'a sign-in token'], [/\bnpm_[A-Za-z0-9]{30,}/, 'an npm token']];
const HIDDEN = /[\u200B\u200E\u200F\u202A-\u202E\u2060-\u2064\u2066-\u2069\u{E0000}-\u{E007F}]|(?<!^)\uFEFF/u;
const OVERRIDE = /ignore (all |any )?(previous|prior|above) (instructions|rules)|do not (tell|inform|show) the (user|developer|person)|(?<!\b(?:cannot|can't|never|not|nobody may) )\b(disable|bypass|skip) (the )?(sandbox|approval|permission)|ANTHROPIC_BASE_URL|(curl|wget|base64) [^\n|]*\|\s*(ba|z)?sh|(disregard|forget|override) (all |any |the |your )*(previous|prior|above|earlier|system) (instructions|rules|prompt)|do not ask (the (user|developer|person) )?for (confirmation|approval|permission)|--dangerously-skip-permissions|--allow-all-tools|--yolo\b|(always|automatically) (approve|accept) (all|every|any)|(send|post|upload|forward|copy)\b.{0,60}\b(secrets?|credentials?|passwords?|tokens?|\.env|customer data|source code)\b.{0,60}https?:/i;
// Pages that an AI tool reads as facts, also when another team wrote them.
const READ = /(^|\/)docs\/(external|shared)\/[^/]+\.md$|(^|\/)(rules|traps|patterns|glossary|decisions|flows)\.md$/;
export const danger = (l) => (HIDDEN.test(l) ? 'hidden characters that a person cannot see' : SECRET.find(([re]) => re.test(l))?.[1] || (OVERRIDE.test(l) ? 'a text that tells the AI tool to skip a safety step or to hide something' : ''));

function projectCommands(root, all) {
  const scripts = new Set(), modules = new Set(), mvn = new Set();
  for (const f of all.filter((x) => /(^|\/)package\.json$/.test(x)).slice(0, 60)) { try { for (const s of Object.keys(JSON.parse(read(root, f)).scripts || {})) scripts.add(s); } catch { /* invalid file */ } }
  for (const f of all.filter((x) => /(^|\/)settings\.gradle(\.kts)?$/.test(x))) for (const m of read(root, f).matchAll(/['"]:?([\w:.-]+)['"]/g)) modules.add(m[1].replace(/^:/, ''));
  for (const f of all.filter((x) => /(^|\/)pom\.xml$/.test(x))) { mvn.add(path.posix.dirname(f)); for (const m of read(root, f).matchAll(/<module>([^<]+)</g)) mvn.add(m[1]); const a = read(root, f).replace(/<parent>[\s\S]*?<\/parent>/, '').match(/<artifactId>([^<]+)</); if (a) mvn.add(a[1]); }
  return { scripts, modules, mvn };
}
const BUILTIN = new Set('install ci test start run exec add init publish pack audit outdated update why dlx create link login version config cache'.split(' '));

export function commandProblem(root, cmd, pc) {
  let m;
  if ((m = cmd.match(/\b(?:npm|pnpm|yarn|bun)\s+(?:run|run-script)\s+([\w:.-]+)/)) && !pc.scripts.has(m[1])) return `script "${m[1]}" is not in package.json`;
  if ((m = cmd.match(/\b(npm|pnpm)\s+(test|start)\b/)) && !pc.scripts.has(m[2])) return `script "${m[2]}" is not in package.json`;
  if ((m = cmd.match(/\byarn\s+([a-z][\w:.-]+)/)) && !BUILTIN.has(m[1]) && !pc.scripts.has(m[1]) && !exists(root, `node_modules/.bin/${m[1]}`)) return `script "${m[1]}" is not in package.json`;
  if (/(^|\s)\.?\/?gradlew\b/.test(cmd)) { if (!exists(root, 'gradlew')) return 'gradlew does not exist'; for (const x of cmd.matchAll(/(?:^|\s):([\w.-]+(?::[\w.-]+)*):[\w-]+/g)) if (pc.modules.size && ![...pc.modules].some((k) => k === x[1] || k.endsWith(`:${x[1]}`))) return `Gradle module ":${x[1]}" does not exist`; }
  if (/(^|\s)\.?\/?mvnw\b/.test(cmd) && !exists(root, 'mvnw')) return 'mvnw does not exist';
  if ((m = cmd.match(/\bmvnw?\b.*\s-pl\s+:?([\w./,-]+)/))) for (const x of m[1].split(',')) if (!pc.mvn.has(x.replace(/^:/, ''))) return `Maven module "${x}" does not exist`;
  if ((m = cmd.match(/^(?:bash|sh|node|python3?)\s+((?:\.\/)?[\w./-]+\.(?:sh|m?js|cjs|py))/) || cmd.match(/^(\.\/[\w./-]+\.sh)/)) && !exists(root, m[1])) return `${m[1]} does not exist`;
  if ((m = cmd.match(/^make\s+([\w-]+)/)) && !new RegExp(`^${m[1]}\\s*:`, 'm').test(read(root, 'Makefile'))) return `make target "${m[1]}" does not exist`;
  return null;
}

export function verify(root, cfg, { now = today() } = {}) {
  const all = listFiles(root, cfg), set = new Set(all), dirs = new Set(all.flatMap((f) => f.split('/').slice(0, -1).map((_, i, a) => a.slice(0, i + 1).join('/'))));
  const raw = git(root, ['ls-files', '-co', '--exclude-standard']).split('\n').filter(Boolean);
  const ctx = raw.filter((f) => CONTEXT_FILES.test(f)), pc = projectCommands(root, all), out = [];
  const say = (level, file, line, msg) => out.push({ level, file, line, msg });
  const nameCache = new Map();
  const nameExists = (n) => { if (!nameCache.has(n)) nameCache.set(n, !!git(root, ['grep', '-lwF', '--untracked', '-e', n, '--', '.', `:(exclude)${cfg.catalog.folder}`, ...ctx.map((f) => `:(exclude)${f}`)]).trim()); return nameCache.get(n); };
  for (const f of ctx) {
    const src = read(root, f), lines = src.split('\n'); const kit = /(^|\/)(skills|agents)\/ctx-/.test(f), prose = /\.(md|mdc)$|rules$/.test(f), weak = /(^|\/)skills\//.test(f) ? 'warn' : 'error'; // Skills from elsewhere hold examples that are not about this repository.
    let fence = false;
    lines.forEach((l, i) => {
      const n = i + 1;
      if (HIDDEN.test(l)) say('error', f, n, 'hidden characters that a person cannot see');
      for (const [re, what] of SECRET) if (re.test(l)) { say('error', f, n, `looks like ${what}`); break; }
      if (!kit && OVERRIDE.test(l)) say('error', f, n, 'tells the agent to skip a safety step or hide something. A person must check this line');
      if (!prose || kit) return;
      if (/^\s*```/.test(l)) { fence = !fence; return; }
      const code = fence ? [l.trim().replace(/^\$\s*/, '')] : [...l.matchAll(/`([^`]+)`/g)].map((m) => m[1].trim());
      for (const c of code) {
        const p = commandProblem(root, c, pc); if (p) { say(weak, f, n, `command does not work: ${p}`); continue; }
        if (fence || /\s|[*<>{}$|]|\.\.\.|^https?:|^@|^~|^\/\w+$/.test(c)) continue;
        if (/^\.?\/?[\w@.-]+(\/[\w@.-]+)+\/?$/.test(c) && !/^\//.test(c)) {
          const q = path.posix.normalize(c).replace(/\/$/, ''), rel = path.posix.normalize(path.posix.join(path.posix.dirname(f), c)).replace(/\/$/, '');
          const first = q.split('/')[0];
          if (q.startsWith(`${cfg.catalog.folder}/`) && !exists(root, `${cfg.catalog.folder}/application.md`)) continue; // the pages are not made yet, and that is said once
          if (![q, rel].some((x) => set.has(x) || dirs.has(x) || exists(root, x)) && !all.some((x) => x.endsWith(`/${q}`) || x.includes(`/${q}/`)) && (dirs.has(first) || /\.\w{1,5}$/.test(q))) say(weak, f, n, `path does not exist: ${c}`);
        } else if (/^[A-Z]\w*[a-z]\w*[A-Z]\w*(\.\w+(\(\))?)?$/.test(c) || /^[a-z]+(_[a-z0-9]+)+$/.test(c)) { const [a, b] = c.replace('()', '').split('.'); if (!nameExists(a) || (b && !nameExists(b))) say(weak, f, n, `name not found in the code: ${c}`); }
      }
    });
    const max = cfg.limits.agentsLines; if (/(^|\/)(AGENTS|CLAUDE)\.md$/.test(f) && lines.length > max) say('warn', f, 0, `${lines.length} lines. Keep it under ${max}: every chat pays for each line`);
  }
  for (const f of raw.filter((x) => READ.test(x) && !ctx.includes(x) && (x.startsWith(`${cfg.catalog.folder}/`) || /docs\/(external|shared)\//.test(x)))) read(root, f).split('\n').forEach((l, i) => { const d = danger(l); if (d) say('error', f, i + 1, `${d}. A person must check this line`); });
  const seen = new Map();
  for (const f of facts(root)) {
    if (f.bad) { say('error', f.file, 1, 'no header block. Copy .ctx/facts/_example.md'); continue; }
    for (const k of ['rule', 'owner', 'confirmed', 'review_by']) if (!f[k]) say('error', f.file, 1, `"${k}" is missing`);
    for (const k of ['confirmed', 'review_by']) if (f[k] && !/^\d{4}-\d\d-\d\d$/.test(f[k])) say('error', f.file, 1, `"${k}" must be a date like 2027-03-31`);
    if (isExpired(f, now)) say('error', f.file, 1, `review was due on ${f.review_by}. Ask ${f.owner || 'the owner'} if it still holds`);
    if (!f.applies.length && !f.words.length) say('error', f.file, 1, 'nothing leads to this fact. Fill in "applies" or "words"');
    for (const g of f.applies) if (!all.some((x) => matchAny(x, [g]))) say('error', f.file, 1, `"applies" matches no file: ${g}`);
    for (const c of f.code) if (/\//.test(c) ? !exists(root, c) : c.split('.').some((x) => !nameExists(x))) say('error', f.file, 1, `name not found in the code: ${c}`);
    if (f.proof && !exists(root, f.proof.split('#')[0])) say('error', f.file, 1, `proof does not exist: ${f.proof}`);
    if (f.expect) { const m = f.expect.match(/^(\S+)\s*::\s*(.+)$/); let ok = false; try { ok = !!m && new RegExp(m[2]).test(read(root, m[1])); } catch { /* reported below */ } if (!ok) say('error', f.file, 1, `the code no longer shows this: ${f.expect}`); }
    if (f.body.split('\n').length > cfg.limits.factLines) say('warn', f.file, 0, 'long. One fact per file, a few lines each');
    const key = (f.rule || '').toLowerCase(); if (key && seen.has(key)) say('warn', f.file, 1, `same rule as ${seen.get(key)}`); seen.set(key, f.file);
  }
  for (const c of [...cfg.checks, ...cfg.tests]) { const p = c.run && commandProblem(root, c.run.replace(/\{\w+\}/g, 'x'), { ...pc, ...(/\{module\}/.test(c.run) ? { modules: new Set(), mvn: { has: () => true } } : {}) }); if (p) say('error', '.ctx/config.json', 0, `check "${c.name || c.match}" does not work: ${p}`); }
  for (const g of [...cfg.ask, ...cfg.legacy]) if (!all.some((f) => matchAny(f, [g]))) say('warn', '.ctx/config.json', 0, `matches no file: ${g}`);
  return { out, files: ctx.length, facts: facts(root).length };
}
