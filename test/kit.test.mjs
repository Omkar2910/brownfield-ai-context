import test from 'node:test'; import assert from 'node:assert/strict'; import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import { spawnSync } from 'node:child_process';
import { KIT, repo, put, get, commit, ctx, inst, conf, g, SHOP, API } from './helpers.mjs';
import { extract, cleanPath } from '../kit/.ctx/lib/index.mjs'; import { pathMatch } from '../kit/.ctx/lib/map.mjs';
import { testCount, shorten } from '../kit/.ctx/lib/gate.mjs'; import { globRe } from '../kit/.ctx/lib/repo.mjs';

test('globs', () => {
  assert.ok(globRe('**/*.{spec,test}.{ts,js}').test('a/b.spec.ts')); assert.ok(globRe('**/*.ts').test('a.ts')); assert.ok(globRe('**/{test_*,*_test}.py').test('x/test_a.py')); assert.ok(!globRe('src/*.ts').test('src/a/b.ts'));
});
test('paths are cleaned and matched', () => {
  assert.equal(cleanPath('https://x.y/A/${id}/b?c=1'), '/a/{}/b'); assert.equal(cleanPath('/clients${q}'), '/clients');
  assert.ok(pathMatch('/orders/{}', '/v1/orders/{}')); assert.ok(pathMatch('/api/v1/orders', '/orders')); assert.ok(!pathMatch('/orders', '/orders/{}')); assert.ok(!pathMatch('/{}', '/orders')); assert.ok(pathMatch('/orders/template', '/orders/template') > pathMatch('/orders/template', '/orders/{}'));
  assert.ok(pathMatch('/…/customers/{}', '/v2/openings/customers/{}')); assert.ok(!pathMatch('/…/{}', '/v2/{}'));
});
test('reads endpoints and calls in several languages', () => {
  const s = (f, t) => extract(f, t);
  assert.deepEqual(s('A.cs', '[Route("api/[controller]")]\npublic class OrdersController {\n[HttpGet("{id}")]\npublic void X(){} }').serves[0].slice(0, 2), ['GET', '/api/orders/{}']);
  assert.deepEqual(s('a.py', 'r = APIRouter(prefix="/o")\n@r.get("/{id}")\ndef x(): pass').serves[0].slice(0, 2), ['GET', '/o/{}']);
  assert.deepEqual(s('a.js', "app.post('/o/:id', f)").serves[0].slice(0, 2), ['POST', '/o/{}']);
  assert.deepEqual(s('a.ts', "fetch('/o/' + id, { method: 'DELETE' })").calls[0].slice(0, 2), ['DELETE', '/o/{}']);
  assert.deepEqual(s('A.java', '@FeignClient(name="x", path="/o")\ninterface A { @GetMapping("/{id}") Object a(); }').calls[0].slice(0, 2), ['GET', '/o/{}']);
  assert.deepEqual(s('V1.sql', 'CREATE TABLE IF NOT EXISTS shop_order (id int);').tables, [['shop_order', 'migration']]);
  assert.deepEqual(s('a.ts', 'this.http.get(url)').unknown, 1);
});
test('counts tests, and sees a run without tests', () => {
  assert.equal(testCount('Tests:       2 failed, 5 passed, 7 total'), 7); assert.equal(testCount('No tests found, exiting with code 0'), 0); assert.equal(testCount('===== 4 passed in 0.1s ====='), 4);
  assert.equal(testCount('[INFO] Tests run: 3, Failures: 0, Errors: 0, Skipped: 0\n'), 3); assert.equal(testCount('compiled'), null); assert.equal(testCount('ℹ tests 0\n'), 0); assert.equal(testCount('      Tests  12 passed (12)'), 12);
});
test('impact joins code links and history', () => {
  const d = repo(SHOP); for (let i = 0; i < 5; i++) { put(d, { 'src/late/late-fee.ts': `export const MAX_FEE = ${i};\n`, 'docs/fees.html': `${i}` }); commit(d); }
  const o = ctx(d, ['impact', 'src/late/late-fee.ts']).out; assert.match(o, /docs\/fees\.html {2}\(changed together 5 of 6/); assert.match(ctx(d, ['impact', 'src/order/order.service.ts']).out, /order-list\.component\.ts/);
});
test('test counts: caches, logger plugins and empty runs', () => {
  assert.equal(testCount('> Task :a:processTestResources NO-SOURCE\n> Task :a:test FROM-CACHE\nBUILD SUCCESSFUL'), null);
  assert.equal(testCount('> Task :a:compileTestJava NO-SOURCE\n> Task :a:test NO-SOURCE\nBUILD SUCCESSFUL'), 0);
  assert.equal(testCount('\x1b[1;32mSUCCESS: \x1b[39mExecuted 5 tests in 3.6s'), 5);
  assert.equal(testCount('Tests:       2 failed, 3 passed, 5 total'), 5);
});
test('long output keeps the lines that name a failure, and drops overwritten progress', () => {
  const l = Array.from({ length: 200 }, (_, i) => (i === 100 ? 'late fee FAILED' : `line ${i}`)).join('\n'); assert.match(shorten(l), /late fee FAILED/); assert.ok(shorten(l).split('\n').length < 50);
  assert.equal(shorten(Array.from({ length: 90 }, (_, i) => `Executed ${i}`).join('\n\x1b[1A\x1b[2K')), 'Executed 89');
});
test('check picks the tests that belong to the change, in one Gradle call, without helpers or integration tests', () => {
  const J = (n, p = 'src/main') => ({ [`${n}/build.gradle`]: '', [`${n}/${p}/java/x/${n}/Tax.java`]: `package x.${n};\npublic class Tax { }\n`, [`${n}/src/test/java/x/${n}/TaxTest.java`]: `package x.${n};\nclass TaxTest { Tax t; }\n` });
  const d = repo({ gradlew: '#!/bin/sh\necho "ARGS $@"; echo "Executed 2 tests in 1s"; exit 1\n', 'build.gradle': '', 'settings.gradle': "include 'a', 'b'", ...J('a'), ...J('b'), 'a/src/test/java/x/a/TestSetup.java': 'package x.a;\nclass TestSetup { Tax t; }\n', 'integration-tests/build.gradle': '', 'integration-tests/src/test/java/x/a/TaxTest.java': 'package x.a;\nclass TaxTest { Tax t; }\n' });
  fs.chmodSync(path.join(d, 'gradlew'), 0o755); ctx(d, ['start', 'x']); put(d, { 'a/src/main/java/x/a/Tax.java': 'package x.a;\npublic class Tax { int a; }\n', 'b/src/main/java/x/b/Tax.java': 'package x.b;\npublic class Tax { int a; }\n' });
  const r = ctx(d, ['check']); assert.match(r.out, /ARGS :(a|b):test --tests \*TaxTest :(a|b):test --tests \*TaxTest --continue/, r.out); assert.doesNotMatch(r.out, /TestSetup/); assert.match(r.out, /1 related integration tests not run/);
});

const FACT = '---\nrule: A late fee is never above 25.\nowner: Ana\nconfirmed: 2026-01-01\nreview_by: 2099-01-01\napplies: src/late/**\nwords: late fee\n---\nWhy.\n';
const DB = {
  'src/main/resources/db/migration/V1__a.sql': "CREATE TABLE shop_order (\n  id BIGINT NOT NULL,\n  total NUMERIC(10,2) NOT NULL,\n  note VARCHAR(50) NULL COMMENT 'free text; optional',\n  CONSTRAINT shop_order_pk PRIMARY KEY (id)\n);\n",
  'src/main/resources/db/migration/V10__c.sql': 'ALTER TABLE shop_order RENAME COLUMN note TO remark;\nINSERT INTO shop_state (code) VALUES (\'OPEN\'), (\'DONE\');\n',
  'src/main/resources/db/migration/V2__b.sql': 'CREATE TABLE shop_line (id BIGINT PRIMARY KEY, order_id BIGINT NOT NULL, email VARCHAR(20), FOREIGN KEY (order_id) REFERENCES shop_order (id));\nCREATE TABLE shop_state (code VARCHAR(9) PRIMARY KEY);\n',
  'src/main/resources/application.yml': 'db:\n  password: abc123456\n  url: jdbc:postgresql://u:pw123@host/x\nfeature:\n  refunds: true\n',
  'src/main/java/a/core/OrderEvents.java': 'package a.core;\npublic class OrderEvents { KafkaTemplate kafkaTemplate; void x() { kafkaTemplate.send("order-cancelled", 1); } }\n',
};
const REPORT = { 'package.json': '{"name":"report"}', 'src/main/java/r/Sales.java': 'package r;\npublic class Sales { String q = "SELECT total FROM shop_order o"; @KafkaListener(topics = "order-cancelled") public void on(String m) {} }\n' };

// Three applications and one shared product context, the way a team has them.
function product() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ctx-p-')), bare = path.join(dir, 'product-context.git'); g(dir, 'init', '-q', '--bare', '-b', 'main', bare);
  const seed = path.join(dir, 'seed'); g(dir, 'init', '-q', '-b', 'main', seed); put(seed, { 'README.md': 'x' }); commit(seed); g(seed, 'push', '-q', bare, 'main');
  const app = (n, files) => { const d = repo(files, { install: ['--product', bare] }); conf(d, { application: { name: n, owner: `Team ${n}` } }); assert.equal(ctx(d, ['catalog']).code, 0); commit(d, 'catalogue'); const r = ctx(d, ['publish']); assert.match(r.out, /Published/, r.out); return d; };
  return { bare, api: app('orders', { ...API, ...DB }), web: app('shop', SHOP), report: app('report', REPORT) };
}

