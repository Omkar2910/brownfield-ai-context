# ctx kit 4.0: context creation

Version 4.0.0-beta.7. This page explains the first half of the kit: how the context that agents read is created,
which files are written, what each one is for, how the questions to people are asked, and how the context stays
true afterwards. The story half is in [HOW-IT-WORKS.md](HOW-IT-WORKS.md).

## 1. What "context" means here

Context is what a person on the team knows and the code does not say: the command that really runs the tests,
the rule every endpoint follows, the code that looks wrong but is deliberate, the folder nobody may edit by hand,
the areas where a change needs a person's yes. An agent in a new chat knows none of it. Without it, each chat
re-discovers the repo and makes the same mistakes reviewers have corrected before.

The kit writes context in **three levels**. Level 1 is the default for every repo. Levels 2 and 3 are added when
the team needs them.

| Level | Where | Written by | Default? | What it holds | Read by agents |
| --- | --- | --- | --- | --- | --- |
| **1. Repo essentials** | each repo: `AGENTS.md`, rule files, `CLAUDE.md`, `sensitivePaths` | `ctx-create` (agent `ctx-context`) | **yes** | commands, layout, rules that are not obvious, traps, sensitive areas, where to look | every chat, at the start |
| **2. Product picture** | the home repo of a product workspace: `context/` | `ctx-product` | yes, in a workspace | architecture across repos, end-to-end flows as contracts between repos, glossary, platform rules (auth, errors, logging), cross-service decisions, which service owns which database schema | when a story crosses repos |
| **3. In-depth pages** | each repo: `docs/context/` | `ctx-deep` (installed by default) | no: pages on request | one page per dimension (domain and business rules, data, API, security, testing, screens, design system, operations, dependencies, decisions) and one page per feature area | only when a task needs that page |

Plus, at any level: **external context** for services the team calls but does not own (`ctx-external`, extra), and
**lessons** added after each story (`ctx-learn`, default).

Why Level 1 is short: studies of coding agents found that long, generated overview files make agents slower and
often no more accurate, while short, human-checked facts help. In the 15 December test, the kit with only Level 1
context passed 107 of 114 hidden upstream tests, against 97 and 96 for a plain agent. Levels 2 and 3 were not
part of that test; section 9 says when they are worth it.

## 2. The flow

The person is asked at the points marked **Q**.

```mermaid
flowchart TD
  S["Setup<br/>Q: which repos and tools?<br/>Q: check existing problems? none / quick / full"] --> G["1. Read the code<br/>commands, layout, conventions, traps<br/>(writes nothing)"]
  G --> H{"health check<br/>chosen?"}
  H -->|quick or full| HC["1b. Health check, read-only<br/>Q: which pattern should new code use?"]
  H -->|none| Q
  HC --> Q["2. Q: five questions<br/>review mistakes, must-follow rules,<br/>deliberate oddities, hands-off files, sensitive areas"]
  Q --> D["3. Draft AGENTS.md<br/>4. Prune  5. Check"]
  D --> R["Q: owner reviews and commits"]
  R --> ST["Stories start<br/>after each one, Q: keep these lessons?"]
  ST --> R
```

Time: about 30 minutes of agent time and 30 to 45 minutes of a person's time per repo for Level 1.

## 3. Setup: where context creation starts

`/ctx-setup` (or `node kit/setup.mjs`) scans the folder, shows each repo with its kind and whether it has context,
then asks one question at a time, recommended answer first. The questions that shape context:

| Setup question | What it decides |
| --- | --- |
| One home repo, or each repo on its own | whether Level 2 (product picture) exists |
| Product context: write the product pages after install? | runs `ctx-product` in the home repo |
| Context now: which repos | runs `ctx-create` in those repos (default: those without `AGENTS.md`) |
| In-depth context: recommended for the first stories, all, pick, none | runs `ctx-deep` with that choice after `ctx-create` |
| Databases: do the services use them? | works out which service owns each schema and gives export commands (structure only, read-only user, never production) |
| Context from outside your repos | creates a folder per external service or document, for `ctx-external` |
| Sensitive paths | the globs written to `workflow.json` `sensitivePaths` |

## 4. Level 1: `ctx-create`, step by step

Run it by picking the `ctx-context` agent and saying "create", or typing `/ctx-create`.

**You talk to one agent, ctx-context, in plain words; it picks the skill.**

