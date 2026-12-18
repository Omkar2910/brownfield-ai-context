#!/usr/bin/env bash
# End-to-end test of the kit on throwaway repos. Needs git and Node 18+. Usage: bash tools/test-kit.sh
# Covers: fresh install per tool, all tools, 1.x upgrade + migrate, doctor, hooks (dedupe, stop, guard),
# schema-import (create, refresh, keep human text, code map), readiness caps, ci, mcp, org sync, hub, product workspace,
# data checks in check, hooks and doctor, review.
set -euo pipefail
KIT="$(cd "$(dirname "$0")/.." && pwd)"
T="$(mktemp -d)"; trap 'rm -rf "$T"' EXIT
pass=0; fail=0
ok()   { pass=$((pass+1)); echo "  ok   $1"; }
bad()  { fail=$((fail+1)); echo "  FAIL $1"; }
has()  { if grep -q -- "$2" <<<"$1"; then ok "$3"; else bad "$3"; echo "$1" | head -20; fi; }
mkrepo() { mkdir -p "$1/src/main/java/com/ex"; git -C "$1" init -q; git -C "$1" config user.email t@e; git -C "$1" config user.name T
  echo 'class Orders{}' > "$1/src/main/java/com/ex/Orders.java"; echo '<project/>' > "$1/pom.xml"; git -C "$1" add -A; git -C "$1" commit -qm init; }
I="node $KIT/kit/install.mjs"
CT=".ai-kit/context-tools.cjs"

echo "1. Fresh install (Copilot, GitHub CI)"
mkrepo "$T/a"; out=$($I "$T/a" --ci github)
has "$out" ".github/workflows/ai-context.yml" "workflow added"
has "$(cat "$T/a/.ai-kit/kit.json")" '"copilot"' "stamp records tool"
out=$(cd "$T/a" && node $CT doctor); has "$out" "0 problem" "doctor clean"
has "$out" "No agent has called the hooks" "doctor says hooks never ran"
out=$(echo "{\"hook_event_name\":\"SessionStart\",\"session_id\":\"s1-$$\",\"cwd\":\"$T/a\"}" | node "$T/a/$CT" session-start); has "$out" "systemMessage" "session-start shows a user message (Claude format)"
out=$(echo "{\"hook_event_name\":\"SessionStart\",\"session_id\":\"s1-$$\",\"cwd\":\"$T/a\"}" | node "$T/a/$CT" session-start); [ -z "$out" ] && ok "duplicate hook call ignored" || bad "duplicate hook call ignored"
out=$(cd "$T/a" && node $CT doctor); has "$out" "session-start: last run" "doctor shows last hook run"

echo "2. All tools, MCP, Graphify"
mkrepo "$T/b"; $I "$T/b" --tool all --mcp --graphify --with all >/dev/null
for p in .github/skills/ctx-story-start .claude/skills/ctx-story-start .agents/skills/ctx-story-start .github/skills/ctx-bug-start .claude/skills/ctx-bug-start .agents/skills/ctx-bug-start .github/skills/ctx-pr-review .claude/skills/ctx-pr-review .agents/skills/ctx-pr-review .agents/skills/ctx-design-review .claude/agents/ctx-plan-reviewer.md .claude/settings.json .mcp.json .vscode/mcp.json; do
  [ -e "$T/b/$p" ] && ok "$p" || bad "$p"; done
[ -f "$T/b/.claude/skills/ctx-story-start/references/openspec.md" ] && [ -f "$T/b/.github/skills/ctx-story-start/references/openspec.md" ] && ok "OpenSpec driver installed for each tool" || bad "OpenSpec driver installed for each tool"
! grep -rq "/opsx" "$T/b/.github/skills/ctx-story-start" "$T/b/.claude/skills/ctx-story-start" && ok "no OpenSpec command left for the person to type" || bad "an OpenSpec command is still left for the person"

echo "3. Upgrade from 1.6.1 and migrate"
if git -C "$KIT" rev-parse -q --verify d1bfa69 >/dev/null; then
  mkdir -p "$T/old" && git -C "$KIT" archive d1bfa69 kit | tar -x -C "$T/old"
  mkrepo "$T/c"; mkdir -p "$T/c/docs/context"
  printf '# Data\n> Dimension: data · Status: reviewed · Last verified: 2026-11-01 by Asha · Independent review: no · Owner: team\n\n- orders [anchor: src/main/java/com/ex/Orders.java]\n' > "$T/c/docs/context/data.md"
  node "$T/old/kit/install.mjs" "$T/c" --tool claude >/dev/null; git -C "$T/c" add -A; git -C "$T/c" commit -qm kit16 --no-verify
  out=$($I "$T/c" 2>&1 || true); has "$out" "Run again with --upgrade" "1.x repo refuses a plain install"
  $I "$T/c" --upgrade >/dev/null
  [ -f "$T/c/.ai-kit/kit.json" ] && [ ! -f "$T/c/.claude/ai-kit.json" ] && ok "stamp moved" || bad "stamp moved"
  grep -q ".ai-kit/context-tools.cjs" "$T/c/.claude/settings.json" && ok "Claude hooks repointed" || bad "Claude hooks repointed"
  out=$(cd "$T/c" && node $CT check); has "$out" "1.x status line" "check warns about 1.x pages"
  (cd "$T/c" && node $CT migrate >/dev/null); grep -q 'human:asha' "$T/c/docs/context/data.md" && ok "migrate writes verified events" || bad "migrate"
else echo "  (skipped: kit 1.6.1 commit not in this clone)"; fi

echo "4. Hooks: post-edit, stop, guard"
mkdir -p "$T/a/docs/context"; printf -- '---\ntype: Context Page\nstatus: draft\ndimension: data\nowner: x\nverified: []\n---\n- orders [anchor: src/main/java/com/ex/Orders.java]\n' > "$T/a/docs/context/data.md"
P="{\"hook_event_name\":\"PostToolUse\",\"session_id\":\"s2-$$\",\"cwd\":\"$T/a\",\"tool_name\":\"Edit\",\"tool_input\":{\"file_path\":\"$T/a/src/main/java/com/ex/Orders.java\"}}"
out=$(echo "$P" | node "$T/a/$CT" post-edit); has "$out" "referenced by docs/context/data.md" "post-edit names the context line"
out=$(echo "{\"hook_event_name\":\"Stop\",\"session_id\":\"s2-$$\",\"cwd\":\"$T/a\"}" | node "$T/a/$CT" stop); has "$out" '"decision":"block"' "stop blocks once"
out=$(echo "{\"hook_event_name\":\"PreToolUse\",\"session_id\":\"s2-$$\",\"cwd\":\"$T/a\",\"tool_name\":\"Edit\",\"tool_input\":{\"file_path\":\"pom.xml\"}}" | node "$T/a/$CT" guard); has "$out" "deny" "guard denies code edits"

echo "5. schema-import"
mkdir -p "$T/a/docs/context/data"
cat > "$T/a/docs/context/data/schema.json" <<'EOF'
{"tables":[{"name":"public.orders","type":"BASE TABLE","columns":[{"name":"id","type":"bigint","nullable":false},{"name":"customer_id","type":"bigint","nullable":false},{"name":"report_id","type":"bigint","nullable":true}],
"constraints":[{"name":"orders_pkey","type":"PRIMARY KEY","def":"PRIMARY KEY (id)","table":"public.orders","columns":["id"]}]},{"name":"public.customers","type":"BASE TABLE","columns":[{"name":"id","type":"bigint","nullable":false}]}],
"relations":[{"table":"public.orders","columns":["customer_id"],"parent_table":"public.customers","parent_columns":["id"],"def":"FK"}]}
EOF
(cd "$T/a" && node $CT schema-import docs/context/data/schema.json >/dev/null)
f="$T/a/docs/context/data/tables/public.orders.md"; has "$(cat "$f")" "report_id" "table page lists columns"
has "$(cat "$f")" "no foreign key" "reference without a foreign key detected"
sed -i 's/<What one row represents, who writes it, who reads it. People write this part.>/One row per order./' "$f"
sed -i 's/"nullable":true}/"nullable":true},{"name":"total","type":"numeric","nullable":true}/' "$T/a/docs/context/data/schema.json"
(cd "$T/a" && node $CT schema-import docs/context/data/schema.json >/dev/null)
grep -q "One row per order." "$f" && grep -q "| total |" "$f" && ok "re-import keeps human text, refreshes columns" || bad "re-import"

echo "6. Readiness caps"
out=$(cd "$T/a" && node $CT readiness --json)
node -e 'const d=JSON.parse(process.argv[1]); const p=d.pages.find(x=>x.file.endsWith("public.orders.md")); process.exit(p && p.cap===2 ? 0 : 1)' "$out" && ok "draft table page capped at 2" || bad "draft cap"

echo "7. ci and mcp"
git -C "$T/a" add -A; git -C "$T/a" commit -qm ctx --no-verify; git -C "$T/a" branch -q base
echo 'class Orders{int x;}' > "$T/a/src/main/java/com/ex/Orders.java"; git -C "$T/a" commit -qam change --no-verify
out=$(cd "$T/a" && node $CT ci --base base); has "$out" "anchored code changed" "ci reports stale context"
has "$out" "Readiness:" "ci prints readiness"
out=$(printf '%s\n' '{"jsonrpc":"2.0","id":1,"method":"initialize","params":{}}' '{"jsonrpc":"2.0","id":2,"method":"tools/list"}' '{"jsonrpc":"2.0","id":3,"method":"tools/call","params":{"name":"context_for_files","arguments":{"files":["src/main/java/com/ex/Orders.java"]}}}' | (cd "$T/a" && node $CT mcp))
has "$out" '"context_readiness"' "mcp lists tools"; has "$out" 'docs/context/data.md' "mcp answers context_for_files"

echo "8. Org and hub"
$I --create-org "$T/org" >/dev/null; git -C "$T/org" init -q; git -C "$T/org" add -A; git -C "$T/org" -c user.email=a@b -c user.name=a commit -qm o
$I "$T/b" --tool copilot,claude --org "$T/org" >/dev/null
[ -f "$T/b/.github/instructions/org/org-engineering.instructions.md" ] && [ -f "$T/b/.claude/rules/org/org-engineering.instructions.md" ] && ok "org rules synced for both tools" || bad "org sync"
echo "x" >> "$T/b/.claude/rules/org/org-api.instructions.md"; out=$(cd "$T/b" && node $CT check); has "$out" "Org rules edited in this repo" "edited org rule detected"
$I --create-hub "$T/hub" >/dev/null; (cd "$T/hub" && node scripts/hub.mjs map >/dev/null); has "$(cat "$T/hub/context/system-map.md")" 'generated: { by: "hub.mjs/map"' "hub map is a generated page"

