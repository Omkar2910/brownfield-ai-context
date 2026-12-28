// The words of the business and what they lead to: rules, tables, endpoints, screens and the application that owns them. People write glossary.md,
// for one application or for all in the product context. The rest is looked up, so an answer shows the rule itself and not only its number.
const list = (s) => (s || '').replace(/`/g, '').split(/[,;]/).map((x) => x.trim()).filter(Boolean);

// One row: whose word it is, its other words, the names in the code and the rules, each with its application.
export function term(e, app) {
  const owner = (e.cells.Owner || app || '').trim(), at = (x, sep) => { const m = x.match(sep); return m ? { app: m[1], name: m[2] } : { app: owner, name: x }; };
  return { e, name: e.id, owner, words: [e.id, ...list(e.cells['Other words'])], not: list(e.cells['Not the same as']), code: list(e.where).map((x) => at(x, /^([\w.-]+):\s*(\S.*)$/)).filter((x) => !/^\d/.test(x.name)), rules: list(e.cells.Rules).map((x) => at(x, /^([\w.-]+)\/(\S+)$/)) };
}
// Terms that the request names, by the term or one of its other words. The own ones first.
export function named(all, q, words, app) {
  const hit = (t) => t.words.find((w) => { const x = words(w); return x.length && x.every((y) => q.includes(y)); });
  return all.map((t) => ({ ...t, by: hit(t) })).filter((t) => t.by).sort((a, b) => (b.owner === app) - (a.owner === app) || words(b.by).length - words(a.by).length).slice(0, 6);
}
const rulesOf = (cat) => new Map(cat.rows.filter((r) => r.file === 'rules.md' && r.cells.Rule && r.cells.Id).map((r) => [`${r.app}/${r.cells.Id}`, r.cells.Rule]));

export function lines(cat, terms) {
  const text = rulesOf(cat), out = [], short = (s) => (s.length > 170 ? `${s.slice(0, 170)}...` : s), here = (x) => (x.app === cat.name ? x.name : `${x.app}: ${x.name}`), same = new Map();
  for (const t of terms) {
    const e = t.e, tables = t.code.filter((x) => cat.links.some((r) => r.section === 'Tables read by another application' && r.cells.Table === x.name)), read = [...new Set(tables.flatMap((x) => cat.links.filter((r) => r.section === 'Tables read by another application' && r.cells.Table === x.name).map((r) => r.cells['Read by'])))];
    out.push(`- ${t.name}${t.words.length > 1 ? ` (also: ${t.words.slice(1).join(', ')})` : ''}: ${e.text.replace(/([^.!?])$/, '$1.')}${t.owner && t.owner !== cat.name ? ` Belongs to **${t.owner}**.` : ''}${t.not.length ? ` NOT the same as: ${t.not.join(', ')}.` : ''}${t.code.length ? ` In the code: ${t.code.slice(0, 8).map(here).join(', ')}.` : ''}${read.length ? ` Its table is also read by ${read.join(', ')}.` : ''}${e.by ? '' : ' Not confirmed.'}`);
    for (const r of t.rules.slice(0, 8)) { const x = text.get(`${r.app}/${r.name}`); out.push(`  - rule ${r.app === cat.name ? '' : `${r.app}/`}${r.name}: ${x ? short(x) : 'its text is not on this computer, open that repository'}`); }
    for (const w of t.words) { const k = w.toLowerCase(); (same.get(k) || same.set(k, new Set()).get(k)).add(t.name); }
  }
  for (const [w, s] of same) if (s.size > 1) out.push(`- "${w}" means more than one thing here: ${[...s].join(' or ')}. Ask the person which one, unless the request says it.`);
  return out;
}

// What does not fit: rules that do not exist, rules that speak about something else, one word with two meanings that nobody told apart.
export function check(terms, cat, words) {
  const bad = [], look = [], text = rulesOf(cat), known = new Set(cat.rows.filter((r) => r.file === 'rules.md').map((r) => r.app)), by = new Map();
  for (const t of terms) {
    const own = new Set([...t.words, ...t.code.map((x) => x.name.split('.').pop())].flatMap(words));
    for (const r of t.rules) { const x = text.get(`${r.app}/${r.name}`); if (x === undefined) { if (known.has(r.app)) bad.push(`${t.name}: there is no rule ${r.name} in rules.md of ${r.app}`); continue; } if (!words(x).some((w) => own.has(w))) look.push(`${t.name}: rule ${r.name} says "${x.slice(0, 90)}". It names none of the words of the term. Is it the right rule?`); }
    for (const w of t.words) { const k = words(w).join(' '); (by.get(k) || by.set(k, []).get(k)).push(t); }
    for (const n of t.not) if (!terms.some((x) => x.name.toLowerCase() === n.toLowerCase())) look.push(`${t.name}: "Not the same as" names ${n}, which has no row`);
  }
  for (const [w, l] of by) { const n = [...new Set(l.map((t) => t.name))]; if (n.length > 1 && l.some((t) => !n.some((x) => x !== t.name && t.not.some((y) => y.toLowerCase() === x.toLowerCase())))) bad.push(`"${w}" stands for ${n.join(' and ')}: say so under "Not the same as" in each of them`); }
  return { bad: [...new Set(bad)], look: [...new Set(look)] };
}