| Say to ctx-context | It runs |
| --- | --- |
| "create the context" | `ctx-create` (Level 1) |
| "health check" | `ctx-health` (optional, read-only) |
| "deep context for data", "document the loan area" | `ctx-deep` (Level 3) |
| "draw the repayment flow" | a Mermaid diagram in the right page |
| "product context" (home repo of a workspace) | `ctx-product` (Level 2) |
| "remember this" | `ctx-learn` |

Each of these is optional and independent: deep pages and diagrams do not need the health check, and nothing
waits for a problem to be fixed.

`ctx-create` is a **skill** (a step-by-step procedure), not an agent. The **ctx-context** agent runs it when you
pick that agent and say "create"; you can also type `/ctx-create` in any chat. The same holds for `ctx-learn`
(lessons) and `ctx-health` (health check). Skills say how; agents decide when.

### Step 1. Gather facts (writes nothing)
- Build, test, lint and run commands, taken from the build files and pipeline files. It runs the test command
  once if it is quick, to confirm it works, and notes how to run one test class or file.
- Layout: each top-level module or folder and what it is for, one line each.
- Conventions the code follows every time: how an endpoint checks permissions, the error format, where
  migrations live, how a screen calls the API.
- Traps: generated code, released migrations, `WHY`/`HACK`/`NOTE` comments, time zones, caches, size limits.
- Existing `AGENTS.md`, `CLAUDE.md`, README and docs are read as a source, never copied: every line kept must be
  confirmed in today's code.

### Step 1b. Health check (optional)
Only when the team chose **quick** or **full** (`health.depth`; asked once, and **none** is the recommendation
for a new or modern repo). The agent looks for problems in the existing code, read-only, and asks which pattern
new code should follow where it finds two ways of doing one thing. It writes a "Legacy patterns: do not copy"
section into `AGENTS.md` **only** for patterns a person confirms; with nothing confirmed, there is no section.
Full detail: [LEGACY-CODE.md](LEGACY-CODE.md).

### Step 2. Ask a person: the part only people can do
**How the questions are asked:** with the tool's question pop-up when it has one (VS Code's ask-questions tool,
Claude Code's `AskUserQuestion`), one question per prompt, with what the agent found in the code as the first
option, so the person often only confirms. Without a pop-up, all questions come as one numbered list and the
agent waits. A question the code already answers clearly is skipped, and the agent says what it took from the
code.

| # | Question | Why it is asked | Where the answer goes |
| --- | --- | --- | --- |
| 1 | Which mistakes do reviewers correct again and again in pull requests here? | the most valuable rules are the ones agents (and new people) get wrong | "Rules that are not obvious" |
| 2 | Which rules must every change follow (permissions, logging, error format, data access)? | the code shows the pattern, not that it is mandatory | "Rules that are not obvious" |
| 3 | Is there code that looks wrong but is deliberate? (the agent names odd spots it found) | stops an agent "fixing" a deliberate choice | "Traps", with the reason |
| 4 | Which files or folders must an agent never change by hand? | generated clients, released migrations, vendored code | "Rules that are not obvious" |
| 5 | Which areas are sensitive, where a change needs a person's yes before code? | money, permissions, personal data, shared contracts | "Sensitive areas", and `workflow.json` `sensitivePaths` if the person agrees |

### Step 3. Draft `AGENTS.md`
From the template, under 100 lines (the check warns above 150). Every rule is written as
`<rule>. <reason in a few words>.` and names the code it is about in backticks (`OrderService.remove`,
`orders.status`), so an agent can search for it and the check warns when that code changes. A rule that applies
only to some files goes in a scoped rule file instead. The agent shows a diff before changing a file that exists.

### Step 4. Prune
Every line goes through the prune checklist and is deleted unless every answer is yes:
1. Would a capable engineer **not** find this with a search or by opening the obvious file within a minute?
2. Is it true today (the command runs, the path exists, the code follows the rule)?
3. Would getting it wrong cause a real bug, a failed review or a wasted hour?
4. Is it said only once?
5. Is it in the narrowest place (always-on only if it applies to most tasks)?

Always deleted: directory trees, dependency and version lists, generic advice ("write clean code"), text copied
from platform docs. Target: at least 70% of lines pass question 1. When pruning an existing file, the agent lists
what it removed and why, so the person can keep a line.

### Step 5. Check
`node .ai-kit/context-tools.cjs check` must show no errors (a referenced file or name that does not exist is an
error). The agent never invents a command or rule it did not see in the code or hear from a person. It ends with
what changed (files and line counts), which answers came from a person and which from the code, and the next step:
the owner reviews and commits it on a branch.