echo "9. Product workspace"
mkrepo "$T/w-svc"; mkrepo "$T/w-ui"; echo '{}' > "$T/w-ui/angular.json"
$I --create-workspace "$T/w-home" --tool copilot,claude --with all >/dev/null
git -C "$T/w-home" add -A; git -C "$T/w-home" -c user.email=a@b -c user.name=a commit -qm home --no-verify
[ -f "$T/w-home/.github/skills/ctx-product/SKILL.md" ] && [ -f "$T/w-home/.claude/skills/ctx-story-start/SKILL.md" ] && ok "home has all skills, per tool" || bad "home skills"
has "$(cat "$T/w-home/.ai-kit/kit.json")" '"workspace"' "home stamp says workspace"
$I "$T/w-svc" --workspace "$T/w-home" --ci azure >/dev/null; $I "$T/w-ui" --workspace "$T/w-home" >/dev/null
[ ! -d "$T/w-svc/.github/skills" ] && [ ! -f "$T/w-svc/.ai-kit/context-tools.cjs" ] && ok "member has no tool copies" || bad "member clean"
has "$(cat "$T/w-home/catalog.json")" '"mfe-remote"' "repos registered in the catalogue with a type"
has "$(cat "$T/w-home/product.code-workspace")" '../w-ui' "workspace file lists the repos"
printf -- '- gone [anchor: src/Gone.java]\n' > "$T/w-svc/AGENTS.md"; git -C "$T/w-svc" add -A
if git -C "$T/w-svc" commit -qm ctx >/dev/null 2>&1; then bad "member commit check from the home repo"; else ok "member commit check from the home repo"; fi
out=$(echo "{\"hook_event_name\":\"SessionStart\",\"session_id\":\"w-$$\",\"cwd\":\"$T/w-home\"}" | node "$T/w-home/$CT" session-start); has "$out" "no context yet: w-ui" "home session start lists repos without context"
P="{\"hook_event_name\":\"PostToolUse\",\"session_id\":\"w2-$$\",\"cwd\":\"$T/w-home\",\"tool_name\":\"Edit\",\"tool_input\":{\"file_path\":\"$T/w-svc/src/main/java/com/ex/Orders.java\"}}"
printf -- '- orders [anchor: src/main/java/com/ex/Orders.java]\n' >> "$T/w-svc/AGENTS.md"
out=$(echo "$P" | node "$T/w-home/$CT" post-edit); has "$out" "w-svc/AGENTS.md" "home hook names a member repo's context line"
out=$(cd "$T/w-home" && node $CT doctor); has "$out" "w-ui: no AGENTS.md yet" "home doctor lists repos"
echo "10. Upgrade from a repo-mode install into the workspace, and away from the old OpenSpec workflow"
mkrepo "$T/w-old"; $I "$T/w-old" --tool claude >/dev/null; mkdir -p "$T/w-old/openspec"; printf 'schema: story-tdd\n' > "$T/w-old/openspec/config.yaml"
out=$($I "$T/w-old" --workspace "$T/w-home"); has "$out" "Run again with --upgrade" "join without --upgrade keeps copies and says so"
$I "$T/w-old" --workspace "$T/w-home" --upgrade >/dev/null
[ ! -d "$T/w-old/.claude/skills/ctx-story-start" ] && ! grep -q context-tools "$T/w-old/.claude/settings.json" 2>/dev/null && ok "join with --upgrade removes the copies" || bad "join with --upgrade"
has "$(cat "$T/w-old/openspec/config.yaml")" "schema: spec-driven" "old story-tdd workflow switched back to OpenSpec default"

echo "11. schema-import from a DDL dump (.sql)"
mkrepo "$T/d"; mkdir -p "$T/d/docs/context/data/tables"; cp "$KIT/tools/fixtures/pg-dump-schema.sql" "$T/d/docs/context/data/schema.sql"
printf -- '---\ntype: Context Page\nstatus: stable\ndimension: data\nowner: x\nverified:\n  - { by: "human:a", at: "2026-11-01" }\n---\n# reports\n\n## Meaning\nOne row per report.\n\n## Unverified\n- maybe\n' > "$T/d/docs/context/data/tables/reports.md"
out=$(cd "$T/d" && node "$KIT/kit/files/.ai-kit/context-tools.cjs" schema-import docs/context/data/schema.sql)
has "$out" "skipped migration-tool tables: public.flyway_schema_history" "flyway history table skipped"
f="$T/d/docs/context/data/tables/reports.md"
grep -q "One row per report." "$f" && grep -q "| customer_id | bigint | no |" "$f" && ok "existing page kept, generated section added" || bad "existing page merge"
has "$(cat "$f")" "status: DRAFT, QUEUED, DONE, FAILED" "enum values listed"
has "$(cat "$f")" "(customer_id) → public.customers (id)" "foreign key from ALTER TABLE read"
has "$(cat "$f")" "template_id" "reference without a foreign key listed"
has "$(cat "$T/d/docs/context/data/tables/reporting.report_runs.md")" "trg_touch" "trigger read"
out=$(cd "$T/d" && node "$KIT/kit/files/.ai-kit/context-tools.cjs" schema-import docs/context/data/schema.sql); has "$out" "Unchanged: 4" "second import changes nothing"
out=$(cd "$T/d" && node "$KIT/kit/files/.ai-kit/context-tools.cjs" schema-import "$KIT/tools/fixtures/dbeaver-ddl.sql" --out docs/context/dbv --dry-run); has "$out" "2 table(s)/view(s), 1 reference(s)" "DB viewer DDL export read"

echo "12. Code map, check and hooks for table pages, review"
J="$T/j"; mkdir -p "$J"; cp -r "$KIT/tools/fixtures/jpa-repo/." "$J"; git -C "$J" init -q; git -C "$J" config user.email t@e; git -C "$J" config user.name T; git -C "$J" add -A; git -C "$J" commit -qm init
TOOL="$KIT/kit/files/.ai-kit/context-tools.cjs"
out=$(cd "$J" && node "$TOOL" schema-import docs/context/data/schema.sql)
has "$out" "4 entities (3 matched to a table), 1 repository" "entities and repositories found"
has "$out" "public.orders: coupon_id" "only the unanswered reference is a question"
o="$(cat "$J/docs/context/data/tables/public.orders.md")"; c="$(cat "$J/docs/context/data/tables/public.customers.md")"
has "$o" 'Entity `Order` \[anchor: src/main/java/com/ex/orders/Order.java\]' "entity linked with an anchor"
has "$o" 'Repository `OrderRepository`' "repository linked"
has "$o" 'customer_id → public.customers (`Order.customer`)' "reference known only from code"
grep -A3 "### Look like references" <<<"$o" | grep -q customer_id && bad "code reference no longer asked about" || ok "code reference no longer asked about"
has "$o" 'status: NEW, PAID, CANCELLED (enum `OrderStatus`, stored as text)' "allowed values from a Java enum"
has "$c" 'tier: stored as a number, 0 = BRONZE' "ORDINAL enum flagged"
has "$c" 'emailAddress → email' "field named differently"
has "$o" 'maps column discount_code, which this table does not have' "entity column missing from the schema"
has "$o" 'SQL that names it: \[anchor: src/main/java/com/ex/orders/ReportService.java\]' "SQL string found"
grep -q OrderTest "$J/docs/context/data/tables/public.orders.md" && bad "test code left out" || ok "test code left out"
has "$(cat "$J/docs/context/data/tables/public.order_lines.md")" 'Entity `OrderLine` \[anchor: src/main/kotlin' "Kotlin entity"
has "$(cat "$J/docs/context/data/index.md")" '`ArchivedOrder` (table archived_orders)' "entity without a table listed"
git -C "$J" add -A; git -C "$J" commit -qm pages
python3 - "$J/src/main/java/com/ex/orders/Order.java" <<'PY'
import sys; p=sys.argv[1]; s=open(p).read()
s=s.replace('    @Column(name = "discount_code")\n    private String discount;    // the column is not in the schema export','    @Column(name = "legacy_ref")\n    private String legacyRef;')
open(p,'w').write(s)
PY
git -C "$J" add -A; out=$(cd "$J" && node "$TOOL" check --staged); has "$out" "1 table page(s) out of date" "commit check: page out of date with the code"
out=$(echo "{\"hook_event_name\":\"PostToolUse\",\"session_id\":\"j1-$$\",\"cwd\":\"$J\",\"tool_name\":\"Edit\",\"tool_input\":{\"file_path\":\"$J/src/main/java/com/ex/orders/Order.java\"}}" | node "$TOOL" post-edit)
has "$out" "run node .ai-kit/context-tools.cjs schema-import" "post-edit: run the import, not a hand edit"
out=$(echo "{\"hook_event_name\":\"Stop\",\"session_id\":\"j1-$$\",\"cwd\":\"$J\"}" | node "$TOOL" stop)
has "$out" "RUN node .ai-kit/context-tools.cjs schema-import" "stop: asks the agent to run the import"
grep -q "ArchivedOrder" <<<"$out" && bad "stop: only problems in edited files" || ok "stop: only problems in edited files"
sed -i 's/^status: draft/status: stable/; s/^generated: .*/generated: { by: "context-tools\/schema-import", at: "2026-01-01" }/; s/^verified: \[\]/verified:\n  - { by: "human:a", at: "2026-01-02" }/' "$J/docs/context/data/tables/public.orders.md"
(cd "$J" && node "$TOOL" schema-import docs/context/data/schema.sql >/dev/null)
grep -q 'at: "2026-01-01" }' "$J/docs/context/data/tables/public.orders.md" && grep -q "legacy_ref" "$J/docs/context/data/tables/public.orders.md" && ok "code change refreshes the page, keeps the review" || bad "code change keeps the review"
sed -i 's/^    status character varying(20) NOT NULL,/    status character varying(30) NOT NULL,/' "$J/docs/context/data/schema.sql"
(cd "$J" && node "$TOOL" schema-import docs/context/data/schema.sql >/dev/null)
grep -q 'at: "2026-01-01" }' "$J/docs/context/data/tables/public.orders.md" && bad "structure change resets the review" || ok "structure change resets the review"
git -C "$J" add -A; git -C "$J" commit -qm export
printf 'alter table orders add column note text;\n' > "$J/src/main/resources/db/migration/V3__note.sql"; git -C "$J" add -A
out=$(cd "$J" && node "$TOOL" check --staged); has "$out" "Migration changed (V3__note.sql) but docs/context/data/schema.sql did not" "migration without a new export"
out=$(cd "$J" && node "$TOOL" review docs/context/data/tables --by a 2>&1 || true); has "$out" "run this in your own terminal" "review refuses without a terminal"
if command -v script >/dev/null; then
  sed -i 's/<What one row represents, who writes it, who reads it. People write this part.>/One customer./' "$J/docs/context/data/tables/public.customers.md"
  out=$(cd "$J" && script -qec "node $TOOL review docs/context/data/tables --by 'B K'" /dev/null <<< "y")
  has "$out" 'order_lines.md: "Meaning" is still the template text' "review refuses an unwritten page"
  f="$(cat "$J/docs/context/data/tables/public.customers.md")"
  has "$f" '  - { by: "human:B K", at: ' "review records the event"
  has "$f" "^status: stable" "review sets stable"
  grep -q "<Values with special meaning" <<<"$f" && bad "review removes unused template lines" || ok "review removes unused template lines"
