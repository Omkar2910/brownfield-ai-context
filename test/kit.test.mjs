import test from 'node:test'; import assert from 'node:assert/strict'; import fs from 'node:fs'; import path from 'node:path';
import { repo, put, get, commit, ctx, inst, conf, g, SHOP, API } from './helpers.mjs';
import { extract, cleanPath } from '../kit/.ctx/lib/index.mjs'; import { pathMatch } from '../kit/.ctx/lib/map.mjs';
import { testCount } from '../kit/.ctx/lib/gate.mjs'; import { globRe } from '../kit/.ctx/lib/repo.mjs';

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
test('map, join and who-uses across repos', () => {
  const a = repo(API), w = repo(SHOP), org = fs.mkdtempSync(path.join(path.dirname(a), 'org-'));
  for (const [d, n] of [[a, 'api'], [w, 'web']]) { conf(d, { map: { name: n, org } }); assert.match(ctx(d, ['map', '--write']).out, /serves/); fs.copyFileSync(path.join(d, '.ctx/map.json'), path.join(org, `${n}.json`)); }
  const m = JSON.parse(get(a, '.ctx/map.json')); assert.deepEqual(m.serves.map((s) => `${s[0]} ${s[1]}`), ['GET /v1/orders', 'GET /v1/refunds/{}', 'POST /v1/orders/{}/cancel', 'POST /v1/refunds']);
  const u = ctx(a, ['who-uses', 'POST /v1/orders/{id}/cancel']).out; assert.match(u, /1 callers/); assert.match(u, /web src\/order\/order\.service\.ts:5/);
  assert.match(ctx(a, ['who-uses', 'shop_order']).out, /Endpoints that can reach it[\s\S]*OrderController/); assert.match(ctx(a, ['who-uses', 'nothing_here']).out, /Not known/);
  assert.match(ctx(w, ['join', org]).out, /2 calls matched, 0 not matched/);
  put(a, { 'src/main/java/a/api/OrderController.java': get(a, 'src/main/java/a/api/OrderController.java').replace('String id)', 'String id, String why)') });
  assert.match(ctx(a, ['impact']).out, /Other repos call it: web/);
});
test('start shows rules, words and files, and find is quick', () => {
  const d = repo(SHOP); put(d, { '.ctx/facts/fee.md': '---\nrule: A late fee is never above 25.\nowner: Ana\nconfirmed: 2026-01-01\nreview_by: 2099-01-01\napplies: src/late/**\nwords: late fee\n---\nWhy.\n', '.ctx/terms.md': '| Words | Meaning | Code |\n| --- | --- | --- |\n| basket | an order | `OrderService` |\n' });
  const o = ctx(d, ['start', '-'], 'The basket shows a wrong late fee').out; assert.match(o, /never above 25/); assert.match(o, /basket: an order/); assert.match(o, /late-fee\.ts/); assert.match(o, /order\.service\.ts/);
  assert.match(ctx(d, ['components', 'money']).out, /shop-money {2}used in 1/);
});
test('impact joins code links and history', () => {
  const d = repo(SHOP); for (let i = 0; i < 5; i++) { put(d, { 'src/late/late-fee.ts': `export const MAX_FEE = ${i};\n`, 'docs/fees.html': `${i}` }); commit(d); }
  const o = ctx(d, ['impact', 'src/late/late-fee.ts']).out; assert.match(o, /docs\/fees\.html {2}\(changed together 5 of 6/); assert.match(ctx(d, ['impact', 'src/order/order.service.ts']).out, /order-list\.component\.ts/);
});
test('the stop hook refuses once and never blocks on trouble', () => {
  const d = repo(SHOP); ctx(d, ['start', 'x']); assert.equal(ctx(d, ['stop-hook'], '{}').out, ''); put(d, { 'src/late/late-fee.ts': 'export const a = 1;\n' });
  assert.match(ctx(d, ['stop-hook'], '{}').out, /"decision":"block"/); assert.equal(ctx(d, ['stop-hook'], '{}').out, ''); assert.equal(ctx(d, ['stop-hook'], 'garbage').code, 0);
});
test('install twice changes nothing, keeps edits, and removes old kit files', () => {
  const d = repo({ ...SHOP, 'AGENTS.md': '# Ours\nKeep me.\n', 'CLAUDE.md': '# Ours too\n' }, { install: ['--stop-hook', '--ci', 'github'] });
  assert.match(get(d, 'AGENTS.md'), /Keep me\.[\s\S]*ctx-ticket/); assert.match(inst(d, '--stop-hook', '--ci', 'github').out, /note {4}CLAUDE.md/); assert.equal(g(d, 'status', '--porcelain'), '');
  put(d, { '.claude/skills/ctx-ticket/SKILL.md': 'mine', '.ctx/lib/map.mjs': `${get(d, '.ctx/lib/map.mjs')}\n` }); const o = inst(d).out; assert.match(o, /kept {4}\.claude\/skills\/ctx-ticket/); assert.equal(get(d, '.claude/skills/ctx-ticket/SKILL.md'), 'mine');
  inst(d, '--force'); assert.notEqual(get(d, '.claude/skills/ctx-ticket/SKILL.md'), 'mine'); inst(d, '--tools', 'claude'); assert.ok(!fs.existsSync(path.join(d, '.agents/skills/ctx-ticket/SKILL.md')));
  assert.equal(ctx(d, ['verify']).code, 0, ctx(d, ['verify']).out);
});
test('test counts: caches, logger plugins and empty runs', () => {
  assert.equal(testCount('> Task :a:processTestResources NO-SOURCE\n> Task :a:test FROM-CACHE\nBUILD SUCCESSFUL'), null);
  assert.equal(testCount('> Task :a:compileTestJava NO-SOURCE\n> Task :a:test NO-SOURCE\nBUILD SUCCESSFUL'), 0);
  assert.equal(testCount('\x1b[1;32mSUCCESS: \x1b[39mExecuted 5 tests in 3.6s'), 5);
  assert.equal(testCount('Tests:       2 failed, 3 passed, 5 total'), 5);
});
test('check picks the tests that belong to the change, in one Gradle call, without helpers or integration tests', () => {
  const J = (n, p = 'src/main') => ({ [`${n}/build.gradle`]: '', [`${n}/${p}/java/x/${n}/Tax.java`]: `package x.${n};\npublic class Tax { }\n`, [`${n}/src/test/java/x/${n}/TaxTest.java`]: `package x.${n};\nclass TaxTest { Tax t; }\n` });
  const d = repo({ gradlew: '#!/bin/sh\necho "ARGS $@"; echo "Executed 2 tests in 1s"; exit 1\n', 'build.gradle': '', 'settings.gradle': "include 'a', 'b'", ...J('a'), ...J('b'), 'a/src/test/java/x/a/TestSetup.java': 'package x.a;\nclass TestSetup { Tax t; }\n', 'integration-tests/build.gradle': '', 'integration-tests/src/test/java/x/a/TaxTest.java': 'package x.a;\nclass TaxTest { Tax t; }\n' });
  fs.chmodSync(path.join(d, 'gradlew'), 0o755); ctx(d, ['start', 'x']); put(d, { 'a/src/main/java/x/a/Tax.java': 'package x.a;\npublic class Tax { int a; }\n', 'b/src/main/java/x/b/Tax.java': 'package x.b;\npublic class Tax { int a; }\n' });
  const r = ctx(d, ['check']); assert.match(r.out, /ARGS :(a|b):test --tests \*TaxTest :(a|b):test --tests \*TaxTest --continue/, r.out); assert.doesNotMatch(r.out, /TestSetup/); assert.match(r.out, /1 related integration tests not run/);
});
test('start names the repo that decides about the calls behind a ticket', () => {
  const api = repo(API), d = repo(SHOP); conf(api, { map: { name: 'orders-api' } }); conf(d, { map: { name: 'shop', org: 'maps' } }); ctx(api, ['map', '--write']);
  put(d, { 'maps/orders-api.json': get(api, '.ctx/map.json') });
  const r = ctx(d, ['start', 'Cancel an order from the order list']); assert.match(r.out, /call another repo/, r.out); assert.match(r.out, /POST \/v1\/orders\/\{\}\/cancel {2}orders-api src\/main\/java\/a\/api\/OrderController\.java/);
});
