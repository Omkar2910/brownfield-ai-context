# Pilot walkthrough: from an empty folder to a merged story

Kit 2.6 · for the developer running a pilot, and the tech lead supporting it.

This page follows one realistic product from the start: no kit, no context, three repos, two databases with
four schemas, and one service another team owns. It goes through every step to a finished story. The
command output shown is real, from a run on a sample product built the same way.

## Contents

0. [The pilot product](#0-the-pilot-product)
1. [Before you start](#1-before-you-start)
2. [Install](#2-install)
3. [Context for each repo](#3-context-for-each-repo)
4. [Database context](#4-database-context)
5. [Product context](#5-product-context)
6. [The external service (CIAM)](#6-the-external-service-ciam)
7. [Check and commit](#7-check-and-commit)
8. [A story, end to end](#8-a-story-end-to-end)
9. [What the checks say during the story](#9-what-the-checks-say-during-the-story)
10. [Keeping it current](#10-keeping-it-current)
11. [What to measure](#11-what-to-measure)
12. [Where does it go? Quick answers](#12-where-does-it-go-quick-answers)

![From an empty folder to a merged story](docs/images/pilot-flow.png)

## 0. The pilot product

| Repo | What it is | Database use |
| --- | --- | --- |
| `orders-service` | Spring Boot API for orders and payments | Runs the migrations for schemas `orders` and `payments` in `shop-db`; also writes `audit.audit_log` |
| `billing-service` | Spring Boot API for invoices | Runs the migrations for schema `billing` in `billing-db`; reads `orders.orders`; also changes `audit.audit_log` |
| `orders-ui` | Angular app for customers | None; calls `orders-service` |
| `ciam-service` | Another team's service: who may do what | Not ours. We only have a context file for it |

So there are three repos, two databases (`shop-db`, `billing-db`) and four schemas. One schema (`audit`) is
changed by two services, and one external service has a context file.

At the end it looks like this:

![The pilot product: three repos, two databases, one external service](docs/images/pilot-layout.png)

**The one rule behind every "where does it go":** each thing lives once, with whoever changes it.
- A repo's own knowledge goes in that repo.
- A schema goes with the service that runs its migrations.
- Anything that crosses repos goes in the home repo: flows, data shared between services, shared schemas,
  external services.

## 1. Before you start

- **The folder:** clone the three repos and the kit side by side.
  ```
  projects/
  ├── ai-context-kit/       ← the kit
  ├── orders-service/
  ├── billing-service/
  └── orders-ui/
  ```
- **Tools:** Git, Node 18+, and the agent you use: VS Code with GitHub Copilot, Claude Code, or Codex.
  OpenSpec and Graphify are optional.
- **Database access, for step 4:** a **read-only** user on a **development or QA** copy, never production.
  You only export the structure, never data.
- **The CIAM context file** you were given, for step 6.
- **A branch** in each repo for the setup changes (`maint/<id>-ai-context-kit`, or whatever your team uses
  for maintenance work).

## 2. Install

In your agent, with `projects/` open, say:

> set up the AI context kit

The agent runs the kit's setup, which looks at the folder and proposes a plan. You can also run it
yourself with `node ai-context-kit/kit/setup.mjs`. Either way you see this first (real output):

```
Kit 2.6.0 · folder projects
  Repo             Kind                  Kit       Context
  billing-service  service (Java)        no kit    no context yet
  orders-service   service (Java)        no kit    no context yet
  orders-ui        ui or library (Node)  no kit    no context yet

Plan (product workspace, home repo product-context; agents: copilot, claude; product context: yes; pull request check: none):
  1. product-context: Create the home repo (skills, agents, hooks, context tool, product pages)
  2. billing-service: Add to the workspace (stamp, commit check, pull request template; no kit copy)
  3. orders-service: Add to the workspace (stamp, commit check, pull request template; no kit copy)
  4. orders-ui: Add to the workspace (stamp, commit check, pull request template; no kit copy)
```

It asks which agents you use, whether you want product context (yes, for three repos), and whether to add
a pull request check. **Pull request check: choose "none" or "existing".** "None" leaves your pipelines
alone; "existing" shows the step to paste into your own pipeline later. Say yes, and it runs the plan.

**What you get:**
- **A new `product-context/` folder** (the home repo). It holds the kit's skills, helper agents, hooks and
  context tool, once for all repos, plus `catalog.json` (the list of repos), the commit check, and
  `product.code-workspace`.
- **In each repo, only a small stamp** (`.ai-kit/kit.json`), a pull request template, and a git setting
  that runs the commit check from the home repo. No kit copy.

**Check one thing:** setup guesses each repo's type. Here it recorded `orders-ui` as `"library"`. Open
`product-context/catalog.json` and fix it (`"mfe-remote"`), and fill in `description`, `owner` and
`calls` for each repo. `calls` matters: it is how stories find related repos.

**Open the workspace from now on:**
- VS Code: `product-context/product.code-workspace`;
- Claude Code: `node product-context/scripts/hub.mjs claude`;
- Codex: start in `product-context`.

Setup never commits. Review the changes and commit them on your branch in each of the four repos.

## 3. Context for each repo

One repo per chat, **services first** (the UI's context refers to them):

> /context-create

in `orders-service`, then `billing-service`, then `orders-ui`. For each repo the agent:

1. **Gathers facts** from the code: build and test commands, layout, integrations, conventions, comments
   that explain why.
2. **Asks you five questions in one message**, then waits:
   - what new joiners get wrong;
   - which platform rules apply;
   - what looks wrong but is deliberate;
   - what an agent must never touch;
   - what kind of repo this is.

   Your answers are the most valuable part: they're what the code can't say.
3. **Writes**:
   - `AGENTS.md` (about 100 lines at most);
   - 2–4 rule files per layer (`.github/instructions/`, `.claude/rules/`);
   - `docs/context/architecture.md` and `known-traps.md`;
   - `CLAUDE.md` (`@AGENTS.md`).
4. **Prunes** every line that fails the checklist, and names the code each fact is about in backticks.

**Example result** (`orders-service/AGENTS.md`, shortened):

```markdown
# orders-service
Spring Boot service for orders and payments. Owns the `orders` and `payments` schemas.

## Commands
- Build and test: `mvn -B verify`

## Rules that are not obvious from the code
- Order status is an int: 1 PLACED, 2 PACKED, 3 SHIPPED, 7 CANCELLED. Only PLACED and PACKED can be cancelled.
- `OrderService.remove` hard-deletes and exists only for the old admin tool; never use it for customers.
- Every status change writes a row to `audit.audit_log` (a shared schema: its pages are in the home repo).

## Where to look
- Known traps: docs/context/known-traps.md
- Tables: docs/context/data/orders/index.md, docs/context/data/payments/index.md
- Product flows and shared data: ../product-context/context/
- Calling ciam-service: read ../product-context/context/external/ciam-service/README.md first.
```

**Review it like code.** Delete anything generic or wrong. Then commit it in the same branch as setup.
Expect about an hour per repo, most of it your review.

## 4. Database context

Each schema's export and table pages live **once, with whoever runs its migrations**. Never copy them
into every service that uses them.

### 4a. Who owns which schema

In the home repo, run:

```
node .ai-kit/context-tools.cjs schemas
```

It reads every repo's migrations (who creates, alters or fills each table) and its entities and SQL (who
reads it). Real output for the pilot:

```
Schemas, from the migrations (who changes) and the entities and SQL (who reads):
  audit: changed by billing-service, orders-service: shared, no single owner. Its export and table pages go once in the home repo (context/data/audit/)
  billing: owned by billing-service: its export and table pages go in that repo
  orders: owned by orders-service: its export and table pages go in that repo
      read by: billing-service
  payments: owned by orders-service: its export and table pages go in that repo
```

**Confirm it with the teams.** If `audit` really belongs to one team, say so: edit `"owner"` in
`catalog.json`. Then record it:

```
node .ai-kit/context-tools.cjs schemas --write      # writes "schemas" into catalog.json
```

and set `"confirmed": true` on each entry you checked.

### 4b. Export each schema

Structure only, with the read-only user on dev or QA, **one file per schema, saved where its owner
keeps it**:

```bash
pg_dump --schema-only --no-owner --no-privileges -n orders   -h <dev-host> -U <readonly-user> shop_db    > orders-service/docs/context/data/orders/schema.sql
pg_dump --schema-only --no-owner --no-privileges -n payments -h <dev-host> -U <readonly-user> shop_db    > orders-service/docs/context/data/payments/schema.sql
pg_dump --schema-only --no-owner --no-privileges -n billing  -h <dev-host> -U <readonly-user> billing_db > billing-service/docs/context/data/billing/schema.sql
pg_dump --schema-only --no-owner --no-privileges -n audit    -h <dev-host> -U <readonly-user> shop_db    > product-context/context/data/audit/schema.sql
```

### 4c. Turn each export into table pages

```
cd orders-service
node ../product-context/.ai-kit/context-tools.cjs schema-import docs/context/data/orders/schema.sql --out docs/context/data/orders
```

Real output:

```
Schema import: 2 table(s) from docs/context/data/orders/schema.sql
  Read from DDL: 2 table(s)/view(s), 0 reference(s), 0 enum type(s)
  Code: 1 entity (1 matched to a table), 0 repositories
  Added:
    + docs/context/data/orders/tables/orders.orders.md
    + docs/context/data/orders/tables/orders.order_items.md
    + docs/context/data/orders/index.md
```

Do the same for `payments` (orders-service), `billing` (billing-service) and `audit` (in the home repo,
`context/data/audit/`).

Each table page has a part the kit writes and keeps current: columns, keys, references with no foreign
key, and the entity and migrations that use it. It also has parts **people write**. For example, the
generated part of `orders.orders`:

```markdown
### Columns
| Column | Type | Null | Default | Comment |
| id | bigint | no |  |  |
| customer_id | bigint | no |  |  |
| status | integer | no |  |  |
| cancelled_at | timestamp without time zone | yes |  |  |

### Look like references but have no foreign key
- customer_id

### Code that maps or queries it (found in the code)
- Entity `Order`
- Migrations that name it: 1, latest `V1__orders.sql`
```

### 4d. Write what the schema cannot say

Run `/context-create deep data` in each owner repo, or edit the pages yourself. The agent asks about the
tables the code uses most, and fills "Meaning" and "Rules and traps":

```markdown
## Rules and traps
- `status`: 1 PLACED, 2 PACKED, 3 SHIPPED, 7 CANCELLED. 3 is not cancelled.
- `cancelled_at` is set in the same transaction as status 7.
```

Start with the tables your pilot stories touch. Don't write all of them up front.

### 4e. Services that only read another's table

billing-service reads `orders.orders` but gets **no copy** of it. Its `AGENTS.md` says where to look, and
the product's data page records the dependency (step 5):

```markdown
- Tables: docs/context/data/billing/index.md. Reads `orders.orders` through `OrderView`: see orders-service's table pages.
```

## 5. Product context

In the home repo, with all repos open:

> /product-context

The agent writes the pages no single repo owns, naming the code of each repo in backticks:

- `context/system-map.md`: generated from `catalog.json` (`node scripts/hub.mjs map`). It covers who calls
  whom and the external services.
- `context/flows/order-cancellation.md`: a short flow across repos.
  ```markdown
  1. orders-ui: the customer presses Cancel in `OrderDetailsComponent`.
  2. orders-service asks ciam-service whether the user may cancel (permission `orders:cancel`).
  3. orders-service sets `orders.status` to 7, sets `orders.cancelled_at`, writes `audit.audit_log`.
  4. orders-service publishes `OrderVoided`; billing-service's `BillingListener` voids the invoice.
  ```
- `context/data/across-services.md`: only what crosses services.
  ```markdown
  - `billing.invoices.order_id` stores `orders.id` (no foreign key: different databases).
  - billing-service reads `orders.status` through `OrderView`.
  - `audit.audit_log` is written by orders-service and billing-service.
  ```
- `context/platform/`: rules every repo follows (authentication, errors, logging). It starts from
  templates; edit them to match your product.

**Why naming the code matters:** step 9 shows these lines warning the orders team when their change
removes something billing relies on.

## 6. The external service (CIAM)

You have a context file for ciam-service. You don't need the other team, or an organisation repo, to
start. Put it in the home repo:

```
product-context/context/external/ciam-service/
├── README.md       ← the file you were given (rename it)
├── pack.json       { "name": "ciam-service", "version": "1.0", "owner": "platform-team", "source": "hand-written" }
└── our-usage.md    how OUR code calls it, naming our classes and settings
```

Then:

1. **Register it** in `product-context/catalog.json`, and add `"ciam-service"` to the `"calls"` of
   `orders-service`:
   ```json
   "external": [ { "name": "ciam-service", "description": "Permission checks", "owner": "platform-team",
                   "pack": "context/external/ciam-service", "source": "hand-written", "version": "1.0",
                   "calledBy": ["orders-service"] } ]
   ```
2. **Point the agent at it** with one line in `orders-service/AGENTS.md`: `Calling ciam-service: read
   ../product-context/context/external/ciam-service/README.md first.`
3. **Check it:**
   ```
   node .ai-kit/context-tools.cjs external
   ciam-service: pack 1.0 in context/external/ciam-service, owner platform-team
     source: hand-written
   ```

**Shortcut:** attach the file and say `/context-external create ciam-service`. The agent does the same
steps and drafts `our-usage.md` from your code.

**Later:** when the CIAM team publishes its own pack, point `"source"` at it and run
`context-tools external ciam-service --sync`. Full details: [EXTERNAL-CONTEXT.md](EXTERNAL-CONTEXT.md).

## 7. Check and commit

In the home repo:

```
node scripts/hub.mjs status
  ✓ billing-service   AGENTS.md ✓   no code map   readiness 17 (Context poor)   0 error(s), 0 warning(s)
  ✓ orders-service    AGENTS.md ✓   no code map   readiness 17 (Context poor)   0 error(s), 0 warning(s)
  ✓ orders-ui         AGENTS.md ✓   no code map   readiness 11 (Context poor)   0 error(s), 0 warning(s)
  ◇ ciam-service      external: pack 1.0
```

and

```
node .ai-kit/context-tools.cjs names --repo ../orders-service
Names on context pages: 26 (15 different), 0 not found in the code
```

`names` checks that every class, event, table and column the pages mention exists in some repo. A name that
deliberately lives elsewhere gets `<!-- names: ignore X -->` on its page.

**A low readiness score at this point is normal.** It rises as people review pages (`status: stable`, a
`verified` entry) and add the in-depth pages stories need. It is a guide, not a target.

Commit everything on your branch in each repo. Teammates then clone `product-context` next to their repos
and run `node <kit>/setup.mjs` once to link the commit check.

## 8. A story, end to end

**Story 5020:** only users allowed to cancel orders may cancel one. Cancelling asks ciam-service first; a
user who may not gets an error and the order is unchanged.

![People approve the plan and the code; the agent does the rest](docs/images/story-flow.png)

### 8a. Start

> /story-start 5020

In the agent, with the workspace open. The agent:

1. **Reads the work item** (from Azure DevOps if connected, or what you paste) and works out the kind of
   work from the naming convention:
   ```
   node .ai-kit/context-tools.cjs conventions name --type feature --id 5020 --summary "Cancel an order only with permission"
   branch:    feature/5020-cancel-order-only-permission
   title:     feat: 5020 Cancel an order only with permission
   link:      AB#5020  (put it in the pull request description)
   ```
2. **Finds the code** it touches in every repo: `OrderService`, `OrderController`, `OrderDetailsComponent`.
3. **Collects only the relevant knowledge:**
   - `pages-for` on those files: the known trap about `remove`, the `orders.orders` table page, the
     cancellation flow;
   - the CIAM pack, because `catalog.json` says orders-service calls ciam-service: its README, its API
     contract, and `our-usage.md`.
4. **Sizes and orders it:** a normal story in two repos. orders-service goes first (it provides the API),
   orders-ui second.
5. **Lists open questions** for the product owner. Here: "the code has no cancel flow yet; should this
   story build it?"
6. **Writes the plan** (OpenSpec, or `docs/stories/5020/plan.md`), proposes the branch, and asks before
   creating it. It never pushes.

**An excerpt of the plan the agent wrote** in our test (real, with the CIAM pack):

```markdown
orders-service (producer, first):
- New endpoint `POST /api/orders/{id}/cancel`. Declares permission `orders:cancel`.
  - 403 `{ "code": "CIAM-403", ... }` when ciam-service denies, fails or times out.
- New `CiamClient`: `POST {ciam.base-url}/api/v1/ciam/permissions/check` with
  `{ subjectId, permission: "orders:cancel", resourceId }`, service token (never the user's token),
  800 ms timeout, deny on 5xx / connection error / timeout.

Acceptance checks
- AC2b (fail closed, pack rule): same result as a denial when ciam-service returns 5xx, refuses the
  connection, or does not answer within 800 ms.
```

Every CIAM detail there (the permission name, the endpoint and fields, failing closed, 800 ms, `CIAM-403`)
came from the pack. Without it, the same agent marked all of them "unknown" and guessed the permission
name wrong.

### 8b. Review and approve

The fresh-eyes reviewer (a helper agent that hasn't seen the planning chat) checks the plan against the
code and the rules. **You approve the plan before any code is written.** This is the most important step
of the whole kit.

### 8c. Build

Tests first: one per acceptance check (allowed, denied, CIAM down), then the code, in the order from the
plan. With OpenSpec: `/opsx-apply`.

### 8d. Finish

> /story-finish

The agent:
- runs the tests and checks every scenario has one;
- runs the context check against the main branch;
- updates the pages this change made untrue, for example adding `CiamClient` to `our-usage.md`;
- writes the pull request title (`feat: 5020 ...`) and description with the `AB#5020` link.

**You commit, push and open the pull request.** The agent never does.

## 9. What the checks say during the story

The commit check runs on every commit (from the home repo), and the pull request check if you added it.
Real warnings from the pilot:

**Someone drops a column another service relies on:**

```
WARN  product-context:context/data/across-services.md:3  names `orders.status`, which this change removes
      from the code (a product page: update it in the home repo, and tell the teams that rely on it)
WARN  product-context:context/flows/order-cancellation.md:11  names `orders.status`, which this change removes ...
WARN  2 table page(s) out of date with docs/context/data/orders/schema.sql or the code ... Run: ... schema-import ...
```

**billing-service adds a migration on a schema orders-service owns:**

```
WARN  src/main/resources/db/migration/V2__flag.sql  changes orders.orders, but catalog.json says schema
      "orders" belongs to orders-service: agree it with that team
```

**A branch that doesn't follow the naming convention:**

```
WARN  Naming: branch "quick-fix" does not follow the naming convention (feature/{id}-{slug}, hotfix/{id}-{slug}, ...)
```

**Only one thing blocks a commit:** a line anchored to a file that no longer exists. Everything else warns.
You fix the page in the same pull request, or decide it's still true.

## 10. Keeping it current

| When | Do |
| --- | --- |
| Each pull request | Act on the warnings; `/story-finish` handles most of them |
| The agent got something wrong | `/context-learn <what happened>` adds the line that would have prevented it |
| A migration changed a schema | Export that schema again and run `schema-import` (the commit check reminds you) |
| The CIAM team changes their API | Update the pack (from their published copy: `context-tools external ciam-service --sync`), then fix what `names` reports |
| Monthly | `context-tools usage`: which pages agents opened, and which nobody did. Delete pages nobody needs |
| A new repo joins | Run setup again; it adds only what's missing. Then `/context-create` there, and `/product-context update` |

## 11. What to measure

Over six to ten pilot stories, compared with similar recent stories done without the kit (template:
`templates/story-log.md`):

- files the agent searched before its first edit, and premium requests used;
- review comments and rework rounds;
- mistakes the agent repeated from an earlier story. Tag each mistake *knowledge* (context could have
  prevented it) or *skill* (it could not);
- warnings from the checks, real or noise. Count these: they decide whether the checks stay as warnings,
  get stricter, or get trimmed;
- `usage` at the end: which pages were actually read.

## 12. Where does it go? Quick answers

| Thing | Where |
| --- | --- |
| Build commands, rules, traps of one repo | That repo: `AGENTS.md`, rule files, `docs/context/` |
| A schema one service migrates | That service: `docs/context/data/<schema>/` |
| A second schema of the same service | Same service, its own folder: `docs/context/data/<schema2>/` |
| A schema several services migrate | Home repo: `context/data/<schema>/` |
| A table another service only reads | Nowhere new: the reader's `AGENTS.md` points to the owner's pages; `across-services.md` records it |
| A flow across repos, data crossing services | Home repo: `context/flows/`, `context/data/across-services.md` |
| Another team's service (CIAM) | Home repo: `context/external/<service>/` (organisation context repo once many products use it) |
| How our code calls that service | Next to its pack: `our-usage.md` |
| Branch and pull request naming | `.ai-kit/conventions.json` in the home repo (or synced from the organisation) |