fi
out=$(cd "$J" && node "$TOOL" doctor); has "$out" "3 table page(s), 3 linked to code" "doctor: data line"

echo "13. Version stamp records no address unless asked"
S="$T/src"; mkrepo "$S"; node "$KIT/kit/install.mjs" "$S" --tool copilot >/dev/null; [ -f "$S/.ai-kit/kit.json" ] && ok "stamp written" || bad "stamp written"
grep -q '"source"' "$S/.ai-kit/kit.json" && bad "no address by default" || ok "no address by default"
node "$KIT/kit/install.mjs" "$S" --upgrade --source "https://u:secret@git.example.com/team/ai-context-kit" >/dev/null
has "$(cat "$S/.ai-kit/kit.json")" '"source": "https://git.example.com/team/ai-context-kit"' "--source recorded without credentials"
node "$KIT/kit/install.mjs" "$S" --upgrade >/dev/null
has "$(cat "$S/.ai-kit/kit.json")" 'git.example.com/team/ai-context-kit' "--source kept on upgrade"

echo "14. Setup planner: scan, plan, apply, run again, upgrade, repos on their own"
W="$T/ws"; mkdir -p "$W"; SETUP="$KIT/kit/setup.mjs"
for n in svc-a ui-b own-c dirty-d; do mkrepo "$W/$n"; done
printf '<project/>\n' > "$W/svc-a/pom.xml"; echo '{}' > "$W/ui-b/angular.json"; printf 'trigger: [main]\n' > "$W/svc-a/azure-pipelines.yml"
for n in svc-a ui-b own-c dirty-d; do git -C "$W/$n" add -A; git -C "$W/$n" commit -qm init --no-verify --allow-empty; done
node "$KIT/kit/install.mjs" "$W/own-c" --tool copilot >/dev/null
python3 - "$W/own-c/.ai-kit/kit.json" <<'PY'
import json,sys; p=sys.argv[1]; j=json.load(open(p)); j['version']='2.1.0'; json.dump(j,open(p,'w'),indent=2)
PY
git -C "$W/own-c" add -A; git -C "$W/own-c" commit -qm kit --no-verify; echo wip > "$W/dirty-d/wip.txt"
out=$(node "$SETUP" scan --root "$W"); has "$out" "own-c .*own copy, kit 2.1.0 (older)" "scan: older own copy"
has "$out" "own pipeline: azure-pipelines.yml" "scan: finds the repo's own pipeline"
has "$out" "Suggested: --setup workspace --home product-context" "scan: suggests a workspace"
out=$(node "$SETUP" plan --root "$W" --tools copilot,claude --ci existing)
has "$out" "1. product-context: Create the home repo" "plan: creates the home repo first"
has "$out" "own-c: Move into the workspace" "plan: moves an own copy into the workspace"
has "$out" "skipped dirty-d: has uncommitted changes" "plan: skips a repo with uncommitted changes"
has "$out" "ci-step-member-azure.yml" "plan: existing pipeline gets the snippet, not a new file"
grep -q -- "--ci" <<<"$out" && bad "plan: no pipeline file unless asked" || ok "plan: no pipeline file unless asked"
out=$(node "$SETUP" apply --root "$W" --tools copilot,claude 2>&1 || true); has "$out" "Add --yes to run these steps" "apply needs --yes"
[ -d "$W/product-context" ] && bad "apply without --yes changes nothing" || ok "apply without --yes changes nothing"
out=$(node "$SETUP" apply --root "$W" --tools copilot,claude --yes 2>&1); has "$out" "product-context: Result: 0 problem(s)" "apply: doctor clean in the home repo"
[ "$(git -C "$W/svc-a" config core.hooksPath)" = "../product-context/.githooks" ] && ok "apply: commit check linked" || bad "apply: commit check linked"
[ ! -f "$W/own-c/.ai-kit/context-tools.cjs" ] && ok "apply: own copy removed" || bad "apply: own copy removed"
out=$(node "$SETUP" plan --root "$W" --tools copilot,claude); has "$out" "Nothing to install or upgrade" "run again: nothing left"
python3 - "$W/product-context/.ai-kit/kit.json" <<'PY'
import json,sys; p=sys.argv[1]; j=json.load(open(p)); j['version']='2.1.0'; json.dump(j,open(p,'w'),indent=2)
PY
git -C "$W/product-context" add -A; git -C "$W/product-context" commit -qm home --no-verify
out=$(node "$SETUP" plan --root "$W"); has "$out" "product-context: Upgrade the kit 2.1.0 → " "plan: upgrades an older home repo"
out=$(node "$SETUP" plan --root "$W" --json); has "$out" '"label": "Upgrade the kit 2.1.0' "plan --json for agents"
V="$T/solo"; mkdir -p "$V"; mkrepo "$V/one"; git -C "$V/one" add -A; git -C "$V/one" commit -qm init --no-verify --allow-empty
out=$(node "$SETUP" apply --root "$V" --setup repo --tools codex --product-context no --yes 2>&1); has "$out" "one: Install the kit for codex" "repo setup: installs in the repo"
[ -f "$V/one/.ai-kit/context-tools.cjs" ] && [ -d "$V/one/.agents/skills/ctx-setup" ] && ok "repo setup: tool and /ctx-setup skill" || bad "repo setup: tool and /ctx-setup skill"
out=$(node "$SETUP" plan --root "$V" --setup bogus 2>&1 || true); has "$out" 'setup must be "workspace" or "repo"' "bad choices are refused"

git -C "$V/one" add -A; git -C "$V/one" commit -qm kit --no-verify; mkrepo "$V/two"; git -C "$V/two" commit -qm init --no-verify --allow-empty
out=$(node "$SETUP" scan --root "$V"); has "$out" "Suggested: --setup workspace" "second repo: suggests moving to a workspace"
out=$(node "$SETUP" plan --root "$V"); has "$out" "one: Move into the workspace" "second repo: plan moves the first repo in"
has "$out" "Product pages: /ctx-product in product-context" "workspace chosen: product context on by default"

echo "15. Product pages in stories, page reads, branch and PR convention"
P="$T/prod"; mkdir -p "$P"; mkrepo "$P/orders"; mkdir -p "$P/orders/src"; echo x > "$P/orders/src/Svc.java"; git -C "$P/orders" add -A; git -C "$P/orders" commit -qm code --no-verify
node "$KIT/kit/setup.mjs" apply --root "$P" --setup workspace --tools claude,copilot --product-context yes --yes >/dev/null 2>&1
[ "$(cat "$P/product-context/CLAUDE.md" 2>/dev/null)" = "@AGENTS.md" ] && ok "home repo gets CLAUDE.md for Claude Code" || bad "home repo gets CLAUDE.md for Claude Code"
grep -q '"matcher": "Edit|Write|MultiEdit|NotebookEdit|Read"' "$P/product-context/.claude/settings.json" && ok "Claude Code after-tool hook runs on edits and reads (reads feed usage)" || bad "Claude Code after-tool hook runs on edits and reads (reads feed usage)"
mkdir -p "$P/product-context/context/flows"; printf '# Flow\n1. orders publishes OrderVoided [anchor: orders:src/Svc.java]\n' > "$P/product-context/context/flows/cancel.md"
HT="$P/product-context/.ai-kit/context-tools.cjs"
out=$(node "$HT" pages-for src/Svc.java --repo "$P/orders"); has "$out" "../product-context/context/flows/cancel.md" "pages-for lists the product flow page"
echo "{\"hook_event_name\":\"PostToolUse\",\"session_id\":\"r1\",\"cwd\":\"$P/product-context\",\"tool_name\":\"Read\",\"tool_input\":{\"file_path\":\"$P/product-context/context/flows/cancel.md\"}}" | node "$HT" post-edit >/dev/null
out=$(node "$HT" usage --repo "$P/product-context"); has "$out" "1 chat(s)  context/flows/cancel.md" "usage counts page reads"
has "$out" "Never read" "usage lists pages nobody read"
printf '# Platform\nAuth.\n' > "$P/product-context/context/platform-auth.md"; mkdir -p "$P/orders/docs/context"; printf '# Traps\n' > "$P/orders/docs/context/known-traps.md"
python3 -c 'import json,sys; p=sys.argv[1]; print(json.dumps({"hook_event_name":"PostToolUse","session_id":"r2","cwd":p+"/product-context","tool_name":"Bash","tool_input":{"command":"cd "+p+"/orders && tail -n +1 AGENTS.md docs/context/known-traps.md ../product-context/context/flows/*.md && cat > ../product-context/context/platform-auth.md"}}))' "$P" | node "$HT" post-edit >/dev/null
out=$(node "$HT" usage --repo "$P/product-context"); has "$out" "2 chat(s)  context/flows/cancel.md" "usage counts pages read through the shell (cd, glob)"
echo "$out" | grep -q "chat(s)  context/platform-auth.md" && bad "a page written with > is not counted as read" || ok "a page written with > is not counted as read"
out=$(node "$HT" usage --repo "$P/orders"); has "$out" "1 chat(s)  docs/context/known-traps.md" "shell reads are logged in the page's own repo"
echo "{\"session_id\":\"r3\",\"cwd\":\"$P/orders\",\"toolName\":\"bash\",\"toolArgs\":\"{\\\"command\\\":\\\"sed -i s/a/b/ docs/context/known-traps.md\\\"}\"}" | node "$HT" post-edit >/dev/null
out=$(node "$HT" usage --repo "$P/orders"); has "$out" "1 chat(s)  docs/context/known-traps.md" "sed -i is an edit, not a read (Copilot format)"
out=$(node "$HT" conventions name --type bugfix --id 812 --summary "Price is null for archived items" --repo "$P/orders")
has "$out" "branch:    bugfix/812-price-is-null-archived-items" "convention: branch name"
has "$out" "title:     fix: 812 Price is null for archived items" "convention: title"
out=$(node "$HT" conventions type --work-item-type Bug --found-in Production --repo "$P/orders"); has "$out" "hotfix" "convention: production bug is a hotfix"
out=$(node "$HT" conventions check-branch release_20 --repo "$P/orders"); has "$out" "exempt" "convention: promotion branch exempt"
git -C "$P/orders" checkout -q -b quick-fix; echo y >> "$P/orders/src/Svc.java"; git -C "$P/orders" add -A
out=$(cd "$P/orders" && node "$HT" check --staged --repo .); has "$out" 'Naming: branch "quick-fix" does not follow' "commit check warns about the branch name"
out=$(cd "$P/orders" && SYSTEM_PULLREQUEST_SOURCEBRANCH=refs/heads/feature/9-x AI_KIT_PR_TITLE="fix: 9 x" node "$HT" ci --repo .); has "$out" "branch says feature but the title says bugfix" "pull request check compares branch and title"
O="$T/org2"; node "$KIT/kit/install.mjs" --create-org "$O" >/dev/null; git -C "$O" init -q; git -C "$O" add -A; git -C "$O" -c user.email=t@e -c user.name=T commit -qm org
python3 - "$O/conventions.json" <<'PY'
import json,sys; p=sys.argv[1]; j=json.load(open(p)); j['check']='block'; json.dump(j,open(p,'w'),indent=2)
PY
git -C "$O" add -A; git -C "$O" -c user.email=t@e -c user.name=T commit -qm block
S2="$T/orgrepo"; mkrepo "$S2"; node "$KIT/kit/install.mjs" "$S2" --org "$O" >/dev/null 2>&1
grep -q '"check": "block"' "$S2/.ai-kit/conventions.json" && grep -q '"_source"' "$S2/.ai-kit/conventions.json" && ok "org convention synced into the repo" || bad "org convention synced into the repo"
U="$T/upg"; mkrepo "$U"; node "$KIT/kit/install.mjs" "$U" --tool claude >/dev/null 2>&1
python3 - "$U/.claude/settings.json" <<'PY'
import json,sys; p=sys.argv[1]; j=json.load(open(p))
for e in j['hooks']['PostToolUse']: e['matcher']='Edit|Write|MultiEdit|NotebookEdit|Read|Bash|Glob'
j['hooks']['PostToolUse'].append({'matcher':'Bash','hooks':[{'type':'command','command':'echo team-hook'}]})
json.dump(j,open(p,'w'),indent=2)
PY
git -C "$U" add -A; git -C "$U" commit -qm kit --no-verify; node "$KIT/kit/install.mjs" "$U" --upgrade >/dev/null 2>&1
grep -q '"Edit|Write|MultiEdit|NotebookEdit|Read"' "$U/.claude/settings.json" && ! grep -q 'Read|Bash|Glob' "$U/.claude/settings.json" && grep -q 'team-hook' "$U/.claude/settings.json" && ok "upgrade refreshes kit hooks, keeps the team's own" || bad "upgrade refreshes kit hooks, keeps the team's own"

