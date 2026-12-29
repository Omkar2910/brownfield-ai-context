// GraphQL: what can be asked for according to the schema files, and the methods that answer. A second way to the same data beside the endpoints.
const ROOTS = ['Query', 'Mutation', 'Subscription'], low = (s) => s.replace(/^[A-Z]/, (c) => c.toLowerCase()), one = (s) => s.replace(/\s+/g, ' ').trim();
const clean = (s) => s.replace(/"""[\s\S]*?"""/g, '').replace(/#.*$/gm, '').replace(/"(?:\\.|[^"\\\n])*"/g, '""');

// Types of a schema file with their fields: [kind, name, [[field, takes, returns]]].
export function readSchema(src) {
  const s = clean(src), out = [], root = new Map(); for (const m of (s.match(/\bschema\b[^{]*\{([^}]*)\}/) || [, ''])[1].matchAll(/(query|mutation|subscription)\s*:\s*(\w+)/g)) root.set(m[2], m[1][0].toUpperCase() + m[1].slice(1));
  for (const m of s.matchAll(/(?:^|\n)\s*(?:extend\s+)?(type|input|interface|enum)\s+(\w+)[^{}]*\{([^}]*)\}/g)) {
    const fields = m[1] === 'enum' ? (m[3].match(/\b[A-Za-z_]\w*/g) || []).map((n) => [n, '', '']) : [...m[3].matchAll(/(\w+)\s*(?:\(([^)]*)\))?\s*:\s*(\[?\[?\w+!?\]?!?\]?!?)/g)].map((f) => [f[1], one((f[2] || '').replace(/,/g, ' ')).replace(/\s+(?=\w+\s*:)/g, ', '), f[3]]);
    out.push([m[1], root.get(m[2]) || m[2], fields]);
  }
  return out;
}

// Methods that answer a field: [type, field, line].
export function answers(src, f) {
  const out = [], l = src.split('\n');
  const next = (i) => { for (let k = i; k < Math.min(l.length, i + 12); k++) { const m = l[k].replace(/@\w+(?:\((?:[^()]|\([^()]*\))*\))?/g, '').match(/(\w+)\s*(?:<[^>]*>)?\(/); if (m && !/^\s*[@)*/]/.test(l[k].replace(/^\s*@\w+(?:\((?:[^()]|\([^()]*\))*\))?\s*(?=\w)/, ''))) return m[1]; } return ''; };
  // A name in quotes, or a constant such as MUTATION.CreateOrder or DgsConstants.QUERY_TYPE.
  const name = (a, k) => { const m = a.match(new RegExp(`\\b(?:${k})\\s*[=:]\\s*(?:"([^"]+)"|'([^']+)'|([\\w.]+))`)); if (!m) return ''; if (m[1] || m[2]) return m[1] || m[2]; const p = m[3].split('.').filter((x) => !/^(TYPE_NAME|DgsConstants)$/.test(x)); return p.at(-1); };
  const typed = (t) => ROOTS.find((r) => r.toLowerCase() === t.replace(/_TYPE$/, '').toLowerCase()) || t;
  if (/\.(java|kt)$/.test(f)) {
    if (!/Dgs|graphql/i.test(src)) return out; const over = (src.match(/@SchemaMapping\s*\(([^)]*)\)\s*(?:@\w+(?:\([^)]*\))?\s*)*(?:public\s+)?(?:final\s+)?class/) || [, ''])[1];
    l.forEach((x, i) => {
      const m = x.match(/^\s*@(DgsQuery|DgsMutation|DgsSubscription|DgsData|QueryMapping|MutationMapping|SubscriptionMapping|SchemaMapping|BatchMapping|GraphQLQuery|GraphQLMutation)\b(.*)$/); if (!m) return;
      let a = m[2], k = i; while ((a.match(/\(/g) || []).length > (a.match(/\)/g) || []).length && k + 1 < l.length) a += ` ${l[++k].trim()}`; a = a.match(/^\s*\(((?:[^()]|\([^()]*\))*)\)/)?.[1] || ''; if (/\bclass\b/.test(l.slice(k + 1, k + 4).join(' ').split('(')[0])) return;
      const fn = next(k + 1) || next(k), kind = ROOTS.find((r) => m[1].includes(r)), type = kind || typed(name(a, 'parentType|typeName') || name(a, 'typeName') || name(a, 'parentType') || name(over, 'typeName') || (l.slice(k + 1, k + 6).join(' ').match(/\(\s*(?:final\s+)?(?:List<)?([A-Z]\w+)/) || [])[1] || '');
      const field = name(a, 'field') || name(a, 'name') || (/^\s*"/.test(a) ? a.match(/"([^"]+)"/)[1] : '') || fn; if (type && field) out.push([type, /[a-z]/.test(field) ? low(field) : field, i + 1, fn]);
    });
    // Resolver classes that only carry an interface: each public method is a field.
    const r = src.match(/\bGraphQL(Query|Mutation|Subscription)Resolver\b[^;{]*\{/); if (r) l.forEach((x, i) => { const m = x.match(/^\s*public\s+(?!class|static)[\w<>.,\s[\]?]+\s(\w+)\s*\(/); if (m) out.push([r[1], m[1], i + 1, m[1]]); });
  } else if (/\.[cm]?[jt]s$/.test(f) && /@Resolver\b/.test(src)) l.forEach((x, i) => { const m = x.match(/^\s*@(Query|Mutation|Subscription|ResolveField|FieldResolver)\s*\((.*)$/); if (!m) return; const fn = next(i + 1), of = (src.match(/@Resolver\s*\(\s*(?:\(?\w*\)?\s*=>\s*)?(\w+)/) || [])[1]; const type = ROOTS.includes(m[1]) ? m[1] : of; if (fn && type) out.push([type, name(m[2], 'name') || (m[2].match(/^\s*['"](\w+)['"]/) || [])[1] || fn, i + 1, fn]); });
  return out;
}

// All fields that can be asked for, each with the method that answers, and the types behind them.
export function graphql(main, code, text, access) {
  const files = main.filter((f) => /\.(graphqls|graphql|gqls|gql)$/i.test(f)), rows = new Map(), types = [], got = code.flatMap((f) => answers(text(f), f).map(([t, n, line, fn]) => ({ t, n, f, line, fn }))), names = new Map();
  for (const f of files) for (const [kind, t, fields] of readSchema(text(f))) { names.set(t.toLowerCase(), t); if (ROOTS.includes(t)) for (const [n, a, r] of fields) rows.set(`${t}.${n}`, { field: `${t}.${n}`, takes: a, returns: r, access: '', by: '', file: '', schema: f }); else if (fields.length) types.push([t, fields.map(([n, , r]) => (r ? `${n}: ${r}` : n)).join(', '), f, kind]); }
  for (const x of got) { const t = names.get(x.t.toLowerCase()) || x.t, k = `${t}.${x.n}`, r = rows.get(k) || rows.set(k, { field: k, takes: '', returns: '', schema: '' }).get(k); Object.assign(r, { by: x.fn, file: x.f, access: access(text(x.f), x.line, x.f) }); }
  return { fields: [...rows.values()], types, files, answered: got.length };
}
