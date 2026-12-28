// What a screen is built from: the parts that exist already, the names for colours and sizes, and the screens that are good to copy.
import path from 'node:path';
import { isTest } from './repo.mjs';

const B = path.posix, uniq = (a) => [...new Set(a)], few = (l, n) => (l.length > n ? `${l.slice(0, n).join(', ')} and ${l.length - n} more` : l.join(', '));
const count = (l) => { const m = new Map(); for (const x of l) m.set(x, (m.get(x) || 0) + 1); return [...m].sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1)); };
const near = (f) => `${B.basename(f).startsWith(`${B.basename(B.dirname(f))}.`) ? B.basename(B.dirname(B.dirname(f))) : B.basename(B.dirname(f))}/${B.basename(f).replace(/\.(component|[jt]sx?|vue|html|cshtml)(?=\.|$)/g, '').replace(/\.\w+$/, (m) => (/^\.(ts|js|tsx|jsx)$/.test(m) ? '' : m))}`, STUB = /(^|\/|[-.])(stubs?|mocks?|testing|stories)([-./]|$)/i;
const LIB = [[/^(mat|cdk)-/, 'Angular Material'], [/^td-/, 'Covalent'], [/^p-/, 'PrimeNG'], [/^nz-/, 'Ant Design'], [/^ngb-/, 'Bootstrap'], [/^kendo-/, 'Kendo UI'], [/^ion-/, 'Ionic'], [/^fa-/, 'Font Awesome'], [/^clr-/, 'Clarity']];
const STYLE = /\.(s?css|less|sass)$/, WEB = /\.(html|[jt]sx|vue|svelte|cshtml)$/;

export function looks(o, text) {
  const web = o.main.filter((f) => WEB.test(f)); if (!web.length || !(o.screens.length || o.ix.comp?.size)) return null;
  return { ...parts(o, text, web), ...style(o, text, web) };
}