echo "16. Names check, product pages from services, schema ownership, data across services"
N="$T/names"; mkdir -p "$N"
for r in orders billing; do mkrepo "$N/$r"; mkdir -p "$N/$r/src/main/resources/db/migration"; done
cat > "$N/orders/src/main/java/com/ex/OrderService.java" <<'EOF'
class OrderService { void place() { publish("OrderCreated"); } void remove(Long id) { } }
EOF
printf 'CREATE TABLE orders.orders (id bigint, status int);\nCREATE TABLE payments.payment (id bigint, order_id bigint);\nALTER TABLE audit.audit_log ADD COLUMN order_id bigint;\n' > "$N/orders/src/main/resources/db/migration/V1__init.sql"
printf 'CREATE TABLE billing.invoices (id bigint, order_id bigint);\nALTER TABLE audit.audit_log ADD COLUMN invoice_id bigint;\n' > "$N/billing/src/main/resources/db/migration/V1__init.sql"
printf 'package com.ex;\n@Entity\n@Table(schema = "orders", name = "orders")\npublic class OrderView { @Id Long id; Integer status; }\n' > "$N/billing/src/main/java/com/ex/OrderView.java"
mkdir -p "$N/orders/docs/context/data/orders" "$N/orders/docs/context/data/payments"
printf 'CREATE TABLE orders.orders (id bigint NOT NULL, status integer NOT NULL);\n' > "$N/orders/docs/context/data/orders/schema.sql"
printf 'CREATE TABLE payments.payment (id bigint NOT NULL, order_id bigint NOT NULL);\n' > "$N/orders/docs/context/data/payments/schema.sql"
printf '# Traps\n1. `OrderService.remove` hard-deletes; never use it for customers.\n2. `NoSuchThing` is planned. <!-- names: ignore NoSuchThing -->\n' > "$N/orders/docs/context/known-traps.md"
for r in orders billing; do git -C "$N/$r" add -A; git -C "$N/$r" commit -qm code --no-verify; done
node "$KIT/kit/setup.mjs" apply --root "$N" --setup workspace --tools claude --product-context yes --with all --yes >/dev/null 2>&1
NT="$N/product-context/.ai-kit/context-tools.cjs"
(cd "$N/orders" && node "$NT" schema-import docs/context/data/orders/schema.sql --out docs/context/data/orders >/dev/null && node "$NT" schema-import docs/context/data/payments/schema.sql --out docs/context/data/payments >/dev/null)
git -C "$N/orders" add -A; git -C "$N/orders" commit -qm "kit and exports" --no-verify
git -C "$N/billing" add -A; git -C "$N/billing" commit -qm "kit" --no-verify
mkdir -p "$N/product-context/context/flows" "$N/product-context/context/data"
printf '# Placing an order\n1. orders publishes `OrderCreated`; billing listens for it.\n' > "$N/product-context/context/flows/placing.md"
printf '# Data across services\n- `orders.status` is read by billing through `OrderView`.\n- `billing.invoices.order_id` stores `orders.id`.\n' > "$N/product-context/context/data/across-services.md"
git -C "$N/product-context" add -A; git -C "$N/product-context" commit -qm pages --no-verify
out=$(node "$NT" names --repo "$N/orders"); has "$out" "0 not found in the code" "names: every page name found (ignore comment, other repos, table and column in a migration)"
out=$(cd "$N/orders" && node "$NT" check --repo .); echo "$out" | grep -q "names \`" && bad "plain check: no name warnings when all names exist" || ok "plain check: no name warnings when all names exist"
sed -i 's/ void remove(Long id) { }//' "$N/orders/src/main/java/com/ex/OrderService.java"; git -C "$N/orders" add -A
out=$(cd "$N/orders" && node "$NT" check --staged --repo .); has "$out" "known-traps.md:2  names \`OrderService.remove\`, which this change removes" "commit: a page names a method the change removes"
git -C "$N/orders" reset -q --hard
sed -i 's/OrderCreated/OrderPlaced/' "$N/orders/src/main/java/com/ex/OrderService.java"; git -C "$N/orders" add -A
out=$(cd "$N/orders" && node "$NT" check --staged --repo .); has "$out" "product-context:context/flows/placing.md:2  names \`OrderCreated\`, which this change removes" "commit: a product page names an event the service renames"
git -C "$N/orders" commit -qm rename --no-verify
out=$(cd "$N/orders" && node "$NT" check --base HEAD~1 --repo .); has "$out" "placing.md:2  names \`OrderCreated\`" "pull request check: the same, against the target branch"
printf '# Notes\n- `GhostService` does the work.\n' > "$N/orders/docs/context/notes.md"; git -C "$N/orders" add -A
out=$(cd "$N/orders" && node "$NT" check --staged --repo .); has "$out" "notes.md:2  names \`GhostService\`, which the code does not have" "commit: a new page naming code that does not exist"
git -C "$N/orders" reset -q --hard
printf 'ALTER TABLE orders.orders DROP COLUMN status;\n' > "$N/orders/src/main/resources/db/migration/V2__drop.sql"
sed -i 's/, status integer NOT NULL//' "$N/orders/docs/context/data/orders/schema.sql"; git -C "$N/orders" add -A
out=$(cd "$N/orders" && node "$NT" check --staged --repo .); has "$out" "across-services.md:2  names \`orders.status\`, which this change removes" "data across services: dropping a column another service reads"
echo "$out" | grep -q "but docs/context/data/payments/schema.sql did not" && bad "two schemas in one service: a migration warns only for its own export" || ok "two schemas in one service: a migration warns only for its own export"
git -C "$N/orders" reset -q --hard
out=$(node "$NT" schemas --repo "$N/product-context")
has "$out" "orders: owned by orders" "schemas: owner from the migrations"
has "$out" "read by: billing" "schemas: a reader from its entities"
has "$out" "payments: owned by orders" "schemas: a second schema of the same service"
has "$out" "audit: changed by billing, orders: shared" "schemas: a schema several services change"
node "$NT" schemas --write --repo "$N/product-context" >/dev/null; grep -q '"schema": "orders"' "$N/product-context/catalog.json" && ok "schemas --write records them in catalog.json" || bad "schemas --write records them in catalog.json"
printf 'ALTER TABLE orders.orders ADD COLUMN invoiced boolean;\nALTER TABLE audit.audit_log ADD COLUMN note text;\n' > "$N/billing/src/main/resources/db/migration/V2__x.sql"; git -C "$N/billing" add -A
out=$(cd "$N/billing" && node "$NT" check --staged --repo .)
has "$out" 'catalog.json says schema "orders" belongs to orders' "a migration changing another service's schema warns"
has "$out" "a schema several repos change" "a migration changing a shared schema points to the home repo"
git -C "$N/billing" reset -q --hard
out=$(node "$NT" pages-for src/main/java/com/ex/OrderService.java --repo "$N/orders"); has "$out" "(names it)" "pages-for lists pages that name the file's class"
out=$(node "$NT" readiness --repo "$N/orders"); has "$out" "name the code they describe" "readiness counts named statements as traceable"
printf '# Old\n- `RetiredThing` used to run nightly.\n' > "$N/product-context/context/old.md"
out=$(cd "$N/product-context" && node scripts/hub.mjs check || true); has "$out" "names \`RetiredThing\`, which no cloned repo has" "hub check lists names no repo has"

printf '# Billing\n- billing listens for `OrderView`, not `OrderCancelledGhost`.\n' > "$N/billing/docs-negation.md"; mkdir -p "$N/billing/docs/context"; mv "$N/billing/docs-negation.md" "$N/billing/docs/context/events.md"
out=$(node "$NT" names --repo "$N/billing"); echo "$out" | grep -q "OrderCancelledGhost" && bad "a name written as 'not \`X\`' need not exist" || ok "a name written as 'not \`X\`' need not exist"
mkdir -p "$N/billing/docs/context/data/billing"; printf 'CREATE TABLE billing.invoices (id bigint NOT NULL, order_id bigint NOT NULL);\n' > "$N/billing/docs/context/data/billing/schema.sql"
out=$(cd "$N/billing" && node "$NT" schema-import docs/context/data/billing/schema.sql --out docs/context/data/billing); git -C "$N/billing" add -A; git -C "$N/billing" commit -qm "billing export" --no-verify
out=$(cd "$N/billing" && node "$NT" check --repo .); echo "$out" | grep -q "OrderView maps table" && bad "a reader's entity on another service's schema is not a mismatch" || ok "a reader's entity on another service's schema is not a mismatch"
printf 'ALTER TABLE orders.orders ADD COLUMN invoiced boolean;\n' > "$N/billing/src/main/resources/db/migration/V3__o.sql"; git -C "$N/billing" add -A
out=$(cd "$N/billing" && node "$NT" check --staged --repo .); echo "$out" | grep -q "but docs/context/data/billing/schema.sql did not" && bad "a migration on another service's schema does not ask for our export" || ok "a migration on another service's schema does not ask for our export"
git -C "$N/billing" reset -q --hard

