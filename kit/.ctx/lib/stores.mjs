// Tables without SQL: Cassandra tables made in code, and classes that are stored by Cassandra or MongoDB.
const column = (type, more = {}) => ({ type, required: false, ...more });
// The arguments of the call that starts at i, split at commas outside brackets.
function args(s, i) { let d = 0, from = i, q = false; const out = []; for (; i < s.length; i++) { const c = s[i]; if (c === '"') q = !q; if (q) continue; if ('(<['.includes(c)) d++; else if (')>]'.includes(c)) { if (!d) break; d--; } else if (c === ',' && !d) { out.push(s.slice(from, i)); from = i + 1; } } out.push(s.slice(from, i)); return out.map((x) => x.trim()); }

export function stores(main, text, ix, consts, tables) {
  const files = main.filter((f) => /\.(java|kt)$/.test(f)), cls = (f) => (ix.files[f]?.decl || [])[0], name = (e, f) => (e && /^["\w.]+$/.test(e) ? consts.resolve(e, cls(f)) : null);
  const make = (n, f, kind) => (tables[n.toLowerCase()] ||= { file: f, cols: {}, pk: [], fk: [], uq: [], store: kind });
  const typeText = (e, f) => e.replace(/(?:\w+\.)*(?:DataType|DataTypes)\.(\w+)\(\)/g, '$1').replace(/(?:\w+\.)*(?:DataType|DataTypes)\.(\w+)\(/g, '$1(').replace(/(?:SchemaBuilder\.)?(?:frozen|udt)\(\s*([\w.]+|"[^"]*")\s*\)/g, (m, n) => name(n, f) || n).replace(/\(/g, '<').replace(/\)/g, '>');
  for (const f of files.filter((x) => /SchemaBuilder/.test(text(x)))) {
    const s = text(f);
    for (const m of s.matchAll(/\bcreate(Table|Type)\s*\(/g)) {
      const a = args(s, m.index + m[0].length), n = name(a.at(-1), f); if (!n) continue;
      const t = make(n, f, m[1] === 'Type' ? 'type' : 'Cassandra'), body = s.slice(m.index, s.indexOf(';', m.index));
      for (const c of body.matchAll(/\.(addPartitionKey|withPartitionKey|addClusteringColumn|withClusteringColumn|addStaticColumn|withStaticColumn|addColumn|withColumn|addUDT(?:List|Set|Map)?Column)\s*\(/g)) {
        const [k, ...v] = args(body, c.index + c[0].length), col = name(k, f); if (!col) continue; const kind = c[1].match(/UDT(List|Set|Map)/)?.[1], ty = v.map((x) => typeText(x, f)).join(', ');
        t.cols[col.toLowerCase()] = column(kind ? `${kind.toLowerCase()}<${ty}>` : ty); if (/Partition|Clustering/.test(c[1])) t.pk.push(col.toLowerCase());
      }
    }
  }
  for (const f of files) {
    const s = text(f), cass = /(com\.datastax|org\.springframework\.data\.cassandra)[\w.]*\.(Table|UDT|Entity|UserDefinedType|mapping\.annotations\.\w+|\*)/.test(s), mongo = /org\.springframework\.data\.mongodb|dev\.morphia/.test(s); if (!cass && !mongo) continue;
    const m = s.match(cass ? /@(Table|UDT|UserDefinedType|Entity|CqlName)\b\s*(?:\(((?:[^()"]|"[^"]*")*)\))?/ : /@(Document|Entity)\b\s*(?:\(((?:[^()"]|"[^"]*")*)\))?/); if (!m || !cls(f)) continue;
    const e = (m[2] || '').match(/\b(?:name|value|collection)\s*=\s*([\w."]+)/)?.[1] || ((m[2] || '').includes('=') ? '' : (m[2] || '').trim()), n = (name(e, f) || cls(f).replace(/([a-z\d])([A-Z])/g, '$1_$2')).toLowerCase();
    const known = !!tables[n] && Object.keys(tables[n].cols).length > 0, t = make(n, f, mongo ? 'MongoDB' : /UDT|UserDefined/.test(m[1]) ? 'type' : 'Cassandra'); if (!known) t.fromCode = true; t.entity = cls(f); t.entityFile = f;
    for (const x of s.matchAll(/((?:@[\w.]+(?:\((?:[^()]|\([^()]*\))*\))?\s*)*)(?:private|protected)\s+(?:final\s+)?([\w<>., ?]+?)\s+(\w+)\s*[;=]/g)) {
      if (/@Transient\b/.test(x[1]) || /\bstatic\b/.test(x[2])) continue; const an = x[1].match(/@(?:Column|Field|PrimaryKeyColumn|CqlName)\s*\(\s*(?:[^)]*?\b(?:name|value)\s*=\s*)?([\w."]+)/)?.[1], c = (name(an, f) || x[3]).toLowerCase();
      if (t.cols[c]) t.cols[c].field = x[3]; else if (!known) { t.cols[c] = column(x[2].trim(), { field: x[3], required: /@NotNull/.test(x[1]) }); if (/@(PartitionKey|ClusteringColumn|PrimaryKey\w*|Id|MongoId)\b/.test(x[1])) t.pk.push(c); }
    }
  }
  // Entity Framework keeps the whole current model in one file next to the migrations.
  for (const f of main.filter((x) => /ModelSnapshot\.cs$/.test(x))) {
    const s = text(f), blocks = [...s.replace(/\r/g, '').matchAll(/^( *)modelBuilder\.Entity\("([^"]+)",[\s\S]*?\n\1 {4}\}\);/gm)].map((m) => [m[0], m[2]]), byType = new Map(), short = (n) => n.split('.').pop();
    for (const m of blocks) { const tn = m[0].match(/\bb\.ToTable\("([^"]+)"/)?.[1]; if (tn) byType.set(m[1], tn.toLowerCase()); }
    for (const m of blocks) {
      const n = byType.get(m[1]); if (!n) continue; const t = make(n, f, ''), col = (p) => (t.map?.[p] || p).toLowerCase(); t.entity = short(m[1]); t.entityFile = main.find((x) => x.endsWith(`/${short(m[1])}.cs`)) || f; t.map ||= {}; const own = m[0].split(/b\.OwnsOne\(/)[0];
      for (const p of own.matchAll(/b\.Property<([^>]+(?:<[^>]+>)?)>\("(\w+)"\)([^;]*);/g)) { const c = p[3].match(/HasColumnName\("([^"]+)"/)?.[1] || p[2]; t.map[p[2]] = c; t.cols[c.toLowerCase()] = column(p[3].match(/HasColumnType\("([^"]+)"/)?.[1] || p[1], { required: /IsRequired\(\)/.test(p[3]) || /^(int|long|short|byte|bool|decimal|double|float|char|Guid|Date\w+|Time\w+)$/.test(p[1]), field: p[2] }); }
      const list = (x) => [...x.matchAll(/"(\w+)"/g)].map((y) => col(y[1])); const pk = own.match(/b\.HasKey\(([^)]*)\)/); if (pk) t.pk = list(pk[1]);
      for (const u of own.matchAll(/b\.HasIndex\(([^)]*)\)([^;]*);/g)) if (/IsUnique/.test(u[2])) t.uq.push({ id: '', cols: list(u[1]) });
      for (const r of own.matchAll(/b\.HasOne\("([^"]+)"[^;]*?\.HasForeignKey\(([^)]*)\)/g)) if (byType.has(r[1])) t.fk.push({ id: '', cols: list(r[2].replace(/"[\w.]+\.\w+",?/, '')), to: byType.get(r[1]) });
      delete t.map.x;
    }
  }
  for (const t of Object.values(tables)) delete t.map;
  // A column whose type is another table or type in this repository.
  for (const [n, t] of Object.entries(tables)) if (t.store) for (const [c, v] of Object.entries(t.cols)) for (const w of v.type.match(/\w+/g) || []) { const to = Object.keys(tables).find((x) => x !== n && (x === w.toLowerCase() || tables[x].entity === w) && tables[x].store); if (to && !t.fk.some((k) => k.to === to && k.cols[0] === c)) t.fk.push({ id: '', cols: [c], to, holds: true }); }
}