// ---------- parts ----------
function parts(o, text, web) {
  const used = (f) => [...(o.ix.usedBy.get(f) || [])].filter((u) => !isTest(u) && !/\.module\.\w+$/.test(u) && u.replace(/\.\w+$/, '') !== f.replace(/\.\w+$/, '')), name = (u) => u.replace(/\.\w+$/, '');
  const own = [...o.ix.comp || []].filter(([, f]) => !isTest(f) && !STUB.test(f)).map(([tag, f]) => { const by = uniq(used(f).map(name)), far = by.filter((u) => B.dirname(u) !== B.dirname(f)); return { tag, f, n: far.length, by }; }).filter((x) => x.n >= 2).sort((a, b) => b.n - a.n || (a.tag < b.tag ? -1 : 1));
  const list = own.slice(0, 80).map((x) => [x.tag, x.n, ...ports(piece(text(x.f), x.tag), x.tag), few(x.by.map(near), 2), x.f]);
  // Parts of a library: tags that no file here makes.
  const known = new Set((o.ix.comp || new Map()).keys()), tags = count(web.flatMap((f) => { const s = text(f), im = new Map([...s.matchAll(/import\s+(?:(\w+)\s*,?\s*)?(?:\{([^}]*)\})?\s*from\s*['"]([^'".][^'"]*)['"]/g)].flatMap((m) => [m[1], ...(m[2] || '').split(',').map((x) => x.trim().split(/\s+as\s+/).pop())].filter(Boolean).map((n) => [n, m[3]]))); return uniq([...s.matchAll(/<([a-z]\w*-[\w-]+|[A-Z]\w*)\b/g)].map((m) => m[1])).filter((t) => !known.has(t) && !/^ng-(template|container|content)$/.test(t) && (/\.html$|\.vue$|\.cshtml$/.test(f) ? /-/.test(t) : im.has(t))).map((t) => (im.has(t) ? `${t}\0${im.get(t)}` : `${t}\0`)); }));
  return { own: list, more: own.length - list.length, foreign: tags.filter(([, n]) => n >= 3).slice(0, 40).map(([t, n]) => { const [a, b] = t.split('\0'); return [a, b || LIB.find(([re]) => re.test(a))?.[1] || '', n]; }), copy: examples(o, text, own) };
}
// One file can hold several components.
function piece(s, tag) { const i = s.search(new RegExp(`['"[]${tag}['"\\]]`)), k = s.indexOf('@Component(', i + 1), d = s.indexOf('@Directive(', i + 1), e = [k, d].filter((x) => x > 0).sort((a, b) => a - b)[0]; return /-|^[a-z]/.test(tag) && i >= 0 && e ? s.slice(i, e) : i > 0 && /-|^[a-z]/.test(tag) ? s.slice(i) : s; }
// What goes in and what comes out.
function ports(s, tag) {
  const ins = [...s.matchAll(/@Input\(\s*(?:['"](\w+)['"])?[^)]*\)\s*(?:set\s+|public\s+|readonly\s+)*(\w+)\??!?\s*(?::\s*([^;=\n(]+))?/g)].map((m) => `${m[1] || m[2]}${m[3] ? `: ${m[3].trim()}` : ''}`).concat([...s.matchAll(/\b(\w+)\s*=\s*(?:input|model)(?:\.required)?(?:<([^;(]+)>)?\(/g)].map((m) => `${m[1]}${m[2] ? `: ${m[2]}` : ''}`));
  const outs = [...s.matchAll(/@Output\(\s*(?:['"](\w+)['"])?[^)]*\)\s*(?:public\s+|readonly\s+)*(\w+)/g)].map((m) => m[1] || m[2]).concat([...s.matchAll(/\b(\w+)\s*=\s*output(?:<[^;(]+>)?\(/g)].map((m) => m[1]));
  if (!ins.length && /[A-Z]/.test(tag[0])) {
    const type = s.match(new RegExp(`(?:function\\s+${tag}|const\\s+${tag}\\s*(?::\\s*[\\w.]+<(\\w+)>)?)[^{]*?\\(\\s*(?:\\{([^}]*)\\})?[^)]*?(?::\\s*(\\w+))?\\s*\\)`)), n = type && (type[1] || type[3]), body = n && s.match(new RegExp(`(?:interface|type)\\s+${n}\\b[^{]*\\{([\\s\\S]*?)\\n\\}`))?.[1];
    if (body) for (const m of body.matchAll(/^\s*(\w+)\??\s*:\s*([^;\n]+)/gm)) (/^on[A-Z]/.test(m[1]) ? outs : ins).push(/^on[A-Z]/.test(m[1]) ? m[1] : `${m[1]}: ${m[2].replace(/[;,]$/, '').trim()}`); else if (type?.[2]) for (const x of type[2].split(',').map((y) => y.trim().split(/[:=\s]/)[0]).filter((y) => /^\w+$/.test(y))) (/^on[A-Z]/.test(x) ? outs : ins).push(x);
  }
  return [few(ins, 10), few(outs, 8)];
}
// For each kind of screen the one that uses most of the shared parts: the nearest thing to a good example.
const FORMS = [['list', /<table\b|mat-table|<[\w-]*(?:table|grid)\b|<(?:DataGrid|Table|DataTable)\b/i, /list|search|overview|index|table/i], ['detail', /./, /detail|view|profile/i], ['form', /\[formGroup\]|<form\b|<Formik\b|useForm\(|<Form\b/, /form|create|edit|new/i], ['dialog', /mat-dialog|MatDialogRef|<Dialog\b|<Modal\b|modal-body/i, /dialog|modal/i], ['chart', /<canvas\b|<[\w-]*chart\b/i, /chart|dashboard/i]];
function examples(o, text, own) {
  const out = [], tags = own.slice(0, 80).map((x) => x.tag);
  const seen = uniq([...o.screens.map((x) => x.file), ...(o.ix.comp || new Map()).values()].filter((f) => f && !isTest(f) && !STUB.test(f))).map((f) => { const files = [f, ...[...(o.ix.uses.get(f) || [])].filter((u) => /\.html$/.test(u))], s = files.map(text).join('\n'); return { f, at: files.at(-1), s, n: tags.filter((t) => new RegExp(`<${t}\\b|\\b${t}\\b`).test(s)).length, len: s.length }; });
  for (const [what, re, name] of FORMS) { const by = (x) => x.n + (name.test(B.basename(x.f)) ? 6 : 0), l = seen.filter((x) => re.test(x.s) && x.len < 40_000 && (what !== 'detail' || name.test(B.basename(x.f)))).sort((a, b) => by(b) - by(a) || a.len - b.len); for (const x of l.slice(0, 2)) out.push([what, near(x.f), few(tags.filter((t) => new RegExp(`<${t}\\b`).test(x.s)), 8), x.at]); }
  return out;
}

// ---------- colours, sizes, fonts ----------
const COLOUR = /#(?:[0-9a-f]{8}|[0-9a-f]{6}|[0-9a-f]{3,4})\b|\b(?:rgba?|hsla?)\([^()]*\)/gi, LIBS = [['Angular Material', /^@angular\/material$/], ['Bootstrap', /^(bootstrap|ngx-bootstrap|react-bootstrap|@ng-bootstrap\/)/], ['Tailwind CSS', /^tailwindcss$/], ['Material UI', /^@(?:mui|material-ui)\//], ['Ant Design', /^(antd|ng-zorro-antd)$/], ['PrimeNG or PrimeReact', /^prime(ng|react|vue)$/], ['Covalent', /^@covalent\//], ['styled-components', /^styled-components$/], ['Emotion', /^@emotion\//], ['Chakra UI', /^@chakra-ui\//], ['Kendo UI', /kendo/], ['Radix', /^@radix-ui\//], ['Font Awesome', /fortawesome|font-?awesome/]];
const plain = (c) => { const x = c.toLowerCase().replace(/\s+/g, ''); return /^#[0-9a-f]{3}$/.test(x) ? `#${[...x.slice(1)].map((y) => y + y).join('')}` : x; };
function style(o, text, web) {
  const sheets = o.main.filter((f) => (STYLE.test(f) || /tailwind\.config\.\w+$|(^|\/)theme\w*\.[jt]s$/.test(f)) && !/\.min\.css$|(^|\/)(vendor|assets\/lib)\//.test(f)), names = new Map();
  for (const f of sheets) {
    const s = text(f).replace(/\/\*[\s\S]*?\*\//g, ''), add = (n, v) => { v = v.replace(/\s*!default\s*/, '').trim(); if (v.length < 90 && !/^\(/.test(v)) (names.get(n) || names.set(n, { values: [], f }).get(n)).values.push(v); };
    if (STYLE.test(f)) for (const m of s.matchAll(/(?:^|[;{\n])\s*(--[\w-]+|[$@](?!media|import|include|use|mixin|function|if|else|each|for|return|extend|font|key|charset|supports|layer|tailwind|apply)[\w-]+)\s*:\s*([^;{}\n]+)/g)) add(m[1], m[2]);
    else for (const m of s.matchAll(/['"]?([\w-]+)['"]?\s*:\s*['"](#[0-9a-fA-F]{3,8}|rgba?\([^'"]*\)|var\([^'"]*\))['"]/g)) add(m[1], m[2]);
  }
  const all = uniq([...sheets, ...web, ...o.code.filter((f) => /\.[jt]sx?$/.test(f))]), body = all.map((f) => text(f)).join('\n'), uses = new Map(); for (const m of body.matchAll(/--[\w-]+|[$@][\w-]+/g)) uses.set(m[0], (uses.get(m[0]) || 0) + 1);
  const rows = [...names].map(([n, x]) => [n, few(uniq(x.values), 3), Math.max(0, (uses.get(n) || x.values.length) - x.values.length), x.f]).sort((a, b) => b[2] - a[2] || (a[0] < b[0] ? -1 : 1));
  const byValue = new Map(); for (const [n, x] of names) for (const v of x.values) if (plain(v).match(/^(#|rgb|hsl)/) && !byValue.has(plain(v))) byValue.set(plain(v), n);
  const fixed = new Map(); for (const f of [...sheets.filter((x) => STYLE.test(x)), ...web]) for (const l of text(f).split('\n')) { if (/^\s*(--|[$@][\w-]+\s*:)/.test(l) || l.length > 2000) continue; for (const c of l.match(COLOUR) || []) { const k = plain(c), x = fixed.get(k) || fixed.set(k, { n: 0, f: new Map() }).get(k); x.n++; x.f.set(f, (x.f.get(f) || 0) + 1); } }
  const loose = [...fixed].map(([c, x]) => [c, x.n, byValue.get(c) || '', [...x.f].sort((a, b) => b[1] - a[1])[0][0]]).sort((a, b) => b[1] - a[1]);
  const css = sheets.filter((f) => STYLE.test(f)).map(text).join('\n');
  return {
    libs: LIBS.map(([n, re]) => [n, o.libs.find((l) => re.test(l[0]))]).filter((x) => x[1]).map(([n, l]) => [n, l[1], l[2]]), names: rows.slice(0, 90), moreNames: rows.length - Math.min(90, rows.length),
    twice: loose.filter((x) => x[2]).slice(0, 25), loose: loose.filter((x) => !x[2] && x[1] >= 3).slice(0, 15).map(([c, n, , f]) => [c, n, f]), fixed: loose.reduce((a, x) => a + x[1], 0),
    widths: count([...css.matchAll(/@media[^{]*?\(\s*((?:min|max)-width)\s*:\s*([^)]+)\)/g)].map((m) => `${m[1]}: ${m[2].trim()}`)).slice(0, 10), fonts: count([...css.matchAll(/font-family\s*:\s*([^;}\n]+)/g)].map((m) => m[1].trim())).slice(0, 6),
    spacing: count([...css.matchAll(/\b(?:margin|padding|gap)(?:-\w+)?\s*:\s*([^;}\n]+)/g)].flatMap((m) => m[1].match(/\b\d*\.?\d+(?:px|rem|em)\b/g) || [])).slice(0, 8),
  };
}