echo "17. External services: context packs"
X="$T/ext"; mkrepo "$X/ciam"; mkdir -p "$X/ciam/docs/context/consumers" "$X/ciam/src/main/resources/openapi"
printf -- '---\naudience: consumers\nstatus: stable\n---\n# ciam\n- Ask `PermissionDecision` via POST /permissions/check. [anchor: src/main/java/com/ex/Internal.java]\n' > "$X/ciam/docs/context/consumers/README.md"
printf -- '---\nstatus: stable\n---\n# Internals\n- `PolicyCacheWarmer` runs hourly.\n' > "$X/ciam/docs/context/internals.md"
printf 'openapi: 3.0.0\ninfo: { title: ciam, version: 1.4.0 }\npaths:\n  /permissions/check:\n    post: { requestBody: { content: { application/json: { schema: { properties: { subject: {}, permission: {}, resource: {} } } } } } }\n' > "$X/ciam/src/main/resources/openapi/ciam-openapi.yaml"
git -C "$X/ciam" add -A; git -C "$X/ciam" commit -qm docs --no-verify
PUB="$X/org-context/external/ciam-service"
out=$(node "$NT" pack --repo "$X/ciam" --name ciam-service --version 1.4.0 --out "$PUB")
has "$out" "README.md" "pack: takes the pages marked audience: consumers"
[ -f "$PUB/api/ciam-openapi.yaml" ] && ok "pack: takes the API contract" || bad "pack: takes the API contract"
[ -f "$PUB/pages/internals.md" ] && bad "pack: leaves internal pages out" || ok "pack: leaves internal pages out"
grep -q '"version": "1.4.0"' "$PUB/pack.json" && ok "pack: writes pack.json with the version" || bad "pack: writes pack.json with the version"
grep -q "anchor:" "$PUB/README.md" && bad "pack: drops anchors into the provider's code" || ok "pack: drops anchors into the provider's code"
printf -- '---\naudience: consumers\n---\n# Keys\n- client_secret: s3cr3tvalue99\n' > "$X/ciam/docs/context/consumers/keys.md"
out=$(node "$NT" pack --repo "$X/ciam" --out "$X/tmp-pack" || true); has "$out" "Refused" "pack: refuses a page that holds a secret"
rm "$X/ciam/docs/context/consumers/keys.md"
# The consumer: the names-check workspace from section 16 calls it.
mkdir -p "$N/product-context/context/external"; cp -r "$PUB" "$N/product-context/context/external/ciam-service"
printf '# How we call ciam-service\n- `OrderService` asks it before cancelling; decisions cached 60 s.\n' > "$N/product-context/context/external/ciam-service/our-usage.md"
python3 - "$N/product-context/catalog.json" "$PUB" <<'EOF'
import json, sys
c = json.load(open(sys.argv[1])); c['external'] = [{"name": "ciam-service", "owner": "platform-team", "pack": "context/external/ciam-service", "source": sys.argv[2], "version": "1.4.0", "calledBy": ["orders"]}]
json.dump(c, open(sys.argv[1], 'w'), indent=2)
EOF
git -C "$N/product-context" add -A; git -C "$N/product-context" commit -qm "ciam pack" --no-verify
out=$(node "$NT" external --repo "$N/product-context"); has "$out" "ciam-service: pack 1.4.0" "external: lists the pack and its version"; has "$out" "up to date with" "external: compares with the published source"
out=$(node "$NT" names --repo "$N/orders"); echo "$out" | grep -q "PermissionDecision" && bad "names check skips the provider's names in a pack" || ok "names check skips the provider's names in a pack"
out=$(cd "$N/orders" && node "$NT" check --repo .); echo "$out" | grep -q "ERROR" && bad "a pack's anchors are not checked against our code" || ok "a pack's anchors are not checked against our code"
sed -i 's/OrderService/OrderServiceGone/' "$N/product-context/context/external/ciam-service/our-usage.md"
out=$(node "$NT" names --repo "$N/orders"); has "$out" "our-usage.md:2  names \`OrderServiceGone\`" "names check covers our-usage.md (our code)"
git -C "$N/product-context" checkout -q -- .
printf -- '- On a 5xx, deny (fail closed).\n' >> "$X/ciam/docs/context/consumers/README.md"; git -C "$X/ciam" commit -qam "fail closed" --no-verify
node "$NT" pack --repo "$X/ciam" --name ciam-service --version 1.5.0 --out "$PUB" >/dev/null
out=$(node "$NT" external --repo "$N/product-context"); has "$out" "has 1.5.0" "external: says when the source has a newer version"
out=$(node "$NT" external ciam-service --sync --repo "$N/product-context"); has "$out" "1.4.0 → 1.5.0" "external --sync updates the copy"
grep -q "fail closed" "$N/product-context/context/external/ciam-service/README.md" && ok "the copy has the new rule" || bad "the copy has the new rule"
grep -q '"version": "1.5.0"' "$N/product-context/catalog.json" && ok "external --sync records the version in catalog.json" || bad "external --sync records the version in catalog.json"
[ -f "$N/product-context/context/external/ciam-service/our-usage.md" ] && ok "external --sync keeps our-usage.md" || bad "external --sync keeps our-usage.md"
sed -i 's/subject: {}/subjectId: {}/' "$X/ciam/src/main/resources/openapi/ciam-openapi.yaml"; git -C "$X/ciam" commit -qam "subjectId" --no-verify
node "$NT" pack --repo "$X/ciam" --name ciam-service --version 1.6.0 --out "$PUB" >/dev/null; node "$NT" external ciam-service --sync --repo "$N/product-context" >/dev/null
printf -- '- We send the user id as `subjectId`.\n' >> "$N/product-context/context/external/ciam-service/our-usage.md"; git -C "$N/product-context" add -A; git -C "$N/product-context" commit -qm "1.6.0" --no-verify
out=$(node "$NT" names --repo "$N/orders"); echo "$out" | grep -q "subjectId" && bad "a field in the pack's contract counts as existing" || ok "a field in the pack's contract counts as existing"
sed -i 's/subjectId: {}/subjectRef: {}/' "$X/ciam/src/main/resources/openapi/ciam-openapi.yaml"; git -C "$X/ciam" commit -qam "rename" --no-verify
node "$NT" pack --repo "$X/ciam" --name ciam-service --version 2.0.0 --out "$PUB" >/dev/null; node "$NT" external ciam-service --sync --repo "$N/product-context" >/dev/null
out=$(node "$NT" names --repo "$N/orders"); has "$out" "our-usage.md:3  names \`subjectId\`" "after an update renames a field, our-usage.md naming the old one warns"
git -C "$N/product-context" add -A
out=$(cd "$N/product-context" && node "$NT" check --staged --repo .); has "$out" "names \`subjectId\`, which this change removes" "committing the update warns about our pages naming the removed field"
(cd "$N/product-context" && node scripts/hub.mjs map >/dev/null); grep -q "External services (not ours)" "$N/product-context/context/system-map.md" && ok "system map lists external services" || bad "system map lists external services"
out=$(cd "$N/product-context" && node scripts/hub.mjs status); has "$out" "external: pack 2.0.0" "hub status shows the pack version"

echo "18. next, export commands, endpoints, product flow size"
out=$(node "$NT" next --repo "$N/product-context"); has "$out" "Next:" "next: names one next step"
has "$out" "confirm the schema owners" "next: asks to confirm schema owners proposed from the migrations"
out=$(node "$NT" schemas --repo "$N/product-context"); has "$out" "pg_dump --schema-only --no-owner --no-privileges -n audit" "schemas: prints the export command per schema"
has "$out" "✓ billing: exported (../billing/docs/context/data/billing/schema.sql)" "schemas: each export goes to its owner's folder"
mkdir -p "$N/orders/src/main/java/com/ex/web" "$N/orders/docs/context"
printf 'package com.ex.web;\n@RestController\n@RequestMapping("/api/orders")\npublic class OrderController {\n  @PostMapping("/{id}/cancel") public void cancel() {}\n  @GetMapping public void list() {}\n}\n' > "$N/orders/src/main/java/com/ex/web/OrderController.java"
printf '# Cancelling\n- The UI calls `POST /api/orders/{orderId}/cancel`; lists come from `GET /api/orders`.\n' > "$N/orders/docs/context/cancelling.md"
git -C "$N/orders" add -A; git -C "$N/orders" commit -qm "controller" --no-verify
out=$(node "$NT" names --repo "$N/orders"); echo "$out" | grep -q "api/orders" && bad "endpoints: paths found in controller mappings (class prefix + method)" || ok "endpoints: paths found in controller mappings (class prefix + method)"
sed -i 's#"/{id}/cancel"#"/{id}/void"#' "$N/orders/src/main/java/com/ex/web/OrderController.java"; git -C "$N/orders" add -A
out=$(cd "$N/orders" && node "$NT" check --staged --repo .); has "$out" "names \`POST /api/orders/{orderId}/cancel\`, which this change removes" "endpoints: a changed path warns about the page that names it"
git -C "$N/orders" reset -q --hard
python3 -c "print('# Long flow'); [print(f'{i}. step {i}') for i in range(70)]" > "$N/product-context/context/flows/long.md"
out=$(cd "$N/product-context" && node "$NT" check --repo .); has "$out" "context/flows/long.md  is 71 lines" "a long product flow warns: hand-offs only"
rm "$N/product-context/context/flows/long.md"

echo "19. In-depth pages: the menu and next"
out=$(node "$NT" pages --repo "$N/orders"); has "$out" "In-depth pages for orders (service)" "pages: knows the kind of repo"
has "$out" "○ api" "pages: lists a missing page"; has "$out" "area cancelling" "pages: lists the repo's area pages"
python3 - "$N/product-context/catalog.json" <<'EOF'
import json, sys
c = json.load(open(sys.argv[1]))
for r in c['repos']:
    r['description'] = r.get('description') or 'x'; r['owner'] = 'team'
    if r['name'] == 'billing': r['calls'] = ['orders']