## 5. The files Level 1 creates

| File | Created when | What it is for | Who reads it |
| --- | --- | --- | --- |
| `AGENTS.md` | always | the repo's essentials (sections below), read at the start of every chat | Copilot, Codex, Claude Code (through `CLAUDE.md`), Cursor and others that read `AGENTS.md` |
| `CLAUDE.md` | the repo is set up for Claude Code | one line, `@AGENTS.md`, so Claude Code reads the same file | Claude Code |
| `.github/instructions/*.instructions.md` | a rule applies only to some files (Copilot) | scoped rules with an `applyTo` glob, for example all migration files | Copilot |
| `.claude/rules/*.md` | the same, for Claude Code | scoped rules with a path glob | Claude Code |
| nested `AGENTS.md` in a folder | a scoped rule must also reach Codex | Codex reads only `AGENTS.md` files, the nearest one wins | Codex and others |
| `docs/context/health.md` | the health check ran | findings and a ranked backlog, for people | people; agents only when asked |
| `.ai-kit/workflow.json` `sensitivePaths` | the person agreed in question 5 | globs where every change waits for a yes and gets the security review | ctx-dev, ctx-security |

**The sections of `AGENTS.md`:**

| Section | What goes in it | Example (illustrative) |
| --- | --- | --- |
| Title and one or two lines | what the repo does, who calls it, main stack | "Loan servicing API, called by the web app and the batch jobs. Java 21, Spring Boot." |
| Commands | build and unit tests, one test, run locally, lint and integration tests, exactly as the build files say | `./gradlew :fineract-provider:test --tests '*LoanTest'` |
| Layout | one line per module or folder | "`fineract-loan/`: loan products, schedules, repayments" |
| Rules that are not obvious from the code | answers to questions 1, 2 and 4, each with its reason and the code it names | "Permissions are checked through `PlatformSecurityContext.authenticatedUser().validateHasReadPermission`, never in controllers. Audit relies on it." |
| Traps | numbered, each with why it bites | "1. Released Liquibase changesets are never edited; add a new one. Checksums fail on every installed system." |
| Sensitive areas | answers to question 5, with globs | "Repayment allocation: `**/loanaccount/domain/**`. Money moves." |
| Legacy patterns: do not copy | **only if** the health check ran and a person confirmed a legacy pattern; otherwise this section does not exist | "Data access: new code uses Spring Data repositories. `*ReadPlatformServiceImpl` SQL strings are legacy: do not copy." |
| Where to look | one line per context file, worded by the task that needs it; the term map line; the home repo's `AGENTS.md` in a workspace. A file with no line here (and no link from a page that has one) is never opened, and `check` says so | "- Changing tables, queries or migrations: `docs/context/data.md`" |
| (file) `docs/context/glossary.md` | the starter term map: 8 to 20 rows of the words stories and tickets use, and the code behind them (screen labels, routes, entities), plus the person's own words | "\| borrower, customer \| a client \| `ClientsViewComponent`, `GET /clients/{id}` \|" |
| Definition of done | the test command passes, new behaviour has tests, update this file when a command, rule, trap or contract changes | |

## 6. Level 2: the product picture (`ctx-product`, product workspace)

In a product workspace the home repo holds what no single repo owns. `ctx-product` first agrees the list of pages
with the person, then writes one page at a time, architecture first, each fact naming code in a repo.

| Page | What it is for |
| --- | --- |
| `context/architecture.md` | the repos, what each does, what calls what (from `catalog.json` and the code) |
| `context/flows/<flow>.md` | one per important end-to-end flow (usually the 3 to 6 things users do most or that break most), written as contracts between repos: which repo calls which endpoint with which fields, which events go where, what happens when one side fails. About ten steps; what happens inside one repo stays in that repo |
| `context/glossary.md` | the product's words and the code names behind them, so "rating summary" in a story leads to the right screen and endpoint |
| `context/platform/*.md` | platform rules every repo follows: authentication, errors and logging, runtime configuration, micro-frontend loading; each has its own "Where to look" line naming the words a story would use ("config properties, environment variables, feature flags") |
| `context/decisions/` | product-wide decisions and their reasons |
| `context/data/across-services.md` | data shared between services, and which service owns each database schema (worked out from migrations and entities, confirmed by the person) |
| `catalog.json`, `context/system-map.md` | every repo with type, owner and calls/uses/loads; the generated system map |

