# Pilot walkthrough: from an empty folder to a merged story

Kit 2.7 · for the developer running a pilot, and the tech lead supporting it.

This page follows one realistic product from the start: no kit, no context, three repos, two databases with
four schemas, and one service another team owns. The agent does the work at every step. You say one
sentence, give it a file or an answer, and review what it wrote. The command output shown is real, from a
run on a sample product built the same way.

**At any point, ask the agent "what's next?"** It runs `node .ai-kit/context-tools.cjs next`, which works out
from the files where you are and names the next step with the exact words to say:

```
Done: kit installed (workspace, home repo product-context) · context in 3 repo(s)
Next: say "/ctx-deep data  (in billing-service)"
      schema billing has no export yet
      First run this (it needs your database access, so the agent does not):
        pg_dump --schema-only --no-owner --no-privileges -n billing -h <dev-or-qa-host> -U <read-only-user> billing_db > ../billing-service/docs/context/data/billing/schema.sql
Then:
  - "/ctx-deep data  (in orders-service)": schema orders has no export yet
  - "/ctx-product  (in the home repo)": no flow pages yet: the hand-offs between repos
```

The same "next" line shows in the note at the start of each agent chat until the setup is done.

![From an empty folder to a merged story](docs/images/pilot-flow.png)

## Contents