for x in c.get('schemas', []): x['confirmed'] = True
json.dump(c, open(sys.argv[1], 'w'), indent=2)
EOF
printf '# Placing\n1. billing reads it. → orders/docs/context/placing-orders.md\n' > "$N/product-context/context/flows/placing2.md"
for r in orders billing; do [ -f "$N/$r/AGENTS.md" ] || printf '# %s\n' "$r" > "$N/$r/AGENTS.md"; done
out=$(node "$NT" next --repo "$N/product-context"); has "$out" "/ctx-deep api  (in orders)" "next: the API page of a service other repos call"
has "$out" "/ctx-deep area placing-orders  (in orders)" "next: the area page a product flow links to"
rm "$N/product-context/context/flows/placing2.md"
[ -f "$KIT/kit/files/.github/skills/ctx-deep/SKILL.md" ] && grep -q "Recommended for the next stories" "$KIT/kit/files/.github/skills/ctx-deep/SKILL.md" && ok "/ctx-deep starts with the menu" || bad "/ctx-deep starts with the menu"

echo "20. Bugs, code review, staying on track"
S="$KIT/kit/files/.github/skills"; O="$KIT/kit/optional/skills"
grep -q "failing test first" "$O/ctx-bug-start/SKILL.md" && grep -q "Propose, then wait" "$O/ctx-bug-start/SKILL.md" && ok "/ctx-bug-start: reproduce first, approval before code" || bad "/ctx-bug-start steps"
grep -q "conventions type --work-item-type Bug" "$O/ctx-bug-start/SKILL.md" && ok "/ctx-bug-start: hotfix or bugfix from the convention" || bad "/ctx-bug-start convention"
grep -q "check --base" "$O/ctx-pr-review/SKILL.md" && grep -q "Never write \"approved\"" "$O/ctx-pr-review/SKILL.md" && ok "/ctx-pr-review: runs the checks, never approves" || bad "/ctx-pr-review"
grep -q "not part of it" "$S/ctx-story/SKILL.md" && grep -q "## Staying on track" "$O/ctx-story-start/SKILL.md" && ok "staying on track in /ctx-story and /ctx-story-start" || bad "staying on track"
out=$(node "$HT" conventions type --work-item-type Bug --found-in QA --repo "$P/orders"); has "$out" "bugfix" "convention: a QA bug is a bugfix"
miss=""; for f in "$S"/*/SKILL.md; do n=$(basename "$(dirname "$f")")
  case "$n" in ctx-*) ;; *) miss="$miss $n(no ctx- prefix)";; esac
  for d in .github/skills .claude/skills .agents/skills; do [ -f "$T/b/$d/$n/SKILL.md" ] || miss="$miss $d/$n"; done; done
for f in "$KIT"/kit/files/.github/agents/*.md; do case "$(basename "$f")" in ctx-*) ;; *) miss="$miss $(basename "$f")";; esac; done
[ -z "$miss" ] && ok "every kit skill and agent is ctx-* and installed for each tool" || bad "skills:$miss"
mkdir -p "$T/b/.claude/skills/team-own" && echo x > "$T/b/.claude/skills/team-own/SKILL.md"
$I "$T/b" --tool all --upgrade >/dev/null; [ -f "$T/b/.claude/skills/team-own/SKILL.md" ] && ok "upgrade leaves the team's own skills alone" || bad "upgrade removed a team skill"

echo "21. Related stories"
grep -q "just this story" "$O/ctx-story-start/SKILL.md" && grep -q "## Several stories" "$O/ctx-story-start/SKILL.md" && ok "/ctx-story-start offers related stories" || bad "related stories"
grep -q "## Story set" "$O/ctx-story-start/references/story-pack.template.md" && grep -q "Story set" "$O/ctx-story-finish/SKILL.md" && ok "story set tracked in the pack and finished in order" || bad "story set"

echo "22. External context: the files you have"
X="$T/xt"; mkrepo "$X"; $I "$X" --tool copilot --with all >/dev/null
out=$(cd "$X" && node $CT external partner-format --new); has "$out" "docs/context/external/partner-format/sources/" "external --new: creates the folder and says where to put files"
printf 'Rows: id;status\npassword: hunter2hunter2\n' > "$X/docs/context/external/partner-format/sources/spec.txt"
out=$(cd "$X" && node $CT external); has "$out" "files given, no pack written yet" "external: files given, pack not written"
has "$out" "spec.txt looks like it holds a secret" "external: checks the files you were given for secrets"
printf '{"name":"partner-format","version":"1","kind":"reference"}' > "$X/docs/context/external/partner-format/pack.json"; echo '# Partner format' > "$X/docs/context/external/partner-format/README.md"
out=$(cd "$X" && node $CT external); has "$out" "partner-format (reference): pack 1" "external: a reference pack, sources counted"
grep -q "## share <name>" "$KIT/kit/optional/skills/ctx-external/SKILL.md" && grep -q "sources/" "$KIT/kit/SETUP-AGENT.md" && ok "/ctx-external share; setup says where to put files" || bad "share/setup"

cp "$X/docs/context/external/partner-format/sources/spec.txt" "$X/docs/context/external/notify-notes.md"
out=$(cd "$X" && node $CT next); has "$out" "for docs/context/external/notify-notes.md" "next: a file dropped into the external folder"
out=$(echo "{\"hook_event_name\":\"SessionStart\",\"session_id\":\"x-$$\",\"cwd\":\"$X\"}" | node "$X/$CT" session-start); has "$out" "Context files given, no pack yet" "chat start says a context file is waiting"

echo "23. Opened as a plain folder"
W="$T/plain"; mkdir -p "$W"; for r in svc-a svc-b; do mkrepo "$W/$r"; done
(cd "$W" && node "$KIT/kit/install.mjs" --create-workspace pc --tool all >/dev/null && node "$KIT/kit/install.mjs" svc-a --workspace pc >/dev/null && node "$KIT/kit/install.mjs" svc-b --workspace pc >/dev/null)
[ -f "$W/pc.code-workspace" ] && head -1 "$W/pc.code-workspace" | grep -q "Generated by the ctx kit" && ok "workspace file next to the repos" || bad "workspace file next to the repos"
grep -q "it is not the workspace" "$W/AGENTS.md" 2>/dev/null && grep -q "@AGENTS.md" "$W/CLAUDE.md" && ok "note in the folder above the repos" || bad "note in the folder above the repos"
grep -q "hub.mjs claude" "$W/svc-a/CLAUDE.md" && ok "each repo's CLAUDE.md points to the home repo" || bad "member CLAUDE.md"
mkdir -p "$W/unrelated"; echo keep > "$W/AGENTS.md.bak"; rm "$W/AGENTS.md" "$W/CLAUDE.md"
(cd "$W" && node "$KIT/kit/install.mjs" svc-a --workspace pc >/dev/null); [ ! -f "$W/AGENTS.md" ] && ok "no note when the folder holds other things" || bad "note written next to unrelated folders"

echo "24. Story agents (3.0)"
S="$T/agents3"; mkrepo "$S"; $I "$S" --tool all --with all >/dev/null
for p in .github/agents/ctx-dev.agent.md .github/agents/ctx-researcher.agent.md .github/agents/ctx-reviewer.agent.md .github/agents/ctx-security.agent.md .claude/agents/ctx-dev.md .claude/agents/ctx-security.md .agents/skills/ctx-dev/SKILL.md .agents/skills/ctx-design-review/SKILL.md .github/skills/ctx-grill/SKILL.md .claude/skills/ctx-grill/SKILL.md .ai-kit/workflow.json; do
  [ -e "$S/$p" ] && ok "$p" || bad "$p"; done
grep -q '^tools: Read, Grep, Glob, Bash$' "$S/.claude/agents/ctx-researcher.md" && ok "Claude tool names for subagents" || bad "Claude tool names for subagents"
! grep -q 'user-invocable' "$S/.claude/agents/ctx-researcher.md" && ok "VS Code-only fields dropped for Claude" || bad "VS Code-only fields dropped for Claude"
echo '{"planning":"tdd","team":"kept"}' > "$S/.ai-kit/workflow.json"; git -C "$S" add -A; git -C "$S" commit -qm kit --no-verify
mkdir -p "$S/.agents/skills/ctx-lead"; echo old > "$S/.github/agents/ctx-steward.agent.md"; echo old > "$S/.claude/agents/ctx-lead.md"; echo old > "$S/.agents/skills/ctx-lead/SKILL.md"; git -C "$S" add -A; git -C "$S" commit -qm old --no-verify
$I "$S" --upgrade >/dev/null 2>&1; grep -q '"team":"kept"' "$S/.ai-kit/workflow.json" && ok "upgrade keeps the team's workflow.json" || bad "upgrade keeps the team's workflow.json"
[ ! -e "$S/.github/agents/ctx-steward.agent.md" ] && [ ! -e "$S/.claude/agents/ctx-lead.md" ] && [ ! -e "$S/.agents/skills/ctx-lead" ] && [ -f "$S/.github/agents/ctx-context.agent.md" ] && ok "upgrade swaps the old agent names for the new" || bad "upgrade swaps the old agent names"
out=$(cd "$S" && node $CT doctor); has "$out" "session-start hook runs in" "doctor times each hook"
echo '{"t":"2026-12-08T00:00:00Z","event":"post-edit","harness":"copilot","error":"boom"}' >> "$S/.git/ai-kit/hook-log.jsonl"
out=$(cd "$S" && node $CT doctor); has "$out" "hook error.*boom" "doctor shows hook errors from real chats"
mkdir -p "$S/src/assets/i18n" "$S/docs/context"; echo '{"REPORT.SUMMARY.TITLE":"Rating summary"}' > "$S/src/assets/i18n/en.json"
printf '| Words people use | Screen |\n| --- | --- |\n| RS screen, rating summary | /reports/:id/summary |\n' > "$S/docs/context/glossary.md"; git -C "$S" add -A; git -C "$S" commit -qm terms --no-verify
out=$(cd "$S" && node $CT find "fix the rating thing on the summary page"); has "$out" "term map.*glossary.md" "find: vague words reach the term map"
has "$out" "screen text.*en.json" "find: vague words reach the screen text"
for p in .github/agents/ctx-ui-mapper.agent.md .claude/agents/ctx-ui-mapper.md .agents/skills/ctx-ui-mapper/SKILL.md .github/skills/ctx-story-start/references/ui.md .claude/skills/ctx-create/references/pages/design-system.md; do
  [ -e "$S/$p" ] && ok "UI: $p" || bad "UI: $p"; done
grep -q '"visualCheck"' "$S/.ai-kit/workflow.json" || grep -q '"team":"kept"' "$S/.ai-kit/workflow.json" && ok "workflow.json has UI choices (or the team's own is kept)" || bad "workflow.json UI choices"
echo '{"name":"ui","dependencies":{"@angular/core":"17"}}' > "$S/package.json"; touch "$S/angular.json"; git -C "$S" add -A; git -C "$S" commit -qm ui --no-verify
out=$(cd "$S" && node $CT pages); has "$out" "design-system" "pages: a UI repo offers the design-system page"

echo "25. Kit 4.0 default"
R="$T/thin"; mkrepo "$R"; $I "$R" --tool all >/dev/null
miss=""; for p in .github/skills/ctx-story/SKILL.md .claude/skills/ctx-story/SKILL.md .agents/skills/ctx-story/SKILL.md .github/skills/ctx-create/SKILL.md .github/skills/ctx-learn/SKILL.md .github/skills/ctx-setup/SKILL.md .github/skills/ctx-deep/SKILL.md .claude/skills/ctx-deep/SKILL.md .github/skills/ctx-deep/references/area-page.template.md .github/agents/ctx-reviewer.agent.md .github/agents/ctx-security.agent.md .github/agents/ctx-dev.agent.md .github/agents/ctx-context.agent.md .github/agents/ctx-researcher.agent.md .github/agents/ctx-ui-mapper.agent.md .claude/agents/ctx-reviewer.md .claude/agents/ctx-dev.md .claude/agents/ctx-ui-mapper.md .agents/skills/ctx-reviewer/SKILL.md .agents/skills/ctx-dev/SKILL.md .agents/skills/ctx-researcher/SKILL.md .github/skills/ctx-story/references/openspec.md; do [ -f "$R/$p" ] || miss="$miss $p"; done
[ -z "$miss" ] && ok "4.0 default: 6 skills (ctx-deep included) and 6 agents for each tool" || bad "4.0 default missing:$miss"
extra=""; for n in ctx-story-start ctx-grill ctx-story-finish ctx-pr-review ctx-bug-start; do [ -e "$R/.github/skills/$n" ] && extra="$extra $n"; done
for n in ctx-plan-reviewer; do [ -e "$R/.github/agents/$n.agent.md" ] && extra="$extra $n"; done
[ -z "$extra" ] && ok "thin default: no optional parts" || bad "thin default has:$extra"
grep -q '"PostToolUse"' "$R/.claude/settings.json" && ! grep -q '"SessionStart"\|"Stop"' "$R/.claude/settings.json" && ok "thin default: Claude post-edit hook only" || bad "thin Claude hooks"
grep -q '"postToolUse"' "$R/.github/hooks/ai-context.json" && ! grep -q 'sessionStart\|agentStop' "$R/.github/hooks/ai-context.json" && ok "thin default: Copilot post-edit hook only" || bad "thin Copilot hooks"
grep -q '"planStop"' "$R/.ai-kit/workflow.json" && grep -q '"review": "sensitive"' "$R/.ai-kit/workflow.json" && ok "workflow.json has planStop and review: sensitive" || bad "workflow.json thin keys"
printf '# thin\n' > "$R/AGENTS.md"; git -C "$R" add -A; git -C "$R" commit -qm ctx --no-verify
out=$(cd "$R" && node $CT next); has "$out" "/ctx-story <work item id>" "next: start a story with /ctx-story"
has "$out" "Optional, in-depth pages" "next: in-depth pages are offered as optional, never as the next step"
mkdir -p "$R/src/main/resources/db/hsqldb"; printf 'CREATE TABLE t (id INT);\n' > "$R/src/main/resources/db/hsqldb/schema.sql"; printf '<project/>\n' > "$R/pom.xml"; git -C "$R" add -A; git -C "$R" commit -qm schema --no-verify
out=$(cd "$R" && node $CT pages); echo "$out" | grep -q "data .*missing" && ok "pages: a plain schema.sql means the repo owns data (data page offered)" || bad "pages: schema.sql not seen"
out=$($I "$R" --with ctx-nope 2>&1 || true); has "$out" "unknown part" "--with rejects an unknown part"
$I "$R" --with ctx-grill,ctx-plan-reviewer >/dev/null
[ -f "$R/.github/skills/ctx-grill/SKILL.md" ] && [ -f "$R/.github/agents/ctx-plan-reviewer.agent.md" ] && grep -q '"ctx-grill"' "$R/.ai-kit/kit.json" && ok "--with adds optional parts and records them" || bad "--with adds optional parts"
$I "$R" --upgrade >/dev/null; [ -f "$R/.github/skills/ctx-grill/SKILL.md" ] && [ -f "$R/.github/agents/ctx-plan-reviewer.agent.md" ] && ok "upgrade keeps recorded extras" || bad "upgrade keeps recorded extras"
U="$T/from3"; mkrepo "$U"; $I "$U" --tool claude,copilot --with all >/dev/null
node -e 'const f=process.argv[1],j=JSON.parse(require("fs").readFileSync(f,"utf8"));j.version="3.0.0";delete j.extras;require("fs").writeFileSync(f,JSON.stringify(j,null,2))' "$U/.ai-kit/kit.json"
node -e 'const f=process.argv[1],j=JSON.parse(require("fs").readFileSync(f,"utf8"));const c=s=>[{hooks:[{type:"command",command:"node .ai-kit/context-tools.cjs "+s}]}];j.hooks.SessionStart=c("session-start");j.hooks.Stop=c("stop").concat([{hooks:[{type:"command",command:"echo team"}]}]);require("fs").writeFileSync(f,JSON.stringify(j,null,2))' "$U/.claude/settings.json"
out=$($I "$U" --upgrade); has "$out" "thin by default: removed" "upgrade from 3.x says what it removed"
[ ! -e "$U/.claude/agents/ctx-plan-reviewer.md" ] && [ -f "$U/.claude/agents/ctx-dev.md" ] && [ ! -e "$U/.github/skills/ctx-story-start" ] && [ -f "$U/.github/skills/ctx-story/SKILL.md" ] && ok "upgrade from 3.x: thin set only" || bad "upgrade from 3.x: thin set only"
! grep -q 'session-start\|context-tools.cjs stop' "$U/.claude/settings.json" && grep -q 'echo team' "$U/.claude/settings.json" && ok "upgrade drops old kit hooks, keeps the team's own" || bad "upgrade hooks from 3.x"

grep -q 'review: always' "$R/.github/agents/ctx-dev.agent.md" && grep -q 'Never both on one story' "$R/.github/skills/ctx-story/SKILL.md" && grep -q 'One fix pass' "$R/.github/skills/ctx-story/SKILL.md" && ok "ctx-story: one review, sensitive stories, one fix pass" || bad "ctx-story review rules"
echo "26. Legacy code: health check, refactor stories, do-not-copy guard, diagrams"
L="$T/legacy"; mkrepo "$L"; $I "$L" --tool all >/dev/null
miss=""; for p in .github/skills/ctx-health/SKILL.md .claude/skills/ctx-health/SKILL.md .agents/skills/ctx-health/SKILL.md .github/skills/ctx-health/references/health.template.md .github/skills/ctx-story/references/refactor.md; do [ -f "$L/$p" ] || miss="$miss $p"; done
[ -z "$miss" ] && ok "ctx-health skill and refactor reference installed for each tool" || bad "legacy parts missing:$miss"
grep -q '"legacyPaths"' "$L/.ai-kit/workflow.json" && grep -q '"modernize"' "$L/.ai-kit/workflow.json" && grep -q '"diagrams": "none"' "$L/.ai-kit/workflow.json" && grep -q '"health"' "$L/.ai-kit/workflow.json" && ok "workflow.json has legacyPaths, health, modernize, diagrams (off)" || bad "workflow.json legacy keys"
! grep -qi 'legacy' "$L/.github/skills/ctx-create/references/AGENTS.template.md" && ok "AGENTS.md template has no legacy section by default" || bad "template adds a legacy section"
printf '# legacy\n' > "$L/AGENTS.md"; mkdir -p "$L/src"; printf 'class A {}\n' > "$L/src/A.java"; git -C "$L" add -A; git -C "$L" commit -qm base --no-verify
printf 'class B { void f() { jdbcTemplate.query("select 1"); } }\n' > "$L/src/B.java"; git -C "$L" add -A
out=$(cd "$L" && node $CT check --staged 2>&1 || true); ! echo "$out" | grep -q 'legacy pattern' && ok "no legacy-patterns.json: no guard" || bad "guard ran without a patterns file"
printf '{"patterns":[{"name":"SQL strings","match":"jdbcTemplate\\\\.query","paths":["**/*.java"],"use":"Spring Data repositories"}]}\n' > "$L/.ai-kit/legacy-patterns.json"
out=$(cd "$L" && node $CT check --staged 2>&1 || true); has "$out" "src/B.java:1  adds legacy pattern \"SQL strings\": new code uses Spring Data repositories" "guard warns when a change adds a legacy pattern"
git -C "$L" commit -qm b --no-verify; printf 'class C {}\n' > "$L/src/C.java"; git -C "$L" add -A
out=$(cd "$L" && node $CT check --staged 2>&1 || true); ! echo "$out" | grep -q 'adds legacy pattern' && ok "guard ignores legacy code already there" || bad "guard flagged existing code"
$I "$L" --upgrade >/dev/null; grep -q 'SQL strings' "$L/.ai-kit/legacy-patterns.json" && ok "upgrade keeps the team's legacy-patterns.json" || bad "upgrade replaced legacy-patterns.json"
grep -q 'research the other repos' "$L/.github/skills/ctx-story/SKILL.md" && grep -q 'Which repos should I check' "$L/.github/skills/ctx-health/SKILL.md" && grep -q 'never blocks anything' "$L/.github/agents/ctx-context.agent.md" && grep -q 'fix health item H-' "$L/.github/agents/ctx-dev.agent.md" && grep -q '| H-1 |' "$L/.github/skills/ctx-health/references/health.template.md" && grep -q 'health backlog item' "$L/.github/skills/ctx-story/SKILL.md" && grep -q 'Legacy patterns' "$L/.github/agents/ctx-reviewer.agent.md" && grep -q 'refactor.md' "$L/.github/agents/ctx-dev.agent.md" && grep -q 'only when step 1b ran' "$L/.github/skills/ctx-create/SKILL.md" && ok "agents and ctx-create know the legacy rules" || bad "legacy rules in agents"
echo "27. Locating context for vague wording (find, pages-for in the story flow)"
V="$T/locate"; mkrepo "$V"; $I "$V" --tool all >/dev/null
grep -q 'context-tools.cjs find <the work item' "$V/.github/skills/ctx-story/SKILL.md" && grep -q 'pages-for <files you will change>' "$V/.claude/skills/ctx-story/SKILL.md" && grep -q 'context-tools find <words>' "$V/.github/agents/ctx-dev.agent.md" && ok "ctx-story and ctx-dev name the term map, find and pages-for" || bad "locate step missing"
mkdir -p "$V/src/assets/translations" "$V/docs/context"
echo '{"labels":{"EMI":"Repayment schedule download"}}' > "$V/src/assets/translations/en-US.json"
echo '{"labels":{"EMI":"Repayment schedule download"}}' > "$V/src/assets/translations/de-DE.json"
echo '{"labels":{"EMI":"Repayment schedule download"}}' > "$V/src/assets/translations/fr-FR.json"
git -C "$V" add -A; git -C "$V" commit -qm i18n --no-verify
printf '| Words people use | Code |\n| --- | --- |\n| EMI schedule, instalments | `RepaymentScheduleTab` |\n' > "$V/docs/context/glossary.md"
out=$(cd "$V" && node $CT find "download the EMI schedule"); has "$out" "term map.*glossary.md" "find: a term map that is not committed yet is found"
has "$out" "en-US.json" "find: source-language screen text is kept"
! echo "$out" | grep -q 'de-DE.json\|fr-FR.json' && ok "find: other languages are left out" || bad "find lists every locale"
echo '{"findLocale":"de"}' > "$V/.ai-kit/workflow.json"; out=$(cd "$V" && node $CT find "download the EMI schedule"); has "$out" "de-DE.json" "find: findLocale picks the source language"
printf 'docs/*\n' >> "$V/.gitignore"; out=$(cd "$V" && node $CT doctor 2>&1 || true); has "$out" "git ignores docs/context/" "doctor: warns when .gitignore hides docs/context/"
printf '!docs/context/\n' >> "$V/.gitignore"; out=$(cd "$V" && node $CT doctor 2>&1 || true); ! echo "$out" | grep -q 'git ignores' && ok "doctor: quiet once docs/context/ is tracked" || bad "doctor still warns"
out=$(cd "$V" && node $CT find "download the EMI schedule" --limit 5 --explain); has "$out" "Score of a line = (terms it holds)" "find --explain: says how it scores"
has "$out" "\[1^2 x 6 = 6\]\|\[2^2 x 6 = 24\]" "find --explain: shows each hit's score"
! echo "$out" | grep -q 'Search terms:.* 5' && ok "find: the --limit value is not a search word" || bad "find counts the --limit value"
(cd "$V" && node $CT pages-for src/assets/translations/en-US.json >/dev/null)
out=$(cd "$V" && node $CT lookups); has "$out" 'find "download the EMI schedule"' "lookups: find calls are logged"
has "$out" "pages-for src/assets/translations/en-US.json" "lookups: pages-for calls are logged"
[ -f "$V/.git/ai-kit/lookups.jsonl" ] && ! git -C "$V" status --porcelain | grep -q lookups && ok "lookups log lives in .git (never committed)" || bad "lookups log location"
echo "28. Routing: what sends the agent to each context file"
R="$T/route"; mkdir -p "$R"; for n in pay-api pay-ui; do mkrepo "$R/$n"; done
$I --create-workspace "$R/home" --tool copilot,claude >/dev/null
printf '{"product":"pay","reposDir":"..","repos":[{"name":"pay-api","type":"service","owner":"a"},{"name":"pay-ui","type":"mfe-remote","owner":"b"}]}\n' > "$R/home/catalog.json"
$I "$R/pay-api" --workspace "$R/home" >/dev/null; $I "$R/pay-ui" --workspace "$R/home" >/dev/null
H="node $R/home/$CT"
grep -q 'context/platform/runtime-config.md' "$R/home/AGENTS.md" && [ -f "$R/home/context/platform/runtime-config.md" ] && ok "home: runtime config page and its Where to look line" || bad "home: runtime config page"
grep -q 'permissions, roles.*context/platform/auth.md' "$R/home/AGENTS.md" && grep -q 'context/architecture.md' "$R/home/AGENTS.md" && grep -q 'context/flows/' "$R/home/AGENTS.md" && ok "home: one task-worded line per platform page, architecture and flows" || bad "home: Where to look lines"
mkdir -p "$R/home/context/flows" "$R/pay-api/docs/context" "$R/pay-api/src/main/java/com/ex"
printf '@RestController\n@RequestMapping("/api/pay")\nclass RefundController {\n  @PostMapping("/{id}/refund") void refund(){}\n}\n' > "$R/pay-api/src/main/java/com/ex/RefundController.java"
printf '# Flow: refund\n1. pay-ui calls `POST /api/pay/{paymentId}/refund`. → pay-api/docs/context/refunds.md\n2. pay-api records it. → pay-api/docs/context/ledger.md\n' > "$R/home/context/flows/refund.md"
printf '# Refunds\n- `RefundController` checks the amount.\n' > "$R/pay-api/docs/context/refunds.md"
printf '# Old notes\n' > "$R/pay-api/docs/context/old-notes.md"
printf '# pay-api\n## Where to look\n- Product-wide rules: `../home/AGENTS.md`\n' > "$R/pay-api/AGENTS.md"
out=$(cd "$R/home" && $H routes --all)
has "$out" '"Where to look" line AGENTS.md:[0-9]*  Login, tokens, permissions' "routes: platform page reached by its task line"
has "$out" 'folder line' "routes: a flow page reached through the flows line"
has "$out" 'Reached only through a folder line (1)' "routes: says which pages only a folder line reaches"
has "$out" 'link from a page.*home/context/flows/refund.md' "routes: a repo page reached from a flow step"
has "$out" 'old-notes.md' "routes: lists the page nothing points to"
has "$out" 'NO ROUTE' "routes: says it has no route"
has "$out" 'pay-api/docs/context/ledger.md' "routes: a flow step that links a page not written yet"
out=$(cd "$R/pay-api" && $H check 2>&1 || true); has "$out" 'docs/context/old-notes.md  no route' "check: warns about a page with no route"
! echo "$out" | grep -q 'refunds.md  no route' && ok "check: a page linked from a flow is routed" || bad "check: flow link not seen"
printf -- '- Old decisions: `docs/context/old-notes.md`\n' >> "$R/pay-api/AGENTS.md"
out=$(cd "$R/pay-api" && $H check 2>&1 || true); ! echo "$out" | grep -q 'no route' && ok "check: quiet once AGENTS.md points to the page" || bad "check: still warns"
out=$(cd "$R/pay-api" && $H doctor 2>&1 || true); has "$out" 'routes.*every one of' "doctor: route summary"
out=$(cd "$R/pay-api" && $H pages-for src/main/java/com/ex/RefundController.java); has "$out" 'home/context/flows/refund.md:2  (names it)' "pages-for: a flow step naming an endpoint is about the controller that maps it"
printf '| Term | Meaning | Code |\n| --- | --- | --- |\n| give money back, chargeback | refund a payment | `RefundController`, `POST /api/pay/{id}/refund` |\n' > "$R/home/context/glossary.md"
out=$(cd "$R/home" && $H find give money back --explain); has "$out" 'via term map.*pay-api/src/main/java/com/ex/RefundController.java' "find: follows the term map row's code names to the entry point"
printf 'class Payment {}\n' > "$R/pay-api/src/main/java/com/ex/Payment.java"; printf '| money in, deposit | a payment | `Payment`, table `payments` |\n' >> "$R/home/context/glossary.md"
out=$(cd "$R/home" && $H find deposit); has "$out" 'via term map.*Payment.java' "find: follows a one-word class name on a term map row"
! (cd "$R/home" && $H names 2>&1) | grep -q 'context/flows/export-report.md\|context/architecture.md' && ok "names: pointers to context pages and HTML comments are not code names" || bad "names: flags pointers"
for d in "$R/home/.github/skills" "$R/home/.claude/skills"; do ! grep -rq 'ctx-story-start\|ctx-story-finish' "$d" || { bad "a default skill still names a 3.x skill ($d)"; continue; }; ok "no default skill names a skill that is not installed ($(basename $(dirname $d)))"; done
grep -q 'Context read' "$R/home/.github/skills/ctx-story/SKILL.md" && grep -q 'Context impact' "$R/home/.github/skills/ctx-story/SKILL.md" && grep -q 'Route by its' "$R/home/.github/skills/ctx-story/SKILL.md" && ok "ctx-story: routes by Where to look, names Context read and Context impact" || bad "ctx-story routing text"
grep -q 'Starter term map' "$R/home/.github/skills/ctx-create/SKILL.md" && grep -q 'Route every page' "$R/home/.github/skills/ctx-deep/SKILL.md" && grep -q 'Route every page' "$R/home/.claude/skills/ctx-product/SKILL.md" && ok "ctx-create writes a term map; ctx-deep and ctx-product route every page" || bad "page-writing skills: routing"
grep -q 'NotebookEdit|Read"' "$R/home/.claude/settings.json" && ok "Claude Code: page reads are logged (usage works in Claude Code too)" || bad "Claude read logging"
echo "Kit folder: its own setup agent, and works on its own"
for f in AGENTS.md CLAUDE.md .github/agents/ctx-setup.agent.md .claude/skills/ctx-setup/SKILL.md .agents/skills/ctx-setup/SKILL.md; do
  if [ "$f" = CLAUDE.md ]; then [ "$(cat "$KIT/kit/$f" 2>/dev/null)" = "@AGENTS.md" ] && ok "kit folder: CLAUDE.md imports AGENTS.md" || bad "kit folder: $f"
  else grep -qs 'SETUP-AGENT.md' "$KIT/kit/$f" && ok "kit folder: $f points to SETUP-AGENT.md" || bad "kit folder: $f"; fi; done
