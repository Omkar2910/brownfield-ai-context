# ctx kit (the AI context kit)

How the kit works: **[../docs/HOW-IT-WORKS.md](../docs/HOW-IT-WORKS.md)** (stories, agents, settings) and
**[../docs/CONTEXT-CREATION.md](../docs/CONTEXT-CREATION.md)** (context). This page is the reference for the
installer and the files it adds.

**Kit 4.0.** A default install adds 6 skills (`ctx-create`, `ctx-deep`, `ctx-story`, `ctx-learn`, `ctx-health`, `ctx-setup`), 6 agents
(`ctx-dev`, `ctx-context`, `ctx-researcher`, `ctx-ui-mapper`, `ctx-reviewer`, `ctx-security`), one post-edit
hook, the context tool and the git hook. A story runs in one chat with the `ctx-dev` agent ("start story <id>")
or `/ctx-story <id>`: read, list the unknowns, ask what changes the plan (no cap), a short plan, build tests
first, one fresh review only for a sensitive change, the pull request text. Helper agents run only when a story
needs them. Everything else from 3.x (story packs, plan review, in-depth pages, the 3.x story skills) is in
`optional/` and is added with `--with <names>` or `--with all`. How it works, with diagrams:
[`../docs/HOW-IT-WORKS.md`](../docs/HOW-IT-WORKS.md).

**Two setups.** A **product workspace** (one home repo holds every tool and the product context; each repo
holds only its own knowledge), or **one repo** with its own copy of everything.

**Easiest: the setup planner.** It works out these commands from what is in the folder, so you rarely type them.

```bash
node kit/setup.mjs                    # in a terminal: asks, shows the plan, runs it after your yes
node kit/setup.mjs scan               # what it found: each repo, its kit version, its context
node kit/setup.mjs plan  [choices]    # the steps it would run (--json for agents)
node kit/setup.mjs apply [choices] --yes
```

Choices: `--setup workspace|repo --repos a,b --home <name> --tools copilot,claude,codex --product-context yes|no
--ci none|existing|azure|github --openspec init|skip --graphify yes|no --upgrade yes|no --org <path> --source <url>
--context a,b --with a,b|all --allow-dirty --root <folder>`. An agent follows `SETUP-AGENT.md` to ask you and run it: put this folder next to your repos (on its own is
enough), open it in the agent and say "set up the kit". Its own `AGENTS.md` and `ctx-setup` agent or skill point
there. The planner looks for repos in the folder that holds this one (or, in a whole copy of the kit repository,
the folder that holds the repository).
`--ci existing` installs nothing: it points you to `snippets/ci-step-*.yml` to add to the pipeline you already have.

By hand:

```bash
# Product workspace
node kit/install.mjs --create-workspace ../product-context --tool copilot,claude   # the home repo
node kit/install.mjs <repo> --workspace ../product-context [--graphify] [--ci azure|github]   # each repo
node kit/install.mjs <repo> --workspace ../product-context --upgrade   # move a one-repo install in

# One repo
node kit/install.mjs <repo>                          # GitHub Copilot (default)
node kit/install.mjs <repo> --tool claude            # Claude Code
node kit/install.mjs <repo> --tool codex             # OpenAI Codex
node kit/install.mjs <repo> --tool copilot,claude    # several tools; --tool all = copilot, claude, codex
node kit/install.mjs <repo> --graphify               # also connect the Graphify code map (recommended)
node kit/install.mjs <repo> --ci azure               # optional: a separate pull request pipeline file (--ci github for Actions)
node kit/install.mjs <repo> --mcp                    # register the kit's MCP server (preview)
node kit/install.mjs <repo> --org ../org-context     # copy the org's rules and readiness weights in, stamped
node kit/install.mjs <repo> --with ctx-plan-reviewer,ctx-external  # add optional parts (kit/optional/); --with all adds every one
node kit/install.mjs <repo> --upgrade                # replace the kit's own files; moves a 1.x repo to 2.x
node kit/install.mjs <repo> --dry-run                # show what it would do, change nothing
node kit/install.mjs <repo> --no-git-hook            # skip the git hooks
node kit/install.mjs --create-hub ../product-context # new product context hub (older multi-repo setup; prefer --create-workspace)
node kit/install.mjs --create-org ../org-context     # new organisation context repo (see org-template/README.md)
```

