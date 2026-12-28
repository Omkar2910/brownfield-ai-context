// Small answers for daily work: names of branches and pull requests, last changes of files, the newest migration, files that are large and change often.
import { git, isCode, isTest, read } from './repo.mjs';

// The names of the standard form. A team can write its own into `names` in .ctx/config.json.
export const STANDARD = {
  feature: { branch: 'feature/{id}-{words}', title: 'feat: {id} {text}' },
  bug: { branch: 'bugfix/{id}-{words}', title: 'fix: {id} {text}' },
  hotfix: { branch: 'hotfix/{id}-{words}', title: 'hotfix: {id} {text}' },
  maint: { branch: 'maint/{id}-{words}', title: 'maint: {id} {text}' },
};
export const kindOf = (k = '') => (/^hotfix/i.test(k) ? 'hotfix' : /^(bug|fix)/i.test(k) ? 'bug' : /^(refactor|upgrade|security|maint|daily|chore|clean|docs?$|test)/i.test(k) ? 'maint' : 'feature');
const forms = (cfg) => (cfg.names === 'standard' || cfg.names === true ? STANDARD : cfg.names && typeof cfg.names === 'object' ? cfg.names : null);
const ID = /(?:^|[\s#(\[])((?:[A-Z][A-Z0-9]+-|AB#)?\d{2,})\b/;

export function names(cfg, kind, text = '') {
  const f = forms(cfg)?.[kindOf(kind)]; if (!f) return null;
  const t = text.trim().split('\n')[0], id = t.match(ID)?.[1] || '', rest = (id ? t.replace(id, '') : t).replace(/^[\s#:()\[\]-]+/, '').replace(/^(user story|story|bug|task)\s*:?\s*/i, '').trim();
  const words = rest.toLowerCase().normalize('NFKD').replace(/[^\w\s-]/g, '').trim().split(/[\s_-]+/).slice(0, 6).join('-');
  const fill = (s) => (s || '').replace('{id}', id).replace('{words}', words).replace('{text}', rest).replace(/\/-+/g, '/').replace(/ {2,}/g, ' ').replace(/-+$/, '').trim();
  return { branch: fill(f.branch), title: fill(f.title), start: (f.branch || '').split('{')[0] };
}
// Said once at the end, never a reason to stop.
export function branchNote(root, cfg, kind) {
  const n = names(cfg, kind), b = git(root, ['branch', '--show-current']).trim(); if (!n?.start || !b || b.startsWith(n.start)) return '';
  return `The branch is called ${b}. In this team, a branch for this kind of work starts with ${n.start}`;
}

export function lastChanges(root, files, max = 6) {
  const seen = new Set(), out = []; if (!files.length) return out;
  for (const l of git(root, ['log', '-n', '40', '--no-merges', '--date=short', '--format=%x01%h %ad %s', '--name-only', '--', ...files]).split('\x01').filter(Boolean)) {
    const [head, ...f] = l.trim().split('\n').filter(Boolean); if (seen.has(head)) continue; seen.add(head);
    out.push(`- ${head.slice(0, 120)}  (${f.slice(0, 3).map((x) => x.split('/').pop()).join(', ')}${f.length > 3 ? ` and ${f.length - 3} more` : ''})`); if (out.length === max) break;
  }
  return out;
}

// V10 comes after V9, which a sorted list of files gets wrong.
export function newestMigration(all) {
  const by = new Map();
  for (const f of all) { const m = !isTest(f) && f.match(/^(.*\/)?V(\d+(?:[._]\d+)*)__[^/]*\.(sql|java|kt)$/); if (!m) continue; const v = m[2].split(/[._]/).map(Number), c = by.get(m[1] || ''); if (!c || v.reduce((a, x, i) => a || x - (c.v[i] || 0), 0) > 0) by.set(m[1] || '', { v, f }); }
  return [...by.values()].map((x) => x.f);
}

// A file that is large and changes every week costs more than one that nobody touches.
// The last year before the newest commit, so that an application at rest also gets an answer.
export function hot(root, all, max = 15) {
  const last = git(root, ['log', '-1', '--format=%cI']).trim(); if (!last) return []; const since = new Date(Date.parse(last) - 365 * 864e5).toISOString();
  const n = new Map(); for (const f of git(root, ['log', `--since=${since}`, '--no-merges', '--format=', '--name-only']).split('\n').filter(Boolean)) n.set(f, (n.get(f) || 0) + 1);
  const tests = all.filter(isTest).map((f) => read(root, f)).join('\n');
  return all.filter((f) => n.get(f) && isCode(f) && !isTest(f)).map((f) => { const lines = read(root, f).split('\n').length, name = f.split('/').pop().replace(/\.\w+$/, ''); return { f, lines, n: n.get(f), score: lines * n.get(f), test: tests.includes(name) }; }).filter((x) => x.lines > 150 || x.n > 5).sort((a, b) => b.score - a.score).slice(0, max);
}