0. [The pilot product](#0-the-pilot-product)
1. [Before you start](#1-before-you-start)
2. [Install](#2-install)
3. [The catalogue](#3-the-catalogue)
4. [Context for each repo](#4-context-for-each-repo), and [in-depth context](#4b-in-depth-context-what-to-build-now)
5. [Database context](#5-database-context)
6. [Product context](#6-product-context)
7. [The external service (CIAM)](#7-the-external-service-ciam)
8. [Review and commit](#8-review-and-commit)
9. [What is written once, and what each story adds](#9-what-is-written-once-and-what-each-story-adds)
10. [A story, end to end](#10-a-story-end-to-end), then [a bug, a review, and work that comes up mid-story](#10b-a-bug-a-review-and-work-that-comes-up-mid-story)
11. [What the checks say during a story](#11-what-the-checks-say-during-a-story)
12. [What to measure](#12-what-to-measure)
13. [Where does it go? Quick answers](#13-where-does-it-go-quick-answers)
14. [Appendix: the same steps without the agent](#14-appendix-the-same-steps-without-the-agent)

## 0. The pilot product

| Repo | What it is | Database use |
| --- | --- | --- |
| `orders-service` | Spring Boot API for orders and payments | Migrates schemas `orders` and `payments` (`shop_db`); writes `audit.audit_log` |
| `billing-service` | Spring Boot API for invoices | Migrates schema `billing` (`billing_db`); reads `orders.orders`; changes `audit.audit_log` |
| `orders-ui` | Angular app for customers | None; calls `orders-service` |
| `ciam-service` | Another team's service: who may do what | Not ours: we only have a context file for it |

![The pilot product: three repos, two databases, one external service](docs/images/pilot-layout.png)

**The one rule behind every "where does it go":** each thing lives once, with whoever changes it.
- A repo's own knowledge goes in that repo.
- A schema goes with the service that runs its migrations.
- What crosses repos goes in the home repo: the hand-offs between repos, data shared between services,
  schemas several services change, and other teams' services.

## 1. Before you start

- Clone the three repos and the kit side by side: `projects/ai-context-kit/`, `projects/orders-service/`,
  `projects/billing-service/`, `projects/orders-ui/`.
- Install Git and Node 18+, and have your agent ready: VS Code with GitHub Copilot, Claude Code, or Codex.
- **For the database step:** a **read-only** user on a **development or QA** copy, never production. The
  agent never connects to a database. You run the export commands it gives you.
- **For the CIAM step:** the context file you were given, and its OpenAPI file if you have one.

## 2. Install

| | |
| --- | --- |
| **You say** | "set up the AI context kit" (with `projects/` open) |
| **You give** | One set of answers. Setup: one home repo for the product (recommended). Repos: all three. Agents: yours. Product context: yes. Pull request check: not now. Databases: yes. Services you call but don't own: ciam-service, with your file |
| **The agent does** | Scans the folder, shows the plan, and runs it after your yes. It creates `product-context/` (the home repo: the kit's skills, agents, hooks and context tool, once for all repos, plus `catalog.json`). It links each repo: a small stamp, a pull request template, and the commit check run from the home repo |
| **You review** | The plan, before saying yes. Setup never commits or pushes |

The plan it shows (real output):

```
Plan (product workspace, home repo product-context; agents: copilot, claude; product context: yes; pull request check: none):
  1. product-context: Create the home repo (skills, agents, hooks, context tool, product pages)
  2. billing-service: Add to the workspace (stamp, commit check, pull request template; no kit copy)
  3. orders-service: Add to the workspace (stamp, commit check, pull request template; no kit copy)
  4. orders-ui: Add to the workspace (stamp, commit check, pull request template; no kit copy)
```

From now on, open the workspace with `product-context/product.code-workspace` in VS Code,
`node product-context/scripts/hub.mjs claude` for Claude Code, or start Codex in `product-context`.
**Open the workspace file, not the `work/` folder:** opened as a plain folder, no tool loads the kit's
skills, agents or hooks. Setup puts `work/product-context.code-workspace` there for that reason (VS Code
offers to open it).

## 3. The catalogue

| | |
| --- | --- |
| **You say** | "fill in the catalogue from the code" (the agent offers this itself after install) |
| **The agent does** | Proposes each repo's description, owner, type and `calls` from the code (HTTP clients and their URLs, `angular.json`, `pom.xml`), and adds ciam-service under `"external"`. It writes them after your yes and regenerates the system map |
| **You review** | Each entry, especially `calls`: it is how a story finds the repos it affects |

## 4. Context for each repo

| | |
| --- | --- |
| **You say** | `/ctx-create`, one repo per chat, services first: orders-service, billing-service, then orders-ui |
| **You give** | Answers to five questions, asked one at a time with a proposed answer to confirm: which mistakes reviewers keep correcting, which platform rules apply, what looks wrong but is deliberate, what an agent must never touch, and what kind of repo this is. Your answers are what the code can't say |
| **The agent does** | Reads the code (commands, layout, integrations, conventions, comments that explain why). Writes `AGENTS.md` (about 100 lines at most), 2–4 rule files per layer, `docs/context/architecture.md`, `known-traps.md` and `CLAUDE.md`. Prunes every line that fails the checklist, and names the code each fact is about in backticks |
| **You review** | Every line, like code. Delete anything generic or wrong. Expect about an hour per repo |

Example (`orders-service/AGENTS.md`, shortened):

```markdown
## Rules that are not obvious from the code
- Order status is an int: 1 PLACED, 2 PACKED, 3 SHIPPED, 7 CANCELLED. Only PLACED and PACKED can be cancelled.
- `OrderService.remove` hard-deletes and exists only for the old admin tool; never use it for customers.

## Where to look
- Known traps: docs/context/known-traps.md
- Tables: docs/context/data/orders/index.md, docs/context/data/payments/index.md
- Calling ciam-service: read ../product-context/context/external/ciam-service/README.md first.
```

## 4b. In-depth context: what to build now

| | |
| --- | --- |
| **You say** | `/ctx-deep` in each repo (or answer the setup question about it once) |
| **You give** | Your choice from its menu, and who owns (reviews) the pages |
| **The agent does** | Shows the pages this repo can have and their state, then builds the ones you chose, one at a time, asking each page's questions in one message |
| **You review** | Each page as it appears; the owner reviews it before it counts |

The menu for orders-service (real output of `node .ai-kit/context-tools.cjs pages`, which the command runs
first):

```
In-depth pages for orders-service (service):
  ○ architecture           missing    modules, entry points, request flow
  ○ domain                 missing    business rules and status lifecycles
  ○ data                   missing    tables: one export per schema, a page per table
  ○ api                    missing    endpoints it serves and calls, errors
  ○ dependencies           missing    services, queues, libraries it relies on
  ○ security               missing    authentication, permissions, secrets
  ○ testing                missing    test layers, data, how to run them
  ○ operations             missing    config, environments, logs, pipelines
```

It asks which to build:
- **Recommended for the next stories** (default): data, the API page if other repos call this one, and the
  area pages for the features your first stories touch.
- **All pages.**
- **Let me pick.**
- **None for now.**

**All pages** is a valid choice, for example if management wants a full readiness score. Each page needs its
owner's review (about 30–60 minutes), and unreviewed drafts count little. The data page has its own step,
next.

## 5. Database context

| | |
| --- | --- |
| **You say** | `/ctx-deep data` in each repo that owns a schema (or pick "data" in the menu; `next` names the repos); for shared schemas, in the home repo |
| **You give** | Confirmation of who owns each schema, then the export files (you run the commands it gives you) |
| **The agent does** | The six steps below |
| **You review** | The owners, the answers it wrote into the table pages, and the "Code and schema disagree" findings |

1. **Who owns each schema.** It reads every repo's migrations (who changes) and entities and SQL (who reads).
   Real output:
   ```
   audit: changed by billing-service, orders-service: shared, no single owner → home repo (context/data/audit/)
   billing: owned by billing-service
   orders: owned by orders-service        read by: billing-service
   payments: owned by orders-service      (a second schema of the same service)
   ```
   You confirm it or correct it, and it records the answer in `catalog.json`.
2. **The export commands.** One per schema, each writing to its owner's folder, with the database name taken
   from each service's configuration:
   ```
   pg_dump --schema-only --no-owner --no-privileges -n orders   -h <dev-or-qa-host> -U <read-only-user> shop_db    > ../orders-service/docs/context/data/orders/schema.sql
   pg_dump --schema-only --no-owner --no-privileges -n payments -h <dev-or-qa-host> -U <read-only-user> shop_db    > ../orders-service/docs/context/data/payments/schema.sql
   pg_dump --schema-only --no-owner --no-privileges -n billing  -h <dev-or-qa-host> -U <read-only-user> billing_db > ../billing-service/docs/context/data/billing/schema.sql
   pg_dump --schema-only --no-owner --no-privileges -n audit    -h <dev-or-qa-host> -U <read-only-user> <database> > context/data/audit/schema.sql
   ```
   `audit` says `<database>` because the two services that change it use different configurations. The
   kit doesn't guess. You run these and say "done", or give it a file you already have.
3. **Table pages.** It runs the import per schema. Each table gets a page whose generated part covers the
   columns, keys, references without a foreign key, and the entity and migrations that use it. The kit keeps
   that part current.
   ```
   Schema import: 2 table(s) from docs/context/data/orders/schema.sql
     Code: 1 entity (1 matched to a table), 0 repositories
     Added:  tables/orders.orders.md · tables/orders.order_items.md · index.md
   ```
4. **What disagrees.** It shows the "Code and schema disagree" findings, for example an entity mapping a
   column the database doesn't have. Either the code is wrong or the export is old. You decide which.
5. **Questions for people, in one message.** These cover references without a foreign key, what the status
   values mean, and which flows write each main table. It writes your answers into each page's "Meaning" and
   "Rules and traps" (for example "`status`: 1 PLACED, 2 PACKED, 3 SHIPPED, 7 CANCELLED"). Start with the
   tables your pilot stories touch.
6. **The links that make it used.** A data overview page per repo, a data-access rule file (so the agent
   opens the table page whenever it touches an entity, repository or migration), and an `AGENTS.md` line.

**Services that only read another's table** get no copy. billing-service's `AGENTS.md` says "reads
`orders.orders` through `OrderView`: see orders-service's table pages". The product data page (step 6)
records it too.

## 6. Product context

| | |
| --- | --- |
| **You say** | `/ctx-product` in the home repo, once every repo has context |
| **The agent does** | Writes the system map (from the catalogue), the **flows** for the features the pilot stories touch, `context/data/across-services.md` and the platform rules |
| **You review** | That each flow page holds only hand-offs. The check warns over 60 lines |

**A product flow is the contract between repos, not feature documentation.** For one feature there are
three pages, each answering a different question:

| | orders-ui page | orders-service page | Product flow |
| --- | --- | --- | --- |
| **Answers** | How the screen works | How the service does it | What passes between them |
| **Contains** | `OrderDetailsComponent`, its states, when Cancel shows, how it shows `CIAM-403` | Endpoint → `OrderService.cancel` → status rules → transaction → `OrderVoided` | The endpoint, its fields and responses, the event and its fields, who listens, rules across the boundaries |
| **Updated when** | The screen changes, in the UI's PR | The logic changes, in the service's PR | The **contract** changes: a home-repo PR linked to the code PR |

The product flow for cancelling:

```markdown
1. orders-ui: Cancel in `OrderDetailsComponent` calls `POST /api/orders/{id}/cancel`. → orders-ui docs/context/order-details.md
2. orders-service asks ciam-service (`orders:cancel`); denied → 403 `CIAM-403`. → orders-service docs/context/order-cancellation.md
3. orders-service publishes `OrderVoided` (`orderId`, `cancelledAt`).
4. billing-service `BillingListener` voids the invoice. → billing-service docs/context/invoicing.md

## Across the boundaries
- `OrderVoided` is published only after the transaction commits; consumers must be idempotent.
- If billing fails, the order stays cancelled and billing retries from the topic. No rollback across services.
```

When the agent finds detail about one repo's internals, it writes it as a **draft area page in that repo**
for its team to review, not in the product flow. And `context/data/across-services.md` holds only what
crosses services:

```markdown
- `billing.invoices.order_id` stores `orders.id` (no foreign key: different databases).
- billing-service reads `orders.status` through `OrderView`.
```

## 7. The external service (CIAM)

| | |
| --- | --- |
| **You say** | `/ctx-external create ciam-service` |
| **You give** | The CIAM context file you have, and its OpenAPI file if you have one |
| **The agent does** | Puts it in `product-context/context/external/ciam-service/` (`README.md`, `api/`, `pack.json` with version and owner) and writes `our-usage.md` from your code (which classes call CIAM, settings, caching, what happens on failure). It adds the catalogue entry (if step 3 didn't) and a line in orders-service's `AGENTS.md`: "Calling ciam-service: read its README first" |
| **You review** | That nothing secret was copied, and what `our-usage.md` says. Later, ask the CIAM team to review the pack |

You don't need an organisation repo for this. When the CIAM team publishes its own pack, point `"source"` at
it and say `/ctx-external update ciam-service`. Details: [EXTERNAL-CONTEXT.md](EXTERNAL-CONTEXT.md).

## 8. Review and commit

`next` now says the context is ready once the pages are reviewed:

```
Next: ask each page's owner to review it: node .ai-kit/context-tools.cjs review <page>  (in their own terminal)
      9 page(s) still draft
```

Each owner reviews their pages and runs `review` themselves; a draft is never marked reviewed by the agent.
Then commit everything on a branch in each of the four repos. Teammates clone `product-context` next to
their repos and say "set up the AI context kit" once, to link the commit check.

```
Next: say "/ctx-story-start <work item id>"
      the context is ready: start a story.
```

A low readiness score at this point is normal. It rises as pages get reviewed and stories add the pages
they needed.

## 9. What is written once, and what each story adds

**Once, before the pilot** (steps 2–8):
- context for every repo;
- table pages for every table, with meanings for the main ones;
- product flows for the pilot's features;
- the CIAM pack.

Also write, before the first story, the **area page for the pilot's area**
(`/ctx-deep area order-cancellation` in orders-service) and the **API page** of a service other repos
depend on (`/ctx-deep api`).

**Not up front:** in-depth pages for every area. The research behind the kit found the risk is pages nobody
reviews and pages nobody reads, which then go stale. Deep pages read on demand work well.

**Each story then adds what it needed.** Using story 5020 below as the example:

| When | What happens to the context |
| --- | --- |
| `/ctx-story-start` | Reads the pages for the files it touches. If no page covers an area, it says so and plans from the code |
| Building | The agent learns things the pages don't have yet |
| `/ctx-story-finish`, update | Every page naming a changed file is updated in this PR or confirmed true: the area page gets the CIAM step, `our-usage.md` gets `CiamClient`, a table page is re-imported if a migration changed |
| `/ctx-story-finish`, new page | If understanding an area took a lot of tracing and there's no page, it writes one from what this story verified, as a draft for the owner to review in this PR |
| A contract changed | It drafts the product flow change as a home-repo PR, linked to this one |
| The agent got something wrong | `/ctx-learn` adds the one line that would have prevented it |

After ten stories, the areas you actually work in have deep, reviewed, current pages.

## 10. A story, end to end

**Story 5020:** only users allowed to cancel orders may cancel one. Cancelling asks ciam-service first, and a
user who may not gets an error with the order unchanged.

![People approve the plan and the code; the agent does the rest](docs/images/story-flow.png)

1. **You say** `/ctx-story-start 5020`. The agent:
   - **reads the work item**, from Azure DevOps if connected or what you paste, and names the branch and
     title from your convention (real output):
     ```
     branch:    feature/5020-cancel-order-only-permission
     title:     feat: 5020 Cancel an order only with permission
     link:      AB#5020
     ```
   - **finds the code** in every repo (`OrderService`, `OrderController`, `OrderDetailsComponent`);
   - **reads only the relevant knowledge:** the pages for those files, the cancellation flow, and the CIAM
     pack (the catalogue says orders-service calls it);
   - **sizes and orders it:** orders-service first, then orders-ui;
   - **lists open questions** for the product owner;
   - **writes the plan** and proposes the branch, asking before creating it. It never pushes.

   An excerpt of the plan the agent wrote in our test, with the CIAM pack:
   ```markdown
   - New `CiamClient`: `POST {ciam.base-url}/api/v1/ciam/permissions/check` with
     `{ subjectId, permission: "orders:cancel", resourceId }`, service token, 800 ms timeout,
     deny on 5xx / connection error / timeout.
   - AC2b (fail closed, pack rule): same result as a denial when ciam-service fails or times out.
   ```
   Without the pack, the same agent marked every CIAM detail "unknown" and guessed the permission name wrong.
2. **The plan review.** A fresh-eyes reviewer agent checks the plan. **You approve it before any code.**
3. **Build:** tests first, one per acceptance check, then the code, service first.
4. **You say** `/ctx-story-finish`. It runs the tests, checks every scenario has one, updates the context as in
   section 9, and writes the pull request title and description with the `AB#5020` link.
5. **You** commit, push and open the pull request. The agent never does.

## 10b. A bug, a review, and work that comes up mid-story

**Bug 5107, found in production:** a cancel goes through when ciam-service times out.

| | |
| --- | --- |
| **You say** | `/ctx-story-start 5107` |
| **You give** | Nothing if Azure DevOps is connected; otherwise paste the bug (steps, expected, actual, Found In) |
| **The agent does** | Works out hotfix from "Found In: Production" and asks which branch to start from; finds `CiamClient` and `OrderService`, reads their pages and the CIAM pack; writes a failing test that reproduces it; explains the root cause; proposes the smallest fix |
| **You review** | The root cause and the proposed fix, before any code. A hotfix always waits for your yes |

The branch and title come from your convention (real output):
```
type:      hotfix (Fixes (production))
branch:    hotfix/5107-deny-cancel-when-ciam-service-times
title:     hotfix: 5107 Deny the cancel when ciam-service times out
link:      AB#5107  (put it in the pull request description)
```
The root cause names whether it was **missing knowledge** (the pack's "on a timeout, deny" rule was not read,
or not written) or a **code mistake**. Missing knowledge gets one line added, so the next story does not
repeat it. Then `/ctx-story-finish` as for a story, with the root cause and the reproduction test in the pull
request description.

**Review before the pull request.** Open a **new chat** on the branch (the chat that wrote the code is a poor
reviewer of it) and say `/ctx-pr-review`, naming the target branch. It runs the checks and reads the rules, the
pages for the changed files, the product flow and the packs, then reports, for example:

| Severity | Where | Finding | Why (rule, page or test) | Suggested change |
| --- | --- | --- | --- | --- |
| Must fix | `CiamClient.java:58` | A 5xx still allows the cancel | ciam-service pack: "deny on 5xx, connection error or timeout" | Treat every failure as a denial |
| Should fix | `OrderServiceTest.java` | No test for the 5xx case | Each change in behaviour has a test | Add one next to the timeout test |

What the skill adds, measured in our test on a seeded change (six planted mistakes): the same model without
the skill, in the same repo, also found all six, because `AGENTS.md` points at the CIAM pack. With the skill
it also gave the source of every finding, caught the pull request title outside the convention and the pack
page that still described the old code, and listed what it had not checked (tests not run, repos not open).
The model finds the bugs; the skill makes the review traceable and adds the kit's own checks.

It never approves: a person reviews and approves the pull request. The same works on a colleague's pull
request (switch to its branch locally).

**Several small stories at once.** Say `/ctx-story-start 5021`. If 5021 has Related stories (say 5022, "show the
cancel reason on the order screen"), the agent lists them with their state and asks: just 5021, all of them,
or pick. Choosing all, it searches once for both, puts the one the other builds on first (the endpoint before
the screen), and says which files both change. Each story still gets its own plan, branch and pull request;
the story pack's "Story set" table shows the order, and `/ctx-story-finish` on the first names the second and
the branch to start it from. Without Azure DevOps connected, name the ids or paste the stories yourself.

**Work that comes up mid-story.** Building story 5020, you notice the order list sorts wrongly and ask the
agent to fix it. It says this is not part of story 5020 and asks: add it to the plan, park the story (it notes
where it stopped in the story pack) and fix it on its own branch with `/ctx-story-start` (work type bug), or note it for later. One
pull request stays one piece of work.

## 11. What the checks say during a story

The commit check runs on every commit, and the pull request check if you added it. Real warnings from the
pilot:

```
# orders-service drops a column billing relies on:
WARN  product-context:context/data/across-services.md:3  names `orders.status`, which this change removes
      from the code (a product page: update it in the home repo, and tell the teams that rely on it)

# orders-service changes an endpoint a page names:
WARN  docs/context/cancelling.md:2  names `POST /api/orders/{orderId}/cancel`, which this change removes from the code

# billing-service adds a migration on a schema orders-service owns:
WARN  V2__flag.sql  changes orders.orders, but catalog.json says schema "orders" belongs to orders-service: agree it with that team

# a branch outside the convention:
WARN  Naming: branch "quick-fix" does not follow the naming convention (feature/{id}-{slug}, hotfix/{id}-{slug}, ...)
```

Only a line anchored to a file that no longer exists blocks a commit; everything else warns.

## 12. What to measure

Over six to ten pilot stories, compared with similar recent stories done without the kit (template:
`templates/story-log.md`):

- files the agent searched before its first edit, and premium requests used;
- review comments and rework rounds;
- mistakes the agent repeated from an earlier story. Tag each one *knowledge* (context could have prevented
  it) or *skill* (it could not);
- warnings from the checks, real or noise. They decide whether the checks stay as warnings, get stricter,
  or get trimmed;
- `context-tools usage` at the end: which pages agents actually opened.

## 13. Where does it go? Quick answers

| Thing | Where |
| --- | --- |
| Build commands, rules, traps of one repo | That repo: `AGENTS.md`, rule files, `docs/context/` |
| How one repo implements a feature | That repo's area page: `docs/context/<area>.md` |
| A schema one service migrates (one or several per service) | That service: `docs/context/data/<schema>/` |
| A schema several services migrate | Home repo: `context/data/<schema>/` |
| A table another service only reads | No copy: the reader's `AGENTS.md` points to the owner's pages; `across-services.md` records it |
| What passes between repos for a feature | Home repo: `context/flows/<feature>.md` (the contract) |
| Data crossing services | Home repo: `context/data/across-services.md` |
| Another team's service (CIAM) | Home repo: `context/external/<service>/` (the organisation context repo once many products use it) |
| How our code calls that service | Next to its pack: `our-usage.md` |
| Branch and pull request naming | `.ai-kit/conventions.json` in the home repo |

## 14. Appendix: the same steps without the agent

| Step | Command |
| --- | --- |
| Where you are | `node .ai-kit/context-tools.cjs next` (in the home repo) |
| Install | `node ai-context-kit/kit/setup.mjs` (asks), or `setup.mjs plan` then `setup.mjs apply --yes` |
| Schema owners and export commands | `node .ai-kit/context-tools.cjs schemas`, then `schemas --write` |
| Table pages | `node <home>/.ai-kit/context-tools.cjs schema-import docs/context/data/<schema>/schema.sql --out docs/context/data/<schema>` (in the owner repo) |
| System map | `node scripts/hub.mjs map` |
| External packs | `node .ai-kit/context-tools.cjs external [<service>] [--sync]` |
| Health | `node scripts/hub.mjs status` · `node .ai-kit/context-tools.cjs names` · `check` |
| Branch and title | `node .ai-kit/context-tools.cjs conventions name --type feature --id <id> --summary "<what>"` |