With `diagrams: key` or `all` in `workflow.json`, the architecture page gets a system diagram and each flow page a
sequence diagram, written in Mermaid with real code names so they can be reviewed in the pull request and checked.

Every page starts as `status: draft`. Its owner (the tech lead of the repos it covers) reviews it and marks it
reviewed. `node scripts/hub.mjs check` lists names no repo has any more and references that no longer resolve.
When a repo joins later, `/ctx-product update` changes only the pages that repo affects.

## 7. Level 3: in-depth pages (`ctx-deep`)

Installed by default since 4.0.0-beta.6; pages are written only on request (nothing is required, nothing checks
for them; `context-tools pages` and `readiness` show what exists). It starts with a menu (`context-tools pages`): the pages this kind of repo can
have, each missing, draft or reviewed. The person picks **recommended for the next stories** (data if the repo
migrates a schema, API if other repos call it, the area pages for the features the next stories touch,
architecture if missing), **all pages**, **let me pick**, or **none for now**. Then a discovery pass over the
repo (stack, file kinds, domains, style per file kind) and one page at a time, each with the questions it needs
asked in one message.

| Page | What it holds |
| --- | --- |
| architecture | layers, entry points, main flows, integrations |
| domain | business concepts, calculation and validation rules, status lifecycles: the business logic a new chat cannot guess |
| data | one page per table from a schema export (`schema-import`), with what people wrote kept on refresh |
| api | endpoints, permissions, error codes, who calls them |
| security | authentication, permission model, secrets handling, personal data |
| testing | test layers, fixtures, how to run what |
| screens, design system | routes and components; design tokens and the design-to-code map (UI repos) |
| operations, dependencies, decisions | how it runs, what it depends on, why things are the way they are |
| area pages | one per feature area: the rules and places a story in that area touches |

With `diagrams: key` or `all`, pages get Mermaid diagrams: a module diagram, sequence diagrams for areas, and with
`all` state diagrams for status lifecycles and an entity diagram from the schema export. `/ctx-deep diagram <topic>`
draws one on request. Each page takes its owner about 30 to 60 minutes to review; unreviewed drafts count little and can mislead, so
the menu recommends only the pages the next stories need. Agents open a page only when the task needs it.

**External context** (`ctx-external`, extra): for a service the team calls but does not own, or a document the
code must follow (a partner's file format, a regulation), the team drops the files they have into
the home repo's `context/external/<name>/sources/` (or `docs/context/external/<name>/sources/` in a single repo) and the skill builds a short context pack from them.

## 8. How an agent finds the right page (it never reads them all)

There is one index, and it is the file the agent already reads: **`AGENTS.md`, section "Where to look"**. Each
in-depth page adds one line there, worded by task, for example
"Changing repayment or interest rules → `docs/context/areas/loan-repayment.md`". Big pages have their own small
index one level down (the data page links one index per schema, which links one page per table). Nothing under
`docs/context/` is loaded into a chat by itself.

```mermaid
flowchart TD
  S["A story arrives<br/>(ctx-dev reads the work item)"] --> W{"Product workspace?"}
  W -->|yes| H["Home repo AGENTS.md<br/>points to: catalog.json, system map,<br/>platform rules, contracts, flow pages"]
  W -->|no| R
  H --> R["Repo AGENTS.md (always read)<br/>rules, traps, sensitive areas,<br/>Where to look = the index"]
  R --> M{"Does a Where to look line<br/>match this story?"}
  M -->|yes| P["Open only that page<br/>(and a sub-index if it has one,<br/>e.g. data → schema → one table)"]
  M -->|no| C["Vague words: term map + find &lt;words&gt;<br/>then search the code by the names it gives<br/>(screen text, endpoint, table)"]
  P --> C
  C --> B["Build"]
```

| Step | What the agent reads | Why it stays small |
| --- | --- | --- |
| 1 | `AGENTS.md` of each repo the story changes, plus the home repo's in a workspace; never the other repos' | under 100 lines each, 150 with in-depth pages; a two-repo story reads about 300 lines |
| 2 | the one page a "Where to look" line names for this kind of task | one line per page, worded by task, so the agent matches the story to a line |
| 3 | a sub-index only if that page has one (data, external packs) | it links pages by table or topic; the agent opens one |
| 4 | the code | the story skill says: stop once you can name the files to change; never read whole context folders |

Some tools also load the `AGENTS.md` at the root of every folder open in the window, so open only the repos a story
needs: `node scripts/hub.mjs workspace <area|repo>` in the home repo writes a VS Code workspace with just those.

**The lines are the index.** No separate index page is needed; a repo with more than about 10 pages may group
them in `docs/context/README.md` and give `AGENTS.md` one line to it. In the home repo the same holds: one line per
platform page, one per flow (by feature and the repos in order), and lines for architecture, the term map, data
across services, contracts, external packs, initiatives and decisions.

**Checked:** `node .ai-kit/context-tools.cjs routes` lists every context file with what sends the agent to it
(every chat, a file path, a story step, a "Where to look" line, a link from a page) and the line that says when.
`check` warns at commit about a page nothing points to, `doctor` summarises it, and `ctx-create`, `ctx-deep` and
`ctx-product` add the line for each page they write. HOW-IT-WORKS section 6b has the full routing table.

**Lookups without AI**, for when the wording of a story does not match any line:
- `node .ai-kit/context-tools.cjs find <words>`: where the story's words appear (screen text, routes,
  endpoints, context pages, file names), ranked.