for f in .claude/skills/ctx-setup/SKILL.md .agents/skills/ctx-setup/SKILL.md .github/agents/ctx-setup.agent.md; do sed -n 2p "$KIT/kit/$f" | grep -q '^name: ctx-setup$' || bad "setup agent name in $f"; done
[ ! -e "$KIT/AGENTS.md" ] && [ ! -e "$KIT/.github" ] && ok "kit repository root has no setup files (the kit folder carries them)" || bad "setup files at the repository root"
mkrepo "$T/kitroot"; $I "$T/kitroot" --tool all >/dev/null
! grep -rqs 'This folder is the ctx kit' "$T/kitroot" && [ ! -f "$T/kitroot/.github/agents/ctx-setup.agent.md" ] && ok "kit folder files are never installed into a repo" || bad "kit folder files leaked into a repo"
KW="$T/kit-alone"; mkdir -p "$KW"; cp -r "$KIT/kit" "$KW/ctx-kit"; mkrepo "$KW/orders"; mkrepo "$KW/billing"
out=$(node "$KW/ctx-kit/setup.mjs" scan 2>&1); has "$out" "orders" "kit folder on its own: scan finds the repos next to it"; has "$out" "billing" "kit folder on its own: finds every repo"
! echo "$out" | grep -q "ctx-kit" && ok "kit folder on its own: not listed as a repo" || bad "kit folder listed as a repo"
echo ""; echo "Passed: $pass, failed: $fail"; [ "$fail" -eq 0 ]