test('catalogue: tables after all migrations, keys, notes, secrets and diagrams', () => {
  const d = repo({ ...API, ...DB }); const o = ctx(d, ['catalog']); assert.match(o.out, /4 endpoints, 0 calls, 3 tables, 1 events sent/); const data = get(d, 'docs/catalog/data.md'), conf2 = get(d, 'docs/catalog/config.md'), app = get(d, 'docs/catalog/application.md');
  assert.match(data, /\| remark \| varchar\(50\) \|/); assert.doesNotMatch(data, /\| note \|/); assert.match(data, /free text; optional/); assert.match(data, /order_id \| bigint \| yes \| to shop_order/); assert.match(data, /shop_order \|\|--o\{ shop_line/); assert.match(data, /\| email .*maybe/); assert.match(data, /'OPEN'/);
  assert.match(conf2, /db\.password \| \(hidden\)/); assert.doesNotMatch(conf2, /abc123456|pw123/); assert.match(conf2, /Feature flags[\s\S]*feature\.refunds/); assert.match(app, /```mermaid\nflowchart TB[\s\S]*database<br\/>3 tables/); assert.match(app, /Layers|not filled in/);
  assert.match(get(d, 'docs/catalog/api.md'), /POST \/v1\/orders\/\{\}\/cancel/); assert.match(get(d, 'docs/catalog/events.md'), /order-cancelled/);
});
test('catalogue: says what it could not read, and own annotations are learned from the settings', () => {
  const A = 'package a;\npublic class C { @SendsOrderEvent(name = "x") void a() {} @SendsOrderEvent(name = "y") void b() {} }\n'.replace(/ @/g, '\n @'); const d = repo({ 'pom.xml': '<project/>', 'src/main/java/a/C.java': A, 'api/x.raml': '#%RAML' });
  assert.match(ctx(d, ['catalog']).out, /RAML files are not read: 1/); assert.match(get(d, 'docs/catalog/application.md'), /@SendsOrderEvent is not known/);
  conf(d, { catalog: { events: [{ annotation: 'SendsOrderEvent', event: 'name' }] } }); assert.match(ctx(d, ['catalog']).out, /2 events sent/);
});
test('verify fails when the catalogue does not fit the code, and check repairs it', () => {
  const d = repo(API); ctx(d, ['catalog']); commit(d); assert.equal(ctx(d, ['verify']).code, 0, ctx(d, ['verify']).out);
  put(d, { 'src/main/java/a/api/OrderController.java': get(d, 'src/main/java/a/api/OrderController.java').replace('/cancel', '/stop') }); const v = ctx(d, ['verify']); assert.equal(v.code, 1); assert.match(v.out, /api\.md {2}does not fit the code/);
  ctx(d, ['start', 'x']); assert.match(ctx(d, ['check', '--', 'node -e 0']).out, /Catalogue updated: api\.md/); assert.equal(ctx(d, ['verify']).code, 0);
});
test('product: links by call, event and table, fetched without a clone, and the change that breaks others is refused', () => {
  const p = product(), start = ctx(p.api, ['start', 'Rename the total of shop_order']).out; assert.match(start, /Used by: .*report \(reads its tables\).*shop \(calls\)|Used by: .*shop \(calls\).*report \(reads its tables\)/, start); assert.match(start, /shop_order is read directly by \*\*report\*\*: Sales\.java/); assert.match(start, /report \(hears its events\)/);
  assert.match(ctx(p.api, ['impact', 'src/main/java/a/api/OrderController.java']).out, /POST \/v1\/orders\/\{\}\/cancel is called by \*\*shop\*\* \(order\.service\.ts\)/); assert.equal(fs.existsSync(path.join(p.api, '.git/ctx/product/product.md')), true); assert.equal(g(p.api, 'status', '--porcelain'), '');
  put(p.api, { 'src/main/java/a/api/OrderController.java': get(p.api, 'src/main/java/a/api/OrderController.java').replace('/cancel', '/stop'), 'src/main/resources/db/migration/V11__d.sql': 'ALTER TABLE shop_order DROP COLUMN total;\n' });
  ctx(p.api, ['check', '--', 'node -e 0']); const o = ctx(p.api, ['impact']).out; assert.match(o, /POST \/v1\/orders\/\{\}\/cancel is gone\. Other applications depend on it: shop/); assert.match(o, /Column shop_order\.total is gone\. Other applications depend on it: report/);
  assert.match(ctx(p.api, ['done', '-'], 'AC x => README.md').out, /NOT FINISHED[\s\S]*Other applications depend on it/);
  assert.match(ctx(p.web, ['start', 'x of order list']).out, /Uses: orders \(calls\)/);
});
test('product: two pipelines at once, and a product context that cannot be reached', () => {
  const p = product(); put(p.web, { 'src/b.ts': "fetch('/v1/refunds');\n" }); assert.match(ctx(p.web, ['publish']).out, /Published/); assert.match(ctx(p.web, ['publish']).out, /Nothing changed/);
  conf(p.web, { product: { repo: '/nowhere/x.git' } }); const o = ctx(p.web, ['start', 'x']); assert.equal(o.code, 0); assert.match(o.out, /could not be read[\s\S]*Links to other applications are not known/);
});
test('start shows rules, find reads the catalogue and the code', () => {
  const d = repo(SHOP); put(d, { '.ctx/facts/fee.md': FACT }); ctx(d, ['catalog']); const o = ctx(d, ['start', '-'], 'The customer sees a wrong late fee').out; assert.match(o, /never above 25\. \(confirmed by Ana/); assert.match(o, /src\/late\/late-fee\.ts/);
  assert.match(ctx(d, ['find', 'MAX_FEE']).out, /Exact text[\s\S]*late-fee\.ts/); assert.match(ctx(d, ['find', 'cancel']).out, /POST \/v1\/orders\/\{\}\/cancel/); assert.match(ctx(d, ['report']).out, /Started: 1/);
});
test('hooks: one reminder before the first change, one at the end, silent on trouble', () => {
  const d = repo(SHOP), e = JSON.stringify({ session_id: 's', tool_name: 'Edit', tool_input: { file_path: 'src/late/late-fee.ts' } }), f = JSON.stringify({ session_id: 's' });
  assert.equal(ctx(d, ['hook', 'finish'], f).out, ''); assert.match(ctx(d, ['hook', 'edit'], e).out, /"permissionDecision":"deny"/); assert.equal(ctx(d, ['hook', 'edit'], e).out, ''); put(d, { 'src/late/late-fee.ts': 'export const a = 1;\n' });
  assert.match(ctx(d, ['hook', 'finish'], f).out, /"decision":"block"/); assert.equal(ctx(d, ['hook', 'finish'], f).out, ''); for (const h of ['edit', 'finish']) { const r = ctx(d, ['hook', h], 'garbage'); assert.equal(r.code, 0); assert.equal(r.out, ''); }
  const q = repo(SHOP); ctx(q, ['start', 'x']); assert.equal(ctx(q, ['hook', 'edit'], e).out, ''); assert.equal(ctx(q, ['hook', 'edit'], JSON.stringify({ session_id: 't', toolName: 'view', toolArgs: '{}' })).out, '');
});
test('plugin hook finds the repository of the changed file, and is silent elsewhere', () => {
  const a = repo(SHOP), b = repo(SHOP, { install: null }), s = `t${process.pid}`, run = (w, cwd, file) => spawnSync(process.execPath, [path.join(KIT, 'kit/hooks/run.mjs'), w], { input: JSON.stringify({ session_id: s, cwd, tool_name: 'Edit', tool_input: file ? { file_path: file } : {} }), encoding: 'utf8' }).stdout;
  assert.equal(run('edit', b, path.join(b, 'src/late/late-fee.ts')), ''); assert.match(run('edit', b, path.join(a, 'src/late/late-fee.ts')), /deny/); put(a, { 'src/late/late-fee.ts': 'export const a = 1;\n' }); assert.match(run('finish', b), /Code changed in/); assert.equal(run('finish', b), '');
  const up = path.dirname(a); assert.equal(run('open', a), ''); assert.equal(run('open', path.dirname(b)), ''); assert.match(JSON.parse(run('open', up)).hookSpecificOutput.additionalContext, /context kit: repo\. /);
});
test('a bug needs a test that fails on the old code', () => {
  const d = repo(SHOP); ctx(d, ['start', 'x']); const T = "const fs = require('fs'); require('node:test')('fee', () => { if (!/= 20/.test(fs.readFileSync('src/late/late-fee.ts', 'utf8'))) throw new Error('fee'); });\n", cmd = 'node --test src/late/fee.test.js';
  put(d, { 'src/late/late-fee.ts': get(d, 'src/late/late-fee.ts').replace('25', '20'), 'src/late/fee.test.js': T }); ctx(d, ['check', '--', cmd]); const say = 'KIND bug\nAC the fee stops at 20 => src/late/fee.test.js\n'; assert.match(ctx(d, ['done', '-'], say).out, /show that the new test fails on the old code/);
  assert.match(ctx(d, ['check', '--before', '--', cmd]).out, /GOOD: the test fails on the old code/); assert.match(ctx(d, ['done', '-'], say).out, /READY FOR REVIEW[\s\S]*fails on the old code/);
  put(d, { 'src/late/fee.test.js': "require('node:test')('fee', () => {});\n" }); assert.equal(ctx(d, ['check', '--before', '--', cmd]).code, 1);
});
test('install: files or plugin, twice changes nothing, keeps edits and other settings, and can be removed', () => {
  const d = repo({ ...SHOP, 'AGENTS.md': '# Ours\nKeep me.\n', 'CLAUDE.md': '# Ours too\n', '.claude/settings.json': '{"model":"x"}' }, { install: ['--ci', 'github', '--tools', 'claude,copilot,codex'] });
  assert.match(get(d, 'AGENTS.md'), /Keep me\.[\s\S]*ctx-work/); assert.match(get(d, 'CLAUDE.md'), /^@AGENTS\.md/); const j = JSON.parse(get(d, '.claude/settings.json')); assert.equal(j.model, 'x'); assert.equal(j.hooks.Stop.length, 1); inst(d, '--ci', 'github'); assert.equal(g(d, 'status', '--porcelain'), '');
  for (const x of ['.claude/skills', '.github/skills', '.agents/skills']) assert.ok(fs.existsSync(path.join(d, x, 'ctx-work/SKILL.md')));
  put(d, { '.claude/skills/ctx-work/SKILL.md': 'mine' }); assert.match(inst(d).out, /kept {4}\.claude\/skills\/ctx-work/); inst(d, '--force'); assert.notEqual(get(d, '.claude/skills/ctx-work/SKILL.md'), 'mine');
  inst(d, '--plugin', 'https://dev.azure.com/o/p/_git/kit', '--tools', 'claude,copilot'); assert.ok(!fs.existsSync(path.join(d, '.claude/skills'))|| !fs.existsSync(path.join(d, '.claude/skills/ctx-work/SKILL.md'))); const k = JSON.parse(get(d, '.claude/settings.json')); assert.equal(k.hooks, undefined); assert.deepEqual(k.extraKnownMarketplaces['ctx-kit'].source, { source: 'git', url: 'https://dev.azure.com/o/p/_git/kit' }); assert.equal(k.enabledPlugins['ctx@ctx-kit'], true);
  put(d, { '.ctx/facts/mine.md': FACT }); inst(d, '--remove'); assert.ok(!fs.existsSync(path.join(d, '.ctx/ctx.mjs'))); assert.ok(fs.existsSync(path.join(d, '.ctx/facts/mine.md'))); assert.deepEqual(JSON.parse(get(d, '.claude/settings.json')), { model: 'x' }); assert.doesNotMatch(get(d, 'AGENTS.md'), /ctx:start/);
});

test('start leads from words to the screen, and through the contract of another application to the code here', () => {
  const p = product(); put(p.api, { 'src/main/java/o/api/Notice.java': 'package o.api;\npublic class Notice {\n  public enum Action { BLOCK, RELEASE }\n  private Action action;\n  private String comment;\n}\n',
    'src/main/java/o/web/NoticeController.java': 'package o.web;\nimport org.springframework.web.bind.annotation.*;\n@RestController\npublic class NoticeController {\n  @GetMapping("/v1/orders/{id}/notices")\n  public java.util.List<Notice> notices(@PathVariable String id) { return null; }\n}\n' });
  ctx(p.api, ['catalog']); commit(p.api, 'notices'); ctx(p.api, ['publish']);
  put(p.web, { 'src/order/notice.service.ts': "export class NoticeService {\n  listNotices(id: string) {\n    return this.http.get(`/v1/orders/${id}/notices`);\n  }\n}\n", 'src/order/history.ts': "export const load = (s) => s.listNotices('1');\n", 'src/order/order.detail.component.html': '<h1>{{order.id}}</h1>\n' });
  ctx(p.web, ['catalog']); commit(p.web, 'uses notices'); ctx(p.web, ['publish']); ctx(p.web, ['sync']);
  const o = ctx(p.web, ['start', '-'], 'Show on the order page why it was blocked').out;
  assert.match(o, /## Likely files\n- src\/order\/order\.detail\.component\.html {2}\(screen: order\)/); assert.match(o, /GET \/v1\/orders\/\{\}\/notices\. Notice: .*comment.*BLOCK, RELEASE.*Called here in src\/order\/notice\.service\.ts \(listNotices\), used by src\/order\/history\.ts/);
});
test('install finds out the rest: pipeline, kit address without a user name, product context next door, several repositories, the catalogue', () => {
  const a = repo(SHOP, { install: null }), up = path.dirname(a), b = path.join(up, 'second'), kit = path.join(up, 'kit-clone'), home = path.join(up, 'home'); fs.mkdirSync(home); g(up, 'clone', '-q', a, b); g(a, 'remote', 'add', 'origin', 'https://me@dev.azure.com/o/p/_git/shop'); g(b, 'remote', 'set-url', 'origin', 'https://github.com/o/second.git');
  fs.cpSync(path.join(KIT, 'kit'), path.join(kit, 'kit'), { recursive: true }); fs.cpSync(path.join(KIT, '.claude-plugin'), path.join(kit, '.claude-plugin'), { recursive: true }); g(kit, 'init', '-q'); g(kit, 'remote', 'add', 'origin', 'https://me:secret@dev.azure.com/o/p/_git/kit');
  const run = (...x) => { const r = spawnSync(process.execPath, [path.join(kit, 'kit/install.mjs'), ...x], { encoding: 'utf8', env: { ...process.env, CLAUDE_CONFIG_DIR: home } }); assert.equal(r.status, 0, r.stderr); return r.stdout; };
  const out = run(a, b, '--product', 'https://dev.azure.com/o/p/_git/product-context'); assert.doesNotMatch(out, /secret/);
  for (const d of [a, b]) { assert.equal(JSON.parse(get(d, '.claude/settings.json')).extraKnownMarketplaces['ctx-kit'].source.url, 'https://dev.azure.com/o/p/_git/kit'); assert.ok(fs.existsSync(path.join(d, 'docs/catalog/application.md'))); assert.match(get(d, '.ctx/config.json'), /_git\/product-context/); }
  assert.ok(fs.existsSync(path.join(a, 'azure-pipelines.context.yml'))); assert.ok(fs.existsSync(path.join(b, '.github/workflows/context.yml')));
  const c = path.join(up, 'third'); g(up, 'clone', '-q', a, c); assert.match(run(c), /product context https:\/\/dev\.azure\.com\/o\/p\/_git\/product-context/); assert.match(run(c), /Already up to date/);
  // As a plugin the kit has no Git address of its own: it is where Claude Code got it from. Unknown: the files are copied.
  const cache = path.join(up, 'cache/ctx'); fs.cpSync(path.join(KIT, 'kit'), cache, { recursive: true }); const e = path.join(up, 'fourth'); g(up, 'clone', '-q', b, e);
  const viaPlugin = () => spawnSync(process.execPath, [path.join(cache, 'install.mjs'), e], { encoding: 'utf8', env: { ...process.env, CLAUDE_CONFIG_DIR: home } }).stdout;
  viaPlugin(); assert.ok(fs.existsSync(path.join(e, '.claude/skills/ctx-work/SKILL.md'))); fs.rmSync(path.join(e, '.ctx/manifest.json')); put(home, { 'plugins/known_marketplaces.json': '{"ctx-kit":{"source":{"source":"github","repo":"o/kit"}}}' }); viaPlugin(); assert.deepEqual(JSON.parse(get(e, '.claude/settings.json')).extraKnownMarketplaces['ctx-kit'].source, { source: 'github', repo: 'o/kit' });
});
test('every skill says when to use it, in one plain line that all tools can read', () => {
  for (const n of fs.readdirSync(path.join(KIT, 'kit/skills'))) if (fs.existsSync(path.join(KIT, 'kit/skills', n, 'SKILL.md'))) { const t = get(KIT, `kit/skills/${n}/SKILL.md`), d = t.match(/^description: (.*)$/m)[1]; assert.ok(d.length < 1000 && !/: /.test(d), n); assert.match(d, /Use it|Use for/, n); assert.match(t, /no `?\.ctx`? folder/i, n); }
  assert.equal(JSON.parse(get(KIT, 'kit/.claude-plugin/plugin.json')).version, get(KIT, 'VERSION').trim());
});