The installer only adds files. Existing files are never overwritten (JSON settings are merged); it lists
them and tells you what to merge by hand. `--upgrade` also replaces the files the kit owns. OpenSpec is
optional: run `openspec init` first so the installer can add the story workflow.

## Naming: the `ctx-` prefix
Every skill and agent the kit installs is named `ctx-…` (`/ctx-story`, `/ctx-create`, `ctx-reviewer`). Type
`/ctx` in the chat to see them all. The prefix keeps them apart from the agents' own built-in commands (Claude
Code, for example, has its own `code-review`) and from your team's skills.

**The installer treats anything named `ctx-…` as the kit's** and replaces it on `--upgrade`. Do not start your
team's own skill or agent names with `ctx-`; anything else is left alone.

## What goes where

| Kit file | Installed to | Purpose |
| --- | --- | --- |
| `files/.ai-kit/context-tools.cjs` | `.ai-kit/` (every tool) | The context tool: check, status, doctor, readiness, routes, find, pages-for, usage, migrate, schema-import, review, ci, mcp, and the agent hooks. Node 18+, no dependencies |
| `files/.ai-kit/ci/` | `.ai-kit/ci/` | Pull request check templates (Azure Pipelines, GitHub Actions) |
| (generated) | `.ai-kit/kit.json` | Kit version, tools, org rules carried (with their fingerprints). No address unless you pass `--source <url>` (for example your internal copy of the kit) |
| `files/.github/skills/*` | Copilot `.github/skills/`, Claude Code `.claude/skills/`, Codex `.agents/skills/` | `ctx-create`, `ctx-deep`, `ctx-story`, `ctx-learn`, `ctx-health`, `ctx-setup`; in the home repo also `ctx-product`, `ctx-cross-repo-story` |
| `files/.github/agents/ctx-reviewer.agent.md`, `ctx-security.agent.md` | `.github/agents/`, `.claude/agents/<name>.md`, Codex: `.agents/skills/<name>/` | Fresh-eyes review of a finished branch; security review for sensitive changes. Read-only |
| `optional/skills/*`, `optional/agents/*` (with `--with`) | the same places as the default skills and agents | `ctx-dev`, `ctx-context`, `ctx-plan-reviewer`, `ctx-researcher`, `ctx-ui-mapper`; `ctx-story-start`, `ctx-grill`, `ctx-story-finish`, `ctx-bug-start`, `ctx-pr-review`, `ctx-update`, `ctx-assess`, `ctx-external`, `ctx-onboard` |
| `files/.github/hooks/ai-context.json` | `.github/hooks/` (Copilot) | Copilot hook: after edit |
| `optional/claude-code-settings.json` | merged into `.claude/settings.json` (Claude Code) | The same hook in Claude Code's format |
| `files/.githooks/pre-commit` | `.githooks/` + `git config core.hooksPath .githooks` | Refuses commits with broken anchors (every tool) |
| `files/.githooks/post-commit`, `post-merge`, `post-checkout`, `graph-refresh` | `.githooks/` | Refresh the Graphify code map in the background; no-op without Graphify |
| `files-graphify/` | `.vscode/mcp.json` / `.mcp.json`, `.graphifyignore` (with `--graphify`) | Graphify MCP server and ignore file; adds `graphify-out/` to `.gitignore` |
| `files/.azuredevops/pull_request_template.md` | `.azuredevops/` | PR template with the context checklist |
| `snippets/openspec-config.yaml` | appended to `openspec/config.yaml` | Points OpenSpec at your context, adds rules |
| `<org-context>/rules/*.md` | `.github/instructions/org/` and/or `.claude/rules/org/` (with `--org`) | Organisation rules, stamped with the org repo's commit; org-owned, replaced on every sync |
| `<org-context>/context-readiness.json` | `.ai-kit/readiness.json` | The organisation's readiness weights, unless the repo keeps its own |
| `hub-template/`, `org-template/` | new folders, with `--create-workspace` / `--create-hub` / `--create-org` | Home repo's product context; product context hub; organisation context repo |
| `files-member/` | a repo joining a workspace, with `--ci` | Pull request check that checks out the home repo and runs its tool |

**What each tool reads.** Copilot: `AGENTS.md`, `.github/instructions/`, `.github/skills/`,
`.github/agents/`, `.github/hooks/`. Claude Code: `CLAUDE.md` (which imports `AGENTS.md`), `.claude/rules/`,
`.claude/skills/`, `.claude/agents/`, `.claude/settings.json`. Codex: `AGENTS.md` files (root and nested)
and `.agents/skills/`; no rule files and no hooks, so the git hook and the pull request check carry the
checks there. With Copilot and Claude Code in one repo, VS Code's Copilot harness reads both hook files;
the context tool ignores the duplicate call.

