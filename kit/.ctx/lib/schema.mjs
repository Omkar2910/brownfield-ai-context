// The database as it is after all migrations: SQL files, Liquibase XML, and JPA classes where no migration creates the table.
import { stores } from './stores.mjs';
import path from 'node:path';
import { entityXml, isEntityXml, csv, isExport, queries } from './declared.mjs';

// Backups, sample data and old scripts often create the same tables again in another form. They only count when nothing else creates tables.
const ASIDE = /(^|[/_-])(samples?|demos?|examples?|backups?|bk|old|archived?|deprecated|legacy)([/_.-]|$)/i, MAKES = /create\s+table|<createTable/i;
const natural = (a, b) => path.posix.basename(a).localeCompare(path.posix.basename(b), 'en', { numeric: true }) || (a < b ? -1 : 1);
const name = (s) => s.replace(/["`[\]]/g, '').split('.').pop().toLowerCase(), cols = (s) => s.replace(/["`[\]\s]/g, '').replace(/\(\d+\)/g, '').toLowerCase().split(',');
const table = (file) => ({ cols: {}, pk: [], fk: [], uq: [], file });

function cut(s, sep) { // splits on a character that is not inside quotes or brackets
  const out = []; let d = 0, q = '', b = '';
  for (const c of s) { if (q) { if (c === q) q = ''; } else if (c === "'" || c === '"' || c === '`') q = c; else if (c === '(') d++; else if (c === ')') d--; if (c === sep && !q && d <= 0) { out.push(b); b = ''; } else b += c; }
  out.push(b); return out;
}
function part(t, q) {
  let a; q = q.trim().replace(/\s+/g, ' ');
  if ((a = q.match(/^(?:CONSTRAINT \S+ )?PRIMARY KEY[^(]*\(([^)]*)\)/i))) t.pk = cols(a[1]);
  else if ((a = q.match(/^(?:CONSTRAINT (\S+) )?FOREIGN KEY ?[^(]*\(([^)]*)\) REFERENCES (\S+?) ?(?:\(([^)]*)\)|$| ON)/i))) t.fk.push({ id: name(a[1] || ''), cols: cols(a[2]), to: name(a[3]) });
  else if ((a = q.match(/^(?:CONSTRAINT (\S+) )?UNIQUE (?:KEY |INDEX )?(?:\S+ )?\(([^)]*)\)/i))) t.uq.push({ id: name(a[1] || ''), cols: cols(a[2]) });
  else if (/^(CONSTRAINT\b|CHECK ?\(|(?:KEY|INDEX|FULLTEXT)\b[^(]*\((?!\d+[,)])|EXCLUDE\b|PERIOD FOR\b)/i.test(q)) return true;
  else if ((a = q.match(/^(["`[]?\w+["`\]]?) (\w+(?: (?:varying|precision))?(?: ?\([^)]*\))?(?: (?:with|without) time zone)?)(.*)$/i))) {
    const c = name(a[1]), rest = a[3]; t.cols[c] = { type: a[2].toLowerCase(), required: /NOT NULL|PRIMARY KEY/i.test(rest) };
    const note = rest.match(/COMMENT '([^']*)'/i); if (note) t.cols[c].note = note[1]; if (/PRIMARY KEY/i.test(rest)) t.pk = [c]; if (/\bUNIQUE\b/i.test(rest)) t.uq.push({ id: '', cols: [c] });
    const r = rest.match(/REFERENCES (\S+?) ?(?:\(|$| ON)/i); if (r) t.fk.push({ id: '', cols: [c], to: name(r[1]) });
  } else return false;
  return true;
}

// Procedures, functions, triggers and views hold logic that the application code does not show: which tables they read and write.
const NOTABLE = /^(select|dual|set|values|only|lateral|unnest|new|old|inserted|deleted|the|table|a|an)$/;
function routines(s, f, out) {
  const start = /^[ \t]*CREATE\s+(?:OR\s+(?:REPLACE|ALTER)\s+)?(?:DEFINER\s*=\s*\S+\s+|(?:NON)?EDITIONABLE\s+)?(?:(MATERIALIZED\s+VIEW|VIEW|PROCEDURE|PROC|FUNCTION|TRIGGER|PACKAGE\s+BODY|PACKAGE))\s+(?:IF\s+NOT\s+EXISTS\s+)?([\w."`[\]]+)/gim, cuts = []; let m;
  while ((m = start.exec(s))) {
    const kind = m[1].toLowerCase().replace(/\s+/g, ' ').replace(/^proc$/, 'procedure'), rest = s.slice(m.index + m[0].length), tag = rest.match(/\bAS\s+(\$\w*\$)/i), nextAt = rest.search(/^[ \t]*(?:CREATE\s|DELIMITER\b|GO\s*$|\/\s*$)/im), room = nextAt < 0 ? rest : rest.slice(0, nextAt); let len;
    if (tag) { const a = rest.indexOf(tag[1]), b = rest.indexOf(tag[1], a + tag[1].length); const e = rest.indexOf(';', b); len = b < 0 ? room.length : e < 0 ? rest.length : e + 1; } else if (/view/.test(kind) || !/\bBEGIN\b/i.test(room)) { const e = room.indexOf(';'); len = e < 0 ? room.length : e + 1; } else { let e = 0; for (const x of room.matchAll(/^[ \t]*END\b.*$/gim)) e = x.index + x[0].length; len = e || room.length; }
    const body = rest.slice(0, len).replace(/'(?:[^']|'')*'/g, "''"), ctes = new Set([...body.matchAll(/(?:\bWITH(?:\s+RECURSIVE)?|,)\s+(\w+)\s*(?:\([^)]*\)\s*)?AS\s*\(/gi)].map((x) => name(x[1]))), pick = (re) => [...new Set([...body.matchAll(re)].map((x) => name(x[1])).filter((x) => x && !ctes.has(x) && !NOTABLE.test(x) && !/^[#@:]/.test(x)))].sort();
    const n = name(m[2]), writes = pick(/\b(?:INSERT\s+INTO|MERGE\s+INTO|DELETE\s+FROM|(?<!FOR\s)(?<!OR\s)(?<!BEFORE\s)(?<!AFTER\s)(?<!ON\s)UPDATE)\s+(?:ONLY\s+)?([\w."`[\]]+)/gi), o = { name: n, kind, on: kind === 'trigger' ? name(body.match(/\bON\s+([\w."`[\]]+)/i)?.[1] || '') : '', reads: pick(/\b(?:(?<!DELETE\s)FROM|JOIN)\s+([\w."`[\]]+)(?!\s*\()/gi), writes, calls: pick(/\b(?:CALL|EXEC(?:UTE)?(?:\s+(?:PROCEDURE|FUNCTION))?|PERFORM)\s+([\w."`[\]]+)/gi), file: f };
    const at = out.findIndex((x) => x.name === n && x.kind === kind); if (at >= 0) out[at] = o; else out.push(o); cuts.push([m.index, m.index + m[0].length + len]); start.lastIndex = m.index + m[0].length + len;
  }
  return cuts.reverse().reduce((t, [a, b]) => `${t.slice(0, a)};${t.slice(b)}`, s).replace(/^[ \t]*(DELIMITER\b.*|GO\s*|\/\s*)$/gim, ';').replace(/^\s*(\$\$|\/\/)\s*$/gm, '');
}

function sql(s, f, tables, seeds, procs) {
  let bad = 0; s = routines(s.replace(/\/\*[\s\S]*?\*\//g, ' ').replace(/--.*$/gm, ''), f, procs);
  for (const st of cut(s, ';')) {
    let m; const q = st.trim(); if (!q) continue;
    if ((m = q.match(/^CREATE (?:TEMP\w* )?TABLE\s+(?:IF NOT EXISTS\s+)?([\w."`[\]]+)\s*\(([\s\S]*)\)[^)]*$/i))) { const t = table(f); for (const p of cut(m[2], ',')) if (p.trim() && !part(t, p)) bad++; tables[name(m[1])] = t; }
    else if ((m = q.match(/^ALTER TABLE\s+(?:ONLY\s+|IF EXISTS\s+)*([\w."`[\]]+)\s+([\s\S]*)$/i))) {
      const t = tables[name(m[1])]; if (!t) { bad++; continue; } if (f !== t.file && t.changed?.at(-1) !== f) (t.changed ||= []).push(f);
      for (let p of cut(m[2], ',')) {
        p = p.trim().replace(/\s+/g, ' '); let a;
        if ((a = p.match(/^ADD (?:COLUMN )?(?:IF NOT EXISTS )?(.*)$/i)) && part(t, a[1].replace(/^\((.*)\)$/, '$1').replace(/ (?:AFTER|FIRST)\b.*$/i, '')));
        else if ((a = p.match(/^DROP (?:CONSTRAINT|FOREIGN KEY|INDEX|KEY) (?:IF EXISTS )?(\S+)/i))) { const id = name(a[1]); t.fk = t.fk.filter((x) => x.id !== id); t.uq = t.uq.filter((x) => x.id !== id); }
        else if ((a = p.match(/^DROP PRIMARY KEY/i))) t.pk = [];
        else if ((a = p.match(/^DROP (?:COLUMN )?(?:IF EXISTS )?(\S+)/i))) delete t.cols[name(a[1])];
        else if ((a = p.match(/^RENAME TO (\S+)/i))) { tables[name(a[1])] = t; delete tables[name(m[1])]; }
        else if ((a = p.match(/^RENAME (?:COLUMN )?(\S+) TO (\S+)/i))) rename(t, name(a[1]), name(a[2]));
        else if ((a = p.match(/^CHANGE (?:COLUMN )?(\S+) (.*)/i))) { rename(t, name(a[1]), name(a[2].split(' ')[0])); part(t, a[2]); }
        else if ((a = p.match(/^MODIFY (?:COLUMN )?(.*)/i))) part(t, a[1]);
        else if ((a = p.match(/^ALTER (?:COLUMN )?(\S+) (?:SET DATA )?TYPE (.*?)(?: USING.*)?$/i))) { if (t.cols[name(a[1])]) t.cols[name(a[1])].type = a[2].toLowerCase(); }
        else if ((a = p.match(/^ALTER (?:COLUMN )?(\S+) (SET|DROP) NOT NULL/i))) { if (t.cols[name(a[1])]) t.cols[name(a[1])].required = /set/i.test(a[2]); }
        else if (!/^(ALTER|OWNER|ENABLE|DISABLE|VALIDATE|AUTO_INCREMENT|ENGINE|CONVERT|DEFAULT|SET)\b/i.test(p)) bad++;
      }
    } else if ((m = q.match(/^INSERT\s+(?:IGNORE\s+)?INTO\s+([\w."`[\]]+)\s*\(([^)]*)\)\s*VALUES\s*([\s\S]*)/i))) { for (const v of m[3].matchAll(/\(((?:'(?:[^']|'')*'|[^()'])*)\)/g)) seeds.push([name(m[1]), cols(m[2]).join(', '), v[1].trim().slice(0, 160), f]); }
    else if ((m = q.match(/^DROP TABLE\s+(?:IF EXISTS\s+)?([\w."`[\]]+)/i))) delete tables[name(m[1])];
    else if ((m = q.match(/^COMMENT ON COLUMN\s+([\w."`]+)\.(\w+)\s+IS\s+'((?:[^']|'')*)'/i))) { const c = tables[name(m[1])]?.cols[m[2].toLowerCase()]; if (c) c.note = m[3]; }
    else if ((m = q.match(/^CREATE UNIQUE INDEX\s+(?:IF NOT EXISTS\s+)?(\S+)\s+ON\s+(\S+?)\s*\(([^)]*)\)/i))) tables[name(m[2])]?.uq.push({ id: name(m[1]), cols: cols(m[3]) });
  }
  return bad;
}
function rename(t, a, b) { if (!t.cols[a]) return; t.cols = Object.fromEntries(Object.entries(t.cols).map(([k, v]) => [k === a ? b : k, v])); for (const x of [t.pk, ...t.fk.map((k) => k.cols), ...t.uq.map((k) => k.cols)]) { const i = x.indexOf(a); if (i >= 0) x[i] = b; } }

function liquibase(s, f, tables) {
  const at = (tag, k) => (tag.match(new RegExp(`\\b${k}="([^"]*)"`)) || [])[1], low = (x) => (x || '').toLowerCase();
  const column = (t, tag, inner) => { const c = low(at(tag, 'name')); if (!c) return; t.cols[c] = { type: low(at(tag, 'type')), required: /nullable="false"/.test(inner), note: at(tag, 'remarks') }; if (/primaryKey="true"/.test(inner)) t.pk.push(c); if (/unique="true"/.test(inner)) t.uq.push({ id: '', cols: [c] }); const r = inner.match(/references="(\w+)/); if (r) t.fk.push({ id: low(at(inner, 'foreignKeyName')), cols: [c], to: low(r[1]) }); };
  const colsIn = (t, x) => { for (const m of x.matchAll(/<column\b([^>]*?)(?:\/>|>([\s\S]*?)<\/column>)/g)) column(t, m[1], m[2] || ''); };
  s = s.replace(/<!--[\s\S]*?-->/g, '').replace(/<rollback>[\s\S]*?<\/rollback>/g, '');
  for (const m of s.matchAll(/<(createTable|addColumn)\b([^>]*)>([\s\S]*?)<\/\1>|<(\w+)\b([^>]*?)\/>/g)) {
    const op = m[1] || m[4], a = m[2] || m[5], n = low(at(a, 'tableName')); let t = tables[n];
    if (op === 'createTable') { t = tables[n] = table(f); colsIn(t, m[3]); } else if (op === 'dropTable') delete tables[n]; else if (op === 'renameTable') { const o = low(at(a, 'oldTableName')); if (tables[o]) { tables[low(at(a, 'newTableName'))] = tables[o]; delete tables[o]; } }
    else if (op === 'addForeignKeyConstraint') tables[low(at(a, 'baseTableName'))]?.fk.push({ id: low(at(a, 'constraintName')), cols: cols(at(a, 'baseColumnNames') || ''), to: low(at(a, 'referencedTableName')) });
    else if (!t) continue; else if (f !== t.file && t.changed?.at(-1) !== f) (t.changed ||= []).push(f);
    if (!t || /^(createTable|dropTable|renameTable|addForeignKeyConstraint)$/.test(op)) continue; if (op === 'addColumn') colsIn(t, m[3]); else if (op === 'dropColumn') delete t.cols[low(at(a, 'columnName'))]; else if (op === 'renameColumn') rename(t, low(at(a, 'oldColumnName')), low(at(a, 'newColumnName')));
    else if (op === 'addPrimaryKey') t.pk = cols(at(a, 'columnNames') || ''); else if (op === 'addUniqueConstraint') t.uq.push({ id: low(at(a, 'constraintName')), cols: cols(at(a, 'columnNames') || '') });
  }
}

const snake = (s) => s.replace(/([a-z0-9])([A-Z])/g, '$1_$2').toLowerCase();
// exported: files that a person took from the database. They say what the tables really are, so nothing else creates tables then.
export function schema(main, text, ix, consts, exported = []) {
  const tables = {}, seeds = [], procs = []; let sqlNotRead = 0; const plain = /\.(sql|pls|plsql|pkb|pks|prc|fnc|trg)$/i;
  const files = main.filter((f) => plain.test(f) && /create\s+table|alter\s+table|insert\s+into|drop\s+table|comment\s+on|create\s+(?:or\s+\w+\s+)?(?:\w+\s+)?(?:view|proc|function|trigger|package)/i.test(text(f)) || /\.xml$/.test(f) && /<databaseChangeLog/.test(text(f))).sort(natural), aside = files.filter((f) => ASIDE.test(f)); let notUsed = 0;
  if (aside.length && files.some((f) => !aside.includes(f) && MAKES.test(text(f)))) for (const f of aside) { files.splice(files.indexOf(f), 1); notUsed++; }
  const out = main.filter((f) => isExport(f, exported)).sort(natural); for (const f of out) if (/\.(csv|tsv)$/i.test(f)) sqlNotRead += csv(text(f), f, tables); else sqlNotRead += sql(text(f), f, tables, seeds, procs);
  if (out.length) for (const f of files.filter((x) => !out.includes(x) && plain.test(x))) sql(text(f), f, {}, seeds, procs);
  else for (const f of main.filter((x) => /\.xml$/.test(x) && isEntityXml(text(x))).sort()) entityXml(text(f), f, tables);
  if (!out.length) for (const f of files) if (plain.test(f)) sqlNotRead += sql(text(f), f, tables, seeds, procs); else liquibase(text(f), f, tables);
  // Entities: the class and field names for each table, and the table itself when no migration creates it.
  for (const f of main.filter((x) => /\.(java|kt)$/.test(x) && /@Entity\b/.test(text(x)))) {
    const s = text(f), cls = (ix.files[f]?.decl || [])[0]; if (!cls) continue; const n = ((s.match(/@Table\s*\([^)]*?name\s*=\s*"([^"]+)"/) || [])[1] || snake(cls)).toLowerCase();
    const known = !!tables[n], t = (tables[n] ||= { ...table(f), fromCode: true }); t.entity = cls; t.entityFile = f;
    for (const m of s.matchAll(/((?:@\w+(?:\((?:[^()]|\([^()]*\))*\))?\s*)+)(?:private|protected|public)\s+(?:final\s+)?([\w<>., ?]+?)\s+(\w+)\s*[;=]/g)) {
      if (/@(Transient|OneToMany|ManyToMany)\b/.test(m[1]) || /\bstatic\b/.test(m[2])) continue; const c = ((m[1].match(/@(?:Join)?Column\s*\([^)]*?name\s*=\s*"([^"]+)"/) || [])[1] || snake(m[3])).toLowerCase().replace(/[`"]/g, '');
      if (t.cols[c]) t.cols[c].field = m[3]; else if (!known) { t.cols[c] = { type: m[2].trim(), required: /nullable\s*=\s*false|@NotNull/.test(m[1]), field: m[3] }; if (/@Id\b/.test(m[1])) t.pk.push(c); }
      if (!known && /@(ManyToOne|OneToOne)\b/.test(m[1])) t.fk.push({ id: '', cols: [c], toClass: m[2].trim() });
    }
  }
  if (consts) stores(main, text, ix, consts, tables);
  for (const t of Object.values(tables)) if (t.hbm && !t.entityFile) { const f = main.find((x) => /\.(java|kt|groovy)$/.test(x) && (ix.files[x]?.decl || [])[0] === t.entity); if (f) t.entityFile = f; }
  const byClass = new Map(Object.entries(tables).filter(([, t]) => t.entity).map(([n, t]) => [t.entity, n]));
  for (const t of Object.values(tables)) t.fk = t.fk.map((k) => (k.toClass ? { ...k, to: byClass.get(k.toClass) } : k)).filter((k) => k.to);
  // Tables that queries here read but that this repo does not create: probably owned by another application.
  const foreign = new Map(); for (const f of main) for (const [n, k] of ix.files[f]?.tables || []) if (k === 'query' && !tables[n]) (foreign.get(n) || foreign.set(n, new Set()).get(n)).add(f);
  for (const f of main) if (/\.xml$/.test(f)) { const q = queries(text(f)); if (!q) continue; for (const m of q.matchAll(/\b(?:from|join|into|update)\s+(?:\w+\.)?([a-z_]\w*)/gi)) { const n = m[1].toLowerCase(); if (tables[n]) (tables[n].xml ||= new Set()).add(f); else if (/_/.test(n)) (foreign.get(n) || foreign.set(n, new Set()).get(n)).add(f); } }
  return { tables, exported: out, sqlAside: notUsed, seeds, sqlNotRead, routines: procs.sort((a, b) => (a.name < b.name ? -1 : 1)), migrations: files.length, foreignTables: [...foreign].map(([n, s]) => [n, [...s].sort()]).sort((a, b) => (a[0] < b[0] ? -1 : 1)) };
}