- `node .ai-kit/context-tools.cjs pages-for <file>...`: the context lines and pages tied to the files about to
  change (by a code name they mention or an anchor), including product pages in the home repo.

Both are plain scripts (no AI, no tokens) and return a short list. The story skill (`ctx-story` step 1, "Locate")
runs `find` when the work item's words do not name the code, and `pages-for` on the files it is about to change.
`find` searches files that are not committed yet, and counts screen text in the source language only
(`findLocale` in `workflow.json`, default `en`). `doctor` warns when `.gitignore` hides `docs/context/`.

**Proof that the route ran:** `find --explain` prints the search terms, the weight of each kind of place and each
hit's score. Every `find` and `pages-for` call (by an agent in any tool, by a person, or through MCP) is appended to
`.git/ai-kit/lookups.jsonl` with the time, the caller (claude-code, vscode, codex, ci, terminal) and the top answers;
`node .ai-kit/context-tools.cjs lookups` prints them. Context pages an agent opens go to `reads.jsonl` (`usage`).

## 9. Which level a team needs

| The team says | Add |
| --- | --- |
| "Agents keep making the mistakes reviewers already correct" | Level 1 is the fix; grow it with lessons |
| "Stories cross a service and a UI, and agents miss the other side" | Level 2 flows and glossary |
| "Nobody in the chat knows the business rule; it is only in the code" | Level 3 domain and area pages for those areas, reviewed by the person who knows them |
| "We call another team's service and agents guess its API" | external context for that service |

Levels 2 and 3 cost reviewer time and go stale faster. The proposed test for them is the "no-person" test: run
stories where nobody answers the agent's questions, with and without the pages, and keep a page only if it changes
the result.

## 10. How context stays true

| Mechanism | When | What it does | AI? |
| --- | --- | --- | --- |
| post-edit hook | after the agent edits a file | names any context line about that file, so the agent can keep it true | no |
| pre-commit check | at every commit | `context-tools check --staged`: a reference to a file or name that no longer exists fails the commit | no |
| pull request check (optional) | each pull request | `context-tools ci`: the same check plus a readiness summary | no |
| `ctx-learn` after a story | end of each story | up to 3 lessons from the person's corrections or accepted review findings; each saved only if the person says keep, in the narrowest place | yes |
| `ctx-context` audit and prune | on request (for example each quarter) | labels each line broken, stale, duplicated, findable by search, too broad, or fine; removes what the person agrees to | yes |

Rules for lessons: a lesson comes from a person's correction, an accepted review finding or an incident, never
from the agent's own guess. One case may be an exception, so the agent asks whether it is a rule. A new rule that
contradicts an old one replaces it only after the person says which is right. Every rule names its code, so the
check flags it when that code goes.

## 11. Commands

| Ask | What runs |
| --- | --- |
| ctx-context: "create" or `/ctx-create` | Level 1 for this repo |
| ctx-context: "audit" / "prune" | review or trim the existing context |
| `/ctx-learn` | turn one correction into one rule now |
| `/ctx-product`, `/ctx-product update` | Level 2, in the home repo |
| `/ctx-deep`, `/ctx-deep data`, `/ctx-deep area <feature>` | Level 3 |
| `node .ai-kit/context-tools.cjs check` / `status` / `doctor` | check context against the code; sizes; is the kit wired up |
