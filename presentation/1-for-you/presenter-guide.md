# ctx kit: the presenter's guide

Everything about the kit as it is today (kit 2.9.1), so you can answer any question about any part of it.
Read sections 1 to 4 before a meeting; section 15 has the technical detail (how the readiness score is calculated, how each check works); use the rest as a reference. The diagrams are in
[../4-diagrams/v2/](../4-diagrams/v2/).

**Contents**

1. [The one-minute version](#1-the-one-minute-version)
2. [The problem it solves](#2-the-problem-it-solves)
3. [What the kit is, and what it is not](#3-what-the-kit-is-and-what-it-is-not)
4. [The architecture in one picture](#4-the-architecture-in-one-picture)
5. [Every component](#5-every-component)
    - 5.1 [Skills (14)](#51-skills-14)
    - 5.2 [Agents (2)](#52-agents-2)
    - 5.3 [Hooks (4)](#53-hooks-4)
    - 5.4 [context-tools, the engine](#54-context-tools-the-engine)
    - 5.5 [The knowledge: pages and files](#55-the-knowledge-pages-and-files)
    - 5.6 [The home repo and hub.mjs](#56-the-home-repo-and-hubmjs)
    - 5.7 [Installer and setup](#57-installer-and-setup)
    - 5.8 [Checks without an agent](#58-checks-without-an-agent)
    - 5.9 [Naming convention](#59-naming-convention)
6. [The workflows](#6-the-workflows)
7. [A product with many repos](#7-a-product-with-many-repos)
8. [Databases and schemas](#8-databases-and-schemas)
9. [Context from outside our repos](#9-context-from-outside-our-repos)
10. [Guardrails and security](#10-guardrails-and-security)
11. [How each agent tool loads the kit](#11-how-each-agent-tool-loads-the-kit)
12. [What we have measured, honestly](#12-what-we-have-measured-honestly)
13. [Where it fits in the enterprise knowledge layers](#13-where-it-fits-in-the-enterprise-knowledge-layers)
14. [Current limits](#14-current-limits)
15. [Technical details](#15-technical-details): readiness score, page metadata, names check, checks, pages-for, hooks, schemas, naming, packs, next, settings, MCP, installer, CI
16. [Questions you will be asked](#16-questions-you-will-be-asked)
17. [Glossary](#17-glossary)

---

## 1. The one-minute version

> Coding agents (GitHub Copilot, Claude Code, Codex) write good code but do not know our system: who owns a
> table, which event another team listens for, what a status value means. The ctx kit gives them that
> knowledge as short Markdown pages that live in git next to the code. Agents read only the pages for the
> files they change. Checks that run on every commit and pull request, with no agent involved, fail when a
> page names code that no longer exists, so the pages stay true. People stay in charge: agents never push,
> raise or approve pull requests, and never connect to a database. It is plain files and one Node script:
> no server, no database, no vector store.

Three ideas to remember: **verified knowledge next to the code**, **kept true by checks**, **people in charge**.

## 2. The problem it solves

| Problem | What happens without the kit | What the kit does |
| --- | --- | --- |
| Unwritten rules | The agent changes a table another service owns, or renames a field another team reads | The catalogue records schema owners and who calls whom; pages record the rules; the agent reads them for the files it changes |
| Knowledge in people's heads | New joiners and agents ask the same few people; old documents are scattered and wrong | Owners confirm short pages once; `/ctx-onboard` walks a new joiner through them |
| Context goes stale | A context file written once is wrong a few releases later, and nobody notices | Every name a page mentions is checked against the code on every commit and pull request |
| Agents read too much or too little | Whole folders of documents in every chat, or nothing | `pages-for` returns exactly the pages for the files being changed |
| Inconsistent workflow | Each developer prompts differently; no plan, no review | The story and bug skills follow plan → approve → review → test-first build → review |

## 3. What the kit is, and what it is not

**It is:**

- A set of plain files installed into our repos: skills (commands the agent runs), agents, hooks, rule files,
  and one Node script (`context-tools.cjs`, no dependencies).
- A way of keeping knowledge: short pages in each repo, plus a home repo for what no single repo owns.
- A set of checks that need no agent: a git commit hook and a pull request check.
- Tool-neutral: the same skills work in GitHub Copilot (VS Code), Claude Code and OpenAI Codex.

**It is not:**

- A server, a database, a vector store or a RAG system. Agents search the files directly.
- An enterprise knowledge platform. It covers engineering knowledge for coding agents.
- Something that acts on its own: it never pushes, raises or approves pull requests, and never touches a database.
- A replacement for reviews: a person approves every plan, every page and every merge.

## 4. The architecture in one picture

![Components](../4-diagrams/v2/01-components.png)

Read it left to right: a developer asks; the coding agent runs the kit's skills and the hooks fire on their own;
the kit's engine (`context-tools`) finds the pages for the change; the knowledge lives in git (the product's
home repo and each repo); sources feed the pages; the checks with no agent keep them true.

---

## 5. Every component

### 5.1 Skills (14)

A skill is a folder with a `SKILL.md`: instructions the agent follows when you type its command or ask for
the job it describes. All are named `ctx-…` so typing `/ctx` lists them, and they never clash with an agent's
built-in commands (Claude Code has its own `code-review`, for example).

**Set up and build context**

| Skill | What it does | When | What it produces |
| --- | --- | --- | --- |
| `/ctx-setup` | Installs, extends or upgrades the kit: add a repo, add an agent tool, add the pull request check, link a teammate's clone, check it works | Once per product, and when something changes | Installed files; a "what's next" |
| `/ctx-create` | Writes what every chat reads: a lean `AGENTS.md`, rule files per path, an architecture page and known traps | Once per repo, after install | `AGENTS.md`, rule files, `docs/context/architecture.md`, `known-traps.md` (drafts for the owner) |
| `/ctx-deep` | Builds the in-depth pages. Shows a menu (architecture, domain, data, API, dependencies, security, testing, operations, screens, area pages) with their state and asks which to build: the ones the next stories need, all, the ones you pick, or none | After `/ctx-create`, or when a story needs a page | One page at a time, in `docs/context/` |
| `/ctx-update` | Changes only the lines whose facts changed: after code changes, when checks flag a page, after a kit upgrade or a migration | Whenever pages fall behind | Edited lines, nothing else |
| `/ctx-learn` | Turns a mistake, review comment, incident or repeated question into one short rule in the right file, with the reason | After correcting an agent, or after an incident | One rule line |
| `/ctx-assess` | Scores context readiness 0–100 over 12 dimensions, with evidence (code understanding, architecture, domain, data, API, dependencies, security, testing, operations, decisions, provenance, freshness) | After pages are reviewed; to track progress | A score and the biggest gaps |
| `/ctx-external` | Context from outside our repos: another team's service, a vendor product, or a document we must follow (a partner's file format, a regulation). Keeps the original files, writes a short pack and our own usage page, registers it, shares it | When someone gives you a file, or a story calls a service we don't own | `context/external/<name>/` with `sources/`, `README.md`, `our-usage.md` |

**Daily work**

| Skill | What it does | What it produces |
| --- | --- | --- |
| `/ctx-story-start` | Reads the work item; offers related stories (you choose); finds the code in every repo open in the window; sizes the story (tiny, small, normal); reads only the relevant pages; shows a story pack in the chat; prepares one OpenSpec change per repo that changes; asks the design reviewer to check the plan | A story pack, change folders, a branch name, a reviewed plan |
| `/ctx-story-finish` | Runs the tests; checks each acceptance check has a test; verifies against the plan; checks and updates the pages; offers an area page; writes the pull request title and description | Tests run, pages updated, pull request text |
| `/ctx-bug-start` | Works out hotfix (found in production) or bugfix (QA, UAT) from the convention; reproduces the bug with a failing test first; finds the root cause (missing knowledge or code mistake); proposes the smallest fix and waits for a yes; then `/ctx-story-finish` | A failing-then-passing test, a root cause, a fix, a rule if knowledge was missing |
| `/ctx-pr-review` | In a fresh chat, reviews a branch or a colleague's pull request: rules and pages for the changed files, names and data checks, a test per change in behaviour, the naming convention, security, contracts with other repos and outside services | Findings with severity, file and line, and the rule each comes from. Never approves or posts |
| `/ctx-onboard` | A guided tour of the repo and its AI workflow for a new joiner | A walkthrough in the chat |

**Across repos (in the product's home repo)**

| Skill | What it does |
| --- | --- |
| `/ctx-product` | Writes and refreshes product-level context: system architecture, the flows across repos (as contracts: endpoints, events, fields, under 60 lines each), glossary, platform rules, cross-service decisions |
| `/ctx-cross-repo-story` | Plans and runs a story that touches several repos (services, UIs, shared libraries), producers first |

### 5.2 Agents (2)

| Agent | What it does | Limits |
| --- | --- | --- |
| `ctx-design-reviewer` | Reviews a story's plan with fresh eyes, before any code: reads the proposal, specs, design and tasks with **no memory of the chat that wrote them**, checks them against the code and the pages, reports gaps | Read-only |
| `ctx-steward` | Maintains context: create, update, audit, prune, a sprint digest, a quarterly review | Edits context files only; the guard hook refuses anything else, including organisation rules |

On Codex, which has no custom agents, the design reviewer is installed as a skill (`ctx-design-review`).

### 5.3 Hooks (4)

Hooks run on their own at fixed moments; nobody has to remember them. All four call `context-tools`.

| Hook | When | What it does |
| --- | --- | --- |
| Chat start (`session-start`) | A chat begins | A short note: context health, the next setup step, any outside-context files waiting to become a pack |
| After each edit (`post-edit`) | The agent edits a file | Names the pages and lines that describe that file, so the agent updates them in the same change |
| Before finishing (`stop`) | The agent tries to end its turn | If files it edited broke a page or touched code a page describes, it blocks **once** with the list; never twice in a row |
| Guard (`guard`) | Before an edit by the steward | Refuses edits outside context files, and any change to organisation rules |

Every hook run is logged in the repo's git folder (never committed); `doctor` reads the log to show they run.

### 5.4 context-tools, the engine

One file, `.ai-kit/context-tools.cjs`: Node 18+, no dependencies, Windows, macOS and Linux. Skills, hooks, the git
hook and the pull request check all call it, so the same rules apply everywhere. Deterministic: no AI, no tokens.

| Command | What it does |
| --- | --- |
| `pages-for <files>` | The pages and lines that describe these files. This is how agents read only what is relevant |
| `check [--base <ref>] [--staged]` | The main check: pages naming code that no longer exists, schema ownership, migrations without a new schema export, branch naming, size budget |
| `names` | Every name pages mention in backticks, and the ones the code does not have |
| `next` | Where the setup stands and the one thing to do next, with the exact words to say to the agent |
| `pages` | The in-depth pages this repo can have, and which are missing, draft or reviewed (the `/ctx-deep` menu) |
| `schemas [--write]` | Which repo changes each database schema and which only read it, from migrations, entities and SQL; records it in the catalogue |
| `schema-import <dump>` | One page per table from a schema export (DDL or tbls); keeps what people wrote |
| `external [<name>] [--new] [--sync]` | Outside context packs: where they are, versions, warnings, secrets in given files; `--new` makes the folder for your files |
| `pack` | For a service we own: builds the pack other teams read |
| `conventions type\|name\|check-branch\|check-title` | Works out the work type and the branch and pull request names; checks them |
| `review <pages> --by <name>` | Marks pages as reviewed by a person, with the date |
| `readiness` | The 0–100 score over 12 dimensions |
| `doctor` | Is the kit wired up: hook files, git hook, settings, last hook runs |
| `status` | Version, number of pages, size of what every chat reads |
| `ci` | The pull request check: check, story check, readiness summary |
| `mcp` | Serves `pages-for`, `check`, `readiness` and `status` to agents as a local MCP server |
| `migrate` | Upgrades page format after a kit upgrade |

### 5.5 The knowledge: pages and files

**In each repo**

| File | Read when | Contents |
| --- | --- | --- |
| `AGENTS.md` (and `CLAUDE.md` pointing to it) | Every chat | Build and test commands, the rules, an index of where to look. Kept small on purpose |
| Rule files (`.github/instructions/`, `.claude/rules/`) | When the agent edits matching paths | Rules for particular paths (for example, every migration file) |
| `docs/context/architecture.md`, `known-traps.md` | When relevant | How the repo is built; the traps people fall into |
| In-depth pages (`docs/context/…`) | When `pages-for` or the index points to them | Domain, data, API, dependencies, security, testing, operations, screens, area pages for features |
| `docs/context/data/<schema>/schema.sql` | By the checks; tables pages for agents | One export per database schema this repo owns |
| `openspec/` | During a story | Specs and change plans |
| `docs/stories/` | Rarely | Story packs (what a story needed) |
| `.ai-kit/kit.json` | By the tools | Kit version and the link to the home repo |

**How a page is written:** short, with front matter (type, status draft or stable, dimension, owner, review dates).
It names the code it describes in backticks: `OrderService.cancel`, `orders.status`, `POST /api/v1/orders`. A
page counts as verified only after its owner reviews it (`review --by`).

### 5.6 The home repo and hub.mjs

One home repo per product (any name; `<product>-context` is a good one). It holds:

| Item | Purpose |
| --- | --- |
| `catalog.json` | The repos, who calls whom, which repo owns which database schema, outside services |
| `context/flows/` | Product flows: the contract between repos per feature |
| `context/data/<schema>/` | Exports of schemas several repos share |
| `context/external/<name>/` | Outside context packs, with the original files in `sources/` |
| `context/platform/` | Rules every repo follows |
| `.github/ .claude/ .agents/` | The skills, agents and hooks, once for the whole product |
| `.ai-kit/` and `.githooks/` | The engine and the commit check used by every repo |
| `product.code-workspace` | Opens every repo in one VS Code window |
| `scripts/hub.mjs` | Product commands (below) |

`hub.mjs` commands: `map` (system map from the catalogue), `workspace` (a VS Code workspace for an area),
`impact <repo>` (who depends on it), `status` (per repo: cloned, context, check result), `clone`, `contracts`
(compare API contracts), `check` (product pages against the repos), `readiness`, `claude` (start Claude Code in the
home repo with the repos added).

**Open the workspace file, not the folder.** Skills and hooks load only from the folder a tool opens or starts in.
Opening the folder that holds the repos loads none of them; setup leaves a note there and in each repo saying how to
open it properly.

### 5.7 Installer and setup

- `kit/setup.mjs`: the guided way. Asks a few questions (one repo or a product workspace, which repos, which
  agent tools, pull request check, OpenSpec, Graphify), shows the plan, runs it after a yes. Run again, it shows only
  what is left.
- `kit/install.mjs`: the direct way. `--create-workspace` for a home repo; `<repo> --workspace <home>` to add a repo;
  `--tool copilot|claude|codex|all`; `--ci azure|github`; `--upgrade`; `--org` for organisation rules; `--dry-run`.
- It only **adds** files and reports what already exists; everything it adds is ordinary files you review and commit.
- The `SETUP-AGENT.md` lets an agent run setup for you, asking the same questions.

### 5.8 Checks without an agent

| Check | Where | Catches |
| --- | --- | --- |
| Commit check | Git pre-commit hook, shared from the home repo | A page that names code the change removes; a migration with no new schema export; a schema changed by a repo that does not own it; branch name outside the convention |
| Pull request check | CI step: Azure Pipelines or GitHub Actions | The same, against the target branch, plus a readiness summary |

Level is configurable (warn or block). They work even when someone edits code by hand.

### 5.9 Naming convention

`conventions.json` (team- or organisation-owned) maps the work item to a type, a branch and a pull request title:

| Work item | Type | Branch | Title |
| --- | --- | --- | --- |
| Story or Feature | feature | `feature/{id}-{slug}` | `feat: {id} {summary}` |
| Bug, found in production | hotfix | `hotfix/{id}-{slug}` | `hotfix: {id} {summary}` |
| Bug, found in QA or UAT | bugfix | `bugfix/{id}-{slug}` | `fix: {id} {summary}` |
| Task or Story tagged Maintenance | maint | `maint/{id}-{slug}` | `maint: {id} {summary}` |

Every pull request links its work item (`AB#id`). Promotion between sprint and release branches is exempt. The agent
asks before creating a branch and never pushes.

---

## 6. The workflows

### Setting up a product

![Setup](../4-diagrams/v2/02-setup.png)

1. Run setup (or say "set up the kit"): home repo created, repos registered, tools installed.
2. `/ctx-create` in each repo: what every chat reads.
3. Database schemas: `schemas` works out owners; you confirm; a person runs the read-only exports it prints.
4. `/ctx-deep`: the in-depth pages the first stories need.
5. `/ctx-product`: product flows and platform rules.
6. Outside context: drop files in `context/external/<name>/sources/`, then `/ctx-external create`.
7. Owners review the drafts. Ask "what's next?" at any point: `next` answers.

### A story

![Story](../4-diagrams/v2/05-story.png)

Start story → plan (OpenSpec, one change per repo) → fresh-eyes design review → **person approves** → build
(test first; hooks flag affected pages) → finish story (tests, pages, pull request text) → `/ctx-pr-review` in a
fresh chat → **person commits and raises the pull request** → checks → **person approves the merge**.
Related stories are offered, never taken on their own; each keeps its own branch and pull request.

### A bug

![Bug](../4-diagrams/v2/06-bug-fix.png)

`/ctx-bug-start <id>`: hotfix or bugfix from the convention → reproduce with a failing test → root cause →
proposal → **person approves** (a hotfix always waits) → smallest fix → full tests → a rule if knowledge was
missing → `/ctx-story-finish`.

### Work that comes up mid-story

The agent says it is different work and asks: add it to the plan, park the story and do it on its own branch, or
note it for later. One pull request, one piece of work.

## 7. A product with many repos

![Multi-repo](../4-diagrams/v2/04-multi-repo.png)

- One home repo; each repo keeps knowledge about its own code.
- **Product flows are contracts**: what passes between repos (endpoint, event, fields), under 60 lines. The detail
  lives in each repo's area pages, so a flow does not duplicate them.
- `hub.mjs impact <repo>` lists who depends on a repo, including repos not open in the window.
- Stories across repos plan producers first (database and services before the UIs that call them).

## 8. Databases and schemas

- **Agents never connect to a database.** `schemas` prints the export command; a person runs it, read-only, on dev
  or QA.
- One export per schema: in the owning repo (`docs/context/data/<schema>/schema.sql`), or in the home repo when
  several repos share it.
- `schemas` reads migrations (who changes a schema) and entities or SQL (who reads it). Layouts handled: a schema
  owned by one repo, shared by several, or with no migrations.
- Checks: a migration from a repo that does not own the schema is flagged; a migration without a new export is
  flagged; a page naming a dropped column is flagged.
- `schema-import` makes one page per table; people's notes on those pages are kept on refresh.

## 9. Context from outside our repos

- Two kinds of pack: **service** (another team's service or a vendor product we call) and **reference** (a document
  we follow: a partner's file format, a regulation, a vendor guide).
- **Just drop the file** into `context/external/` (or attach it in the chat). The next chat says a file is waiting;
  the agent confirms the name, makes the folder and keeps the file unchanged in `sources/` as the reference.
- The pack: `README.md` (what callers need, each rule citing its source), `api/` (contract), `our-usage.md` (how our
  code calls it). Text files are checked for passwords and keys; for PDFs and Word files the agent asks.
- `/ctx-external share` gives a pack we wrote to another team (without our usage page); `--sync` keeps copies current.

## 10. Guardrails and security

![Guardrails](../4-diagrams/v2/09-guardrails.png)

| Guardrail | How it is enforced |
| --- | --- |
| People commit, push, raise and approve pull requests | Every skill hands over instead; this is a rule in the skills, not a technical block, so team permissions should also not let agents push |
| No database connections | The kit has no database code; it prints commands for a person to run on dev or QA |
| Owner-verified pages | Pages start as drafts; `review --by` records who confirmed them; "Unverified" sections list what is not yet confirmed |
| Secrets kept out | Outside files are checked for passwords, keys and tokens before commit |
| Limited agent rights | The steward can edit context files only (guard hook); organisation rules change only in the organisation repo |
| Everything in git | Every page change is a reviewed pull request with history; no hidden store |
| Fresh-eyes reviews | The design reviewer and `/ctx-pr-review` run with no memory of the chat that wrote the work |

## 11. How each agent tool loads the kit

| Tool | Where it reads the kit | Notes |
| --- | --- | --- |
| GitHub Copilot (VS Code) | `.github/skills`, `.github/agents`, `.github/hooks`, `.github/instructions`, `AGENTS.md` | Reads `.github/skills`, not `.claude/skills`; prompt files are not used by the newer Copilot agent |
| Claude Code | `.claude/skills`, `.claude/agents`, `.claude/settings.json` (hooks), `.claude/rules`, `CLAUDE.md` | Start it in the home repo: `node scripts/hub.mjs claude` |
| OpenAI Codex | `AGENTS.md`, `.agents/skills` | No hooks or rule files in Codex; the checks without an agent still apply |

Setup installs for each tool the team uses (`--tool all` for all three).

## 12. What we have measured, honestly

| Result | What it means | Limits |
| --- | --- | --- |
| 6 of 6 vs 1 of 6 | Facts right about an outside identity service with its context pack, versus without | One test, sample repos, Claude Code |
| 14 runs, no difference | Line-level "anchors" in pages did not change agent results, so the kit now checks names against the code instead | Validated before keeping the feature |
| 6 of 6 mistakes found | `/ctx-pr-review` on a seeded change found all six, each tied to its rule | The same model without the skill also found the six; the skill added the source of each finding, the title check and the stale page |
| Bug run | `/ctx-bug-start` stopped before code, gave the right root cause, and said it could not reproduce when the sample did not build | One run |
| 49-line product flow | `/ctx-product` wrote a cross-repo flow as a contract in 49 lines, with no check warnings | One run |
| 207 automated tests | The tools and installer are tested on every change to the kit | Covers the tools, not agent behaviour |

Research behind the design: agents that search files directly perform well, and the model matters more than the
search method; detecting outdated references to code in documentation is a studied problem (we use a simpler,
deterministic form of it).

## 13. Where it fits in the enterprise knowledge layers

| Layer | The kit today | Coverage |
| --- | --- | --- |
| 6 Consumers | Copilot, Claude Code, Codex for developers | Full (engineering) |
| 5 Delivery | Agents search the files; `pages-for`; a local MCP server; no RAG | By design |
| 4 Intelligence | Catalogue: repos, calls, schema owners, outside services | Partial |
| 3 Processing | Agents draft pages with metadata; owners review; checks | Full |
| 2 Knowledge store | Curated pages in git, not a bulk lake | Partial |
| 1 Sources | Code, git, schema exports, outside files; Azure DevOps through a connector | Partial |

Line to use: *"It is the verified engineering source an enterprise platform can build on, not the platform itself."*

## 14. Current limits

Say these before someone else does:

- Tested mainly with Claude Code on sample repos; Copilot and Codex are installed and supported but less tested.
- The names check can raise false alarms on unusual code; how often on our real repos is what the pilot measures.
- Azure DevOps work items are read only through a connector; without one, people paste the story.
- Opening the folder that holds the repos, instead of the workspace file, loads none of the kit (setup now warns).
- Sharing packs across the organisation is a manual copy today.
- Checks catch names that no longer exist; they cannot judge whether a sentence is still true. Owners do that.

## 15. Technical details

How each part works inside, with the exact rules and numbers. All of it is in `.ai-kit/context-tools.cjs`.

### 15.1 Context readiness score

**What it is.** A score from 0 to 100 for one repo, over 12 dimensions. `node .ai-kit/context-tools.cjs readiness`
prints it; `/ctx-assess` writes the ratings a person or agent judged; the pull request check shows the total.

**Dimensions and default weights** (they add up to 100):

| Dimension | Weight | How its rating is decided |
| --- | --- | --- |
| Code understanding | 15 | From `AGENTS.md`, rule files and the code map (special rules below) |
| Architecture | 10 | Pages with `dimension: architecture` |
| Business / domain | 10 | Pages with `dimension: domain`; OpenSpec specs raise the cap to at least 3 |
| Data | 10 | Pages with `dimension: data` (table pages, schema pages) |
| API / integration | 10 | Pages with `dimension: api` |
| Dependencies | 10 | Pages with `dimension: dependencies` |
| Security | 10 | Pages with `dimension: security` |
| Testing | 5 | Pages with `dimension: testing` |
| Runtime / operations | 5 | Pages with `dimension: operations` |
| Decision history | 5 | Pages with `dimension: decisions`; archived OpenSpec designs raise the cap to at least 2 |
| Provenance | 5 | **Measured**: share of statements that name their code |
| Freshness | 5 | **Measured**: broken references, changed code, age of reviews |

**The formula.** Each dimension gets a rating from 0 to 5.
`points = rating ÷ 5 × weight` (rounded to one decimal). `total = sum of points`, rounded. Example: Data rated 3
with weight 10 gives 6 points.

**Bands:** 0–20 Context poor · 21–40 Context emerging · 41–50 Discoverable · 51–70 AI assisted · 71–85 AI ready ·
86–100 Agent ready.

**How a rating is chosen**, in this order:
1. **Measured** dimensions (provenance, freshness) are calculated, never judged.
2. **Assessed**: if `/ctx-assess` wrote a rating in `docs/context/readiness.md` (a table row `| dimension | rating |
   evidence | gaps | independent |`), the rating is that number, **but never above the cap**.
3. **Provisional**: no assessment yet, so the rating is the cap, at most 3 (shown with `*`).

**The cap per page** (the best page of a dimension sets the dimension's cap):

| Page state | Cap |
| --- | --- |
| Draft (no human review) | 2 |
| Generated from code or schema, not draft | 3 |
| Reviewed by one person, review younger than 180 days | 4 |
| Reviewed by two or more people (independent) | 5 |
| Reviewed, but the review is older than 180 days | 3 |
| Names no code in backticks and has no anchor (not traceable) | at most 3 |
| Code it describes changed since the review (stale) | at most 3 |
| Has a broken reference | at most 2 |
| No page for the dimension | 0 |

**Code understanding** has its own rules: no `AGENTS.md` = 0; `AGENTS.md` only = 2; plus rule files or a code map
= 3; `AGENTS.md` that names code, rule files, and a current code map = 4; 4 plus an independent assessment = 5.
An `AGENTS.md` over 150 lines caps it at 3.

**Provenance (measured).** Every claim line (a bullet, numbered step or table row, not under an "Unverified" heading)
counts. It is traceable if it names code in backticks, has an anchor, or sits under a `Source: [anchor: …]` line.
Share traceable: under 10% = 1, under 25% = 2, under 45% = 3, under 65% = 4, else 5 (0 if no claims).

**Freshness (measured).** No context files = 0; any broken reference = 1; no page reviewed yet = 2; code changed
since a review, or the oldest review over 180 days = 3; oldest review over 90 days = 4; else 5.

**Changing the weights.** A team or the organisation can change the weights, bands or review age in
`.ai-kit/readiness.json` (or `.github/context-readiness.json`, or `context-readiness.json`), checked in that order,
then the home repo's `.ai-kit/readiness.json`. The output says which file it used.

**Biggest gaps.** The three dimensions losing the most points, each with the action that raises it (for example:
"page is a draft: owner reviews it", "independent review by a second person, needed for 5").

**Always-on size.** The output also shows how many tokens every chat loads (`AGENTS.md` and always-applied rules),
against a budget of 2,000. A high score with a large always-on size is a warning sign.

### 15.2 Page metadata

Every in-depth page starts with front matter:

```yaml
---
type: Context Page
status: draft            # draft | stable | deprecated
dimension: data          # which readiness dimension it counts for
owner: "orders team"
verified:
  - { by: "human:Priya", at: 2026-11-20 }
generated: { by: "agent:ctx-deep", at: 2026-11-18 }
---
```

- **Reviewed** = status is not `draft` and at least one `human:` verification exists.
- **Independent** = two or more different human reviewers.
- A verification older than the page's `generated` date no longer counts (the page was regenerated after it).
- `node .ai-kit/context-tools.cjs review <page> --by <name>` sets `status: stable` and adds today's verification.

### 15.3 The names check

**What counts as a name.** Text in backticks, outside fenced code blocks and generated blocks, of one of these kinds:

| Kind | Example | Looked up as |
| --- | --- | --- |
| word | `OrderVoided`, `cancelledAt`, `deleted_at` | the whole word in the code |
| member | `OrderService.cancel` | both parts in the same file |
| dotted | `orders.status`, `billing.invoices.order_id` | a table and column in the schema exports first; else the text in the code |
| endpoint | `POST /api/v1/orders/{id}/cancel` | OpenAPI path keys, and Spring `@RequestMapping` class prefix + `@GetMapping`/`@PostMapping`/… |
| path | `src/main/java/…/Order.java` | the file exists |
| file | `application.yml` | a file of that name exists |

Names shorter than 4 or longer than 160 characters, with spaces or symbols, or URLs, are ignored.

**Exceptions a page can declare.**
- `<!-- names: ignore OrderVoided, LegacyOrder -->` for names deliberately not in this code (another team's event,
  a planned class).
- A name written as "not `X`", "instead of `X`" or "rather than `X`" is skipped: it says what *not* to use.
- Pages inside outside-context packs are skipped (their names live in another team's code).

**How it is fast.** All words are looked up in one `git grep` (fixed strings, whole words) and mapped to the files
they occur in; members check that both parts share a file. A full check takes well under a second on a sample
workspace (it took 11.7 s before this was optimised, 0.6 s after).

**Three modes.**
- **Plain** (`check`): every name the code does not have, in this repo and, in a workspace, the other repos.
- **Commit** (`check --staged`, the git hook): only names this commit *removes* (present in `HEAD`, gone from the
  staged files), plus names in pages the commit edits.
- **Pull request** (`check --base origin/develop`): only names removed between the merge base and now, plus names in
  pages the pull request edits.

So a change is only blamed for what it broke. Output shows up to 12 findings (30 for commit and pull request) and
how to list the rest. `--no-names` skips the check.

### 15.4 The check: everything it reports

| Finding | Level |
| --- | --- |
| An anchor points at a file that does not exist | Error |
| Anchored code changed but the page did not | Warning |
| A product page anchors a file this repo no longer has | Warning |
| A page names code the code no longer has (names check) | Warning |
| A migration changes a schema another repo owns, or a shared schema | Warning |
| A migration without a new schema export | Warning |
| A product flow longer than 60 lines | Warning |
| No `AGENTS.md`, or `AGENTS.md` over 150 lines | Warning |
| Always-on context over 2,000 tokens | Warning |
| Organisation rules older than the organisation repo, or edited locally | Warning |
| Pages in the old 1.x format | Warning |
| Branch name outside the convention (on commit) | Warning, or error if `check: block` |

Exit codes: **0** clean, **1** errors (or warnings with `--strict`), **2** bad input (for example an unknown `--base`).
Anchors are optional; the names check works without them.

### 15.5 pages-for

`pages-for <file>…` returns, for each file:
1. lines anchored to it (`[anchor: path]`), in this repo;
2. lines in the home repo anchored to it as `<repo>:<path>` (product flows, platform rules);
3. pages that name it: its class name (`OrderService.java` → `OrderService`; `order-details.component.ts` →
   `OrderDetailsComponent`) or its path, in backticks.

The story and bug skills call it with the files they found, so agents read only those pages, never whole folders.

### 15.6 Hooks, inside

- **Chat start**: counts context files and anchors, estimates the always-on size, names the next setup step from
  `next`, and lists outside-context files waiting to become a pack.
- **After each edit**: records the edited file and adds a note (at most 5 lines) naming the pages and lines that
  describe it.
- **Before finishing**: if files the agent edited in this chat broke a reference or touched described code it did
  not revisit, it blocks the finish **once** with the list (up to 10). It never blocks twice in a row, and never if
  the agent edited nothing.
- **Guard**: for the steward agent only; refuses edits outside context files and any edit to organisation rules.
- Every run is logged in the repo's git folder (`ai-kit/hook-log.jsonl`, never committed); `doctor` reads it.
- The same script answers in Copilot's and Claude Code's formats (detected, or `--format`).

### 15.7 Schema ownership

`schemas` reads every repo of the product:
- **Changes a schema**: its migrations create, alter or fill tables in it.
- **Reads a schema**: its entities (`@Table`, `@Entity`) or SQL mention its tables.
- **Default schema**: from `application*.yml` / `.properties` (`default-schema`, `flyway.schemas`, `currentSchema`);
  otherwise `public`.
- **Database**: from the JDBC URL (PostgreSQL, MySQL, MariaDB, Oracle, SQL Server).

Layouts: **owned** (one repo changes it: export and table pages in that repo), **shared** (several change it:
export in the home repo), **no migrations** (nobody changes it in code: export where the team decides).
`--write` records the result in `catalog.json` under `"schemas"`; a person confirms (`"confirmed": true`).

The export command it prints, for PostgreSQL:
`pg_dump --schema-only --no-owner --no-privileges -n <schema> -h <dev-or-qa-host> -U <read-only-user> <db> > <path>`
(structure only, no data). MySQL and MariaDB get the `mysqldump --no-data` equivalent.

### 15.8 Naming convention, resolution

From `.ai-kit/conventions.json` (in the repo, the home repo, or copied from the organisation repo):
1. A **tag** match wins (for example `Maintenance` → `maint`).
2. Otherwise the **work item type** (`User Story`, `Feature` → `feature`).
3. If several types share the work item type (a `Bug`), **Found In** decides (`Production` → `hotfix`; `QA`, `UAT` →
   `bugfix`).
4. Unknown: the agent asks once.

Settings: `check` = `off` | `warn` | `block`; `createBranch` = `ask` | `never`; `exempt` branches (`main`, `develop`,
`release_*`, `feature_*`) and titles (`promote: *`). The link format is `AB#{id}`.

### 15.9 Outside context packs, inside

- `pack.json`: `name`, `kind` (`service` or `reference`), `version`, `owner`, `source` (`hand-written` or the path of a
  published pack), `sources` (the given files), `reviewedBy`, `reviewedAt`.
- `--sync` copies the published pack over ours, except `our-usage.md` and `sources/`, which are never synced or removed.
- Secrets check, on text files only (`.md`, `.txt`, `.yaml`, `.json`, `.xml`, `.csv`, `.sql`, `.properties`, …):
  private key blocks, and `password`, `passwd`, `secret`, `api_key`, `client_secret` followed by `:` or `=` and a value of
  6 or more characters.
- Files dropped straight into `context/external/` are detected at chat start and by `next`.

### 15.10 "What's next?" (`next`), in order

1. Kit not installed → set up. 2. Repos open but not registered → add them. 3. Thin catalogue entries → fill from
the code. 4. A repo without `AGENTS.md` → `/ctx-create` there (services first). 5. Schemas: owners not worked out →
`schemas`; not confirmed → confirm; no export → `/ctx-deep data`. 6. No product flows → `/ctx-product`. 7. Outside
services without a pack, or files waiting → `/ctx-external create`. 8. Called services without an API page →
`/ctx-deep api`. 9. Flows linking to a missing area page → `/ctx-deep area <name>`. 10. Draft pages → owners review.
11. Nothing left → `/ctx-story-start`. Each step says whether you say it to the agent or do it yourself.

### 15.11 Settings and environment variables

| Setting | Default | Effect |
| --- | --- | --- |
| `CONTEXT_MAX_AGENTS_LINES` | 150 | `AGENTS.md` line budget |
| `CONTEXT_ALWAYS_ON_TOKENS` | 2000 | Always-on token budget |
| `CONTEXT_FLOW_MAX_LINES` | 60 | Product flow length before a warning |
| `AI_KIT_PR_TITLE` | – | Pull request title for the CI naming check |
| `CONTEXT_TOOLS_DEBUG` | – | Print stack traces |
| `--repo <dir>` | git root | Which repo to work on |
| `--format copilot\|claude` | auto | Hook output format |
| `.ai-kit/kit.json` | – | Kit version, tools, the home repo, organisation repo |

### 15.12 MCP server

`context-tools mcp` serves four tools to any MCP-capable agent: `context_for_files` (= `pages-for`), `context_check`
(with an optional base), `context_readiness`, `context_status`. Installed with `install.mjs --mcp`.

### 15.13 Installer rules

- It only **adds** files; anything that exists is left alone and reported.
- **Kit-owned** files are the `ctx-*` skills and agents, and `.ai-kit/` tool files. `--upgrade` replaces only those; it
  never touches `AGENTS.md`, rule files, `docs/context/` or a pull request template. Team skills must not start with
  `ctx-`.
- Git hooks: `core.hooksPath` points at the shared `.githooks/` (in a workspace, the home repo's).
- In a workspace, each repo gets `.ai-kit/kit.json` pointing at the home repo, and a `CLAUDE.md` saying where the
  commands are. The folder above the repos gets `<home>.code-workspace` and, if it holds only this product's repos, a
  short `AGENTS.md`.

### 15.14 The pull request check (CI)

`context-tools ci --base <target>` runs the check against the merge base, then:
- a **story note** if code changed but no `openspec/changes/` folder is in the pull request (only in repos using OpenSpec);
- the **naming check** on the source branch and title, read from the pipeline (`SYSTEM_PULLREQUEST_SOURCEBRANCH` on
  Azure, `GITHUB_HEAD_REF` and the event file on GitHub);
- the **readiness total** and the biggest gap.

On GitHub it also writes a step summary. Exit codes as for `check`.

## 16. Questions you will be asked

**Why not RAG or a vector database?**
For code work, agents that search files directly do well, and the files stay readable, reviewable and versioned. A
vector store is another system to run and keep in sync. `pages-for` gives the precise pages for a change.

**What stops the pages going stale?**
The commit and pull request checks look up every name a page mentions in the code. A change that removes one fails the
check until the page is fixed in the same change. Hooks also flag affected pages while the agent works.

**Does it work without an agent?**
The checks do: they run in git and CI. The pages are plain Markdown anyone can read.

**Can an agent push code or change production?**
No. The skills hand over to a person for commits, pushes and pull requests, and the kit has no database access. Team
permissions should also not let agents push.

**Who writes the pages?**
Agents draft them from the code; the engineer who owns the area reviews and confirms them.

**How much effort per repo?**
Setup and `/ctx-create` run in one session per repo. In-depth pages are built as stories need them. Owners review drafts.

**Which tools does it support?**
GitHub Copilot in VS Code, Claude Code and OpenAI Codex; the same skills for each.

**What about several repos?**
One home repo per product holds the catalogue, the contracts between repos and shared schemas. Each repo keeps its own.

**What about another team's service we call?**
A context pack: their files kept as given, a short summary of the rules for callers, and our own usage page.

**Is anything sent outside?**
The kit itself sends nothing; it is local files and a local script. The agent tool's own data handling applies.

**What does it cost to run?**
No servers or licences of its own. It runs inside the agent tools the team already uses.

**How do we know it helps?**
The measured results in section 12, and the pilot on our repos. We validate before keeping a feature: the anchors
were removed because they did not help.

**What if the team stops using it?**
The pages are still useful Markdown in each repo; nothing depends on a service.

**How is the readiness score calculated?**
12 dimensions with weights adding to 100; each rated 0 to 5, capped by the state of its pages (draft 2, reviewed 4, two
reviewers 5); provenance and freshness are measured, not judged. Points = rating ÷ 5 × weight. Section 15.1 has every rule.

**Can the score be gamed?**
Not easily: a draft page caps at 2, reviews expire after 180 days, stale or untraceable pages cap at 3, and two of the
dimensions are measured from the files, not judged.

**How is it updated?**
`install.mjs --upgrade` replaces only the kit's own files; it never touches our pages, `AGENTS.md` or rule files.

**What happens with a production bug?**
`/ctx-bug-start`: hotfix branch from the convention, a failing test that reproduces it, root cause, the smallest fix
after approval.

**How are pull requests reviewed?**
`/ctx-pr-review` in a fresh chat lists findings with their source; the pull request check runs in CI; a person approves.

## 17. Glossary

| Term | Meaning |
| --- | --- |
| Skill | A folder of instructions the agent follows for one job; run as `/ctx-…` |
| Agent | A configured assistant with its own instructions and limits (`ctx-design-reviewer`, `ctx-steward`) |
| Hook | A command that runs on its own at a fixed moment in the chat |
| context-tools | The kit's one Node script; the engine behind skills, hooks and checks |
| Page | A short Markdown file describing part of the system, with an owner and a status |
| Home repo | The product's repo for shared knowledge and the kit itself |
| Catalogue | `catalog.json`: repos, calls, schema owners, outside services |
| Product flow | The contract between repos for one feature |
| Context pack | What we know about a service or document from outside our repos |
| Story pack | What one story needed, shown in the chat and saved with the plan |
| `pages-for` | The command that returns the pages for given files |
| Names check | Looking up every backticked name in a page against the code and schema exports |
| OpenSpec | The spec-driven planning tool the story skills use for change plans |
| MCP | Model Context Protocol: how agents call tools such as `context-tools mcp` |