`git config core.hooksPath` is stored per clone, so each teammate runs `git config core.hooksPath .githooks`
once (or add it to your project's setup script).

## Upgrading

```bash
node kit/install.mjs <repo> --upgrade --dry-run   # see what changes
node kit/install.mjs <repo> --upgrade
node .ai-kit/context-tools.cjs migrate            # convert context pages to the current page format (no AI)
node .ai-kit/context-tools.cjs doctor
```

From 3.x to 4.0, `--upgrade` removes the kit skills and agents that are no longer in the default (it lists them)
and the session-start and stop hooks; your own hooks stay. To keep any of them, run the upgrade with
`--with <names>` (or `--with all`): the choice is recorded in `.ai-kit/kit.json` `extras` and kept on later
upgrades. `workflow.json` is yours and is not changed: add `planStop`, `review` and `sensitivePaths` from
`files/.ai-kit/workflow.json` if you want other than the defaults.

From 2.0, `--upgrade` switches OpenSpec back to its default documents (see below). From 1.x, `--upgrade` moves the context tool to `.ai-kit/`, the version stamp to `.ai-kit/kit.json` and the
readiness weights to `.ai-kit/readiness.json`; renames the skills (`context-bootstrap` and
`context-baseline` → `ctx-create`, `context-refresh` → `ctx-update`, `story-to-change` →
`ctx-story-start`); points the Claude Code hooks at the new path; and lists files your team wrote that still
name the old paths. It never edits `AGENTS.md`, rule files or `docs/context/`. `migrate` then converts the
1.x status line (`> Dimension: … · Status: …`) into frontmatter. Upgrades cost no tokens: nothing in them
needs an agent. See [`CHANGELOG.md`](CHANGELOG.md).

## Product workspace: what goes where

| Home repo (`--create-workspace`) | Each repo (`--workspace <home>`) |
| --- | --- |
| Every skill and agent, per tool; the product skills `ctx-product` and `ctx-cross-repo-story` | Nothing from the kit's tools |
| Hooks, `.ai-kit/context-tools.cjs`, `.githooks/` | `core.hooksPath` pointing at the home repo's `.githooks/` (per clone) |
| `catalog.json`, `product.code-workspace`, product context pages, `scripts/hub.mjs` | `.ai-kit/kit.json`: a stamp naming the home repo |
| OpenSpec's commands (`openspec init --tools <tool>` once) | `openspec/` only (`openspec init --tools none`) |
| Readiness weights, org rules | Org rules (copied: cloud agents and CI need them in the repo) |
| | `azure-pipelines.ai-context.yml` or `.github/workflows/ai-context.yml` (with `--ci`): checks out the home repo and runs its check |

The home repo's session note lists every repo, the ones without context yet, and repos open in the
workspace but not registered. `node scripts/hub.mjs claude` starts Claude Code in the home repo with every
cloned repo added (`--add-dir`, with their `CLAUDE.md` and rules loaded).

## OpenSpec

The kit uses OpenSpec's **default** documents (proposal, specs, a design when needed, tasks). It appends
a short block to `openspec/config.yaml`: read `AGENTS.md` first, write each test before its code, update
context lines before archiving. Kit 2.0 used a custom "story-tdd" schema; `--upgrade` switches a repo back
to `schema: spec-driven` and leaves `openspec/schemas/story-tdd/` for changes already started with it.
OpenSpec is off by default in 4.0: `/ctx-story` writes an OpenSpec change only when `workflow.json` has
`"openspec": "on"` and the repo has `openspec/`.

## The context tool

```bash
node .ai-kit/context-tools.cjs status                     # summary, always-on size, last hook runs
node .ai-kit/context-tools.cjs doctor                     # is everything wired up? hooks, git hook, skills, CI
node .ai-kit/context-tools.cjs check [--base origin/main] [--staged] [--strict]
node .ai-kit/context-tools.cjs readiness [--json]         # readiness score 0-100 over 12 dimensions
node .ai-kit/context-tools.cjs pages-for <file> ...       # which context lines describe these files
node .ai-kit/context-tools.cjs routes                     # what sends the agent to each context file; pages nothing points to
node .ai-kit/context-tools.cjs migrate [--dry-run]        # upgrade page format after a kit upgrade
node .ai-kit/context-tools.cjs schema-import <schema.sql|schema.json> [--out docs/context/data] [--no-code]   # table pages from a DDL dump or tbls, linked to the code
node .ai-kit/context-tools.cjs review <page|folder> --by <name>   # a person marks pages reviewed (own terminal only)
node .ai-kit/context-tools.cjs usage [--days 90]                   # which context pages agents opened, and which nobody did
node .ai-kit/context-tools.cjs next                                # where the setup stands, and the next step (what to say to the agent)
node .ai-kit/context-tools.cjs names [--all]                       # code names the pages mention, and the ones the code does not have
node .ai-kit/context-tools.cjs schemas [--write]                   # which repo changes and which reads each database schema
node .ai-kit/context-tools.cjs external [<name>] [--sync]          # context packs of services we call but do not own; update them
node .ai-kit/context-tools.cjs pack [--version <v>] [--out <dir>]  # provider: build this service's context pack for its callers
node .ai-kit/context-tools.cjs conventions [name|type|check-branch|check-title]   # branch and pull request naming
node .ai-kit/context-tools.cjs ci --base origin/main      # the pull request check
node .ai-kit/context-tools.cjs mcp                        # MCP server on stdio (preview)
```

**Names.** A context line that depends on code names it in backticks: `OrderService.remove` (class and
member), `OrderVoided` (a class, event or field), `deleted_at`, `orders.status` or `billing.invoices.order_id`
(table and column, looked up in the imported schema exports first), `POST /api/orders/{id}/cancel` (an
endpoint: looked up in OpenAPI files and controller mappings), `src/main/.../Order.java` or
`Order.java` (a file). Commands, text with spaces and ALL-CAPS values are not names. `names` lists those the
code does not have (in a workspace: in any cloned repo); at commit (`--staged`) and with `--base`, the check
warns about names the change removes, on this repo's pages and the home repo's. Mark a name that lives
elsewhere on purpose with `<!-- names: ignore OrderVoided -->`; `--no-names` skips the check.

**Anchors (optional).** End a context line with `[anchor: <path>]` when it has no name to point at. `<path>` can be a file, a
folder (`src/main/resources/db/migration/`), a glob (`src/**/security/*.java`) or several of these separated
by commas. Backticks, `#L12` or `:12` suffixes and Windows backslashes are accepted. Paths outside the repo
(`../product-context/…`) are allowed but not checked; `repo-name:path` anchors are checked by the hub.

- **ERROR**: a `[anchor: …]` points at a file that no longer exists. A `--base` that does not exist is
  exit 2, not a silent pass.
- **WARN**: a page names code the change removes (or, in a plain `check`, code that does not exist); a
  product page anchors a file this repo no longer has; a migration changes a schema `catalog.json` gives to
  another repo, or one several repos share; anchored code changed but the context file did not; pages still in the 1.x format; `AGENTS.md`
  over 150 lines; always-on context over ~2,000 tokens (`CONTEXT_MAX_AGENTS_LINES`,
  `CONTEXT_ALWAYS_ON_TOKENS` change the limits).

**Page metadata.** Every deep page starts with frontmatter the tool reads:

```yaml
---
type: Context Page        # or Database Table, Decision, Area Guide
status: stable            # draft | stable | deprecated
dimension: data           # kit extension: which readiness dimension
owner: "reports-team"     # kit extension
verified:                 # review events; human: actors count as reviews
  - { by: "human:asha", at: "2026-11-20" }
  - { by: "human:ravi", at: "2026-11-24" }     # a second person: independent review
generated: { by: "context-tools/schema-import", at: "2026-11-18" }   # only on machine-written pages
---
```

These fields follow the Open Knowledge Format (OKF v0.3: `type` required, `status`, `verified` events,
`generated`; reviews dated before `generated.at` stop counting), with `dimension` and `owner` as the kit's
extension keys, so tools that read OKF can read the pages. A page counts as reviewed when its status is not
`draft` and it has a current `human:` verification; two different reviewers make an independent review.
If OKF later defines a field differently, `migrate` will convert the pages.

**Readiness.** Reads each page's metadata, its anchors and whether its anchored code changed since review,
plus ratings from `/ctx-assess` in `docs/context/readiness.md`. Each rating is capped by the evidence
(draft ≤ 2; generated, naming no code and unanchored, stale or old review ≤ 3; reviewed ≤ 4; independently reviewed = 5);
provenance and freshness are measured. Weights and bands: `.ai-kit/readiness.json`
(`{"dimensions":[{"id","label","weight"}…],"bands":[{"min","name"}…],"reviewMaxAgeDays":180}`).

**Table pages.** `schema-import` reads a DDL dump (`.sql`: PostgreSQL `pg_dump --schema-only` or a DB
viewer's DDL export; simple MySQL and SQL Server tables mostly work) or a tbls `schema.json`, and writes one page per table in
`docs/context/data/tables/` plus `docs/context/data/index.md`. Only the part between the `generated`
markers is replaced on a later import; what people wrote is kept. Tables that disappeared are reported,
never deleted. An existing page without markers keeps every word and gets a generated section added.
It also reads the code without running it (JPA entities in Java and Kotlin, Spring Data repositories,
SQL strings, MyBatis mappers, migrations; not test code): each page lists its entity, repository, SQL
and migrations with anchors, references and allowed values known only from code, enums stored as
numbers, and where the code and the schema disagree. `check`, `ci`, the hooks and `doctor` re-plan the
import without writing, so they say when pages are out of date with the schema file or the code, and
when a migration changed without a new export. A change to the code lines alone keeps the owner's
review; a change to the table's structure does not. See the `ctx-create` skill's
`references/data-sources.md`.

**review.** Sets `status: stable` and adds the OKF review event (`human:<name>`, today), removes unused
template lines, and refuses pages with broken anchors or an unwritten "Meaning". It runs only in a
terminal a person types in, so an agent cannot sign off pages.

**ci.** Runs `check --base`, notes code changes that arrive without an OpenSpec change folder (in repos that
use OpenSpec), and prints the readiness score. On GitHub Actions it also writes the job summary.

**mcp (preview).** A small MCP server on stdio with four tools: `context_for_files`, `context_check`,
`context_readiness`, `context_status`. It lets agents that work without the editor (cloud agents,
orchestrators) ask the same questions the hooks answer in the editor. Register it with `--mcp`; for cloud
agents, add the same command in the hosting service's MCP settings.

## Hooks

Kit 4.0 installs only `post-edit`. The other hooks stay in the context tool for teams that wire them up by hand.

| Hook | Copilot event | Claude Code event | What happens |
| --- | --- | --- | --- |
| `session-start` | `sessionStart` | `SessionStart` | A 2–4 line context health note for the agent; in Claude Code also a one-line message you see |
| `post-edit` | `postToolUse` | `PostToolUse` | "This file is referenced by docs/context/data.md:12 (…)" when the agent edits anchored code |
| `stop` | `agentStop` | `Stop` | Only about files **the agent edited in this session**: blocks once with broken anchors and context lines anchored to those files it did not revisit |
| `guard` | `PreToolUse` in the steward's frontmatter | same | Refuses edits outside context files while the context steward runs |

**Can I see that they run?** Hook notes go to the agent, not to you (Claude Code also shows the session-start
line). Every run is written to `.git/ai-kit/hook-log.jsonl` in your clone (never committed), and
`context-tools.cjs status` and `doctor` show the last run of each hook. If `doctor` says no hook has run
after you have used agent chat, hooks are off: see the troubleshooting section in the guide. The skills do
not depend on hooks: each ends with a **What changed · Checks · Next** block.

The script reads no network, writes nothing in your working tree (session state goes to the system temp
folder, the log into `.git/`), and exits quietly on any internal error so it cannot break an agent session.

## Area pages

`ctx-story-finish/references/area-page.template.md` is the format for `docs/context/areas/<area>.md`: a deep
page for one complex area. `/ctx-story-finish` offers to write one when a story needed a lot of tracing to
understand an area that has no page yet.

## Security

Hook scripts and git hooks run on developers' machines, and MCP configs start programs. Have a named
reviewer for `.ai-kit/`, `.github/hooks/`, `.githooks/`, `.claude/settings.json`, `.vscode/mcp.json` and
`.mcp.json` (CODEOWNERS or a branch policy), and pin the OpenSpec, Graphify and MCP server versions you
tested.

## Removing it

Everything is plain files. Delete the added folders, remove the kit's entries from `.claude/settings.json`
and the MCP files, run `git config --unset core.hooksPath`, and remove the appended block from
`openspec/config.yaml`.
