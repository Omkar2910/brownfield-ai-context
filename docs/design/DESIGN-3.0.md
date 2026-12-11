# ctx kit 3.0 technical design

8 December 2026 · kit 3.0.0-alpha.4 · the drawn versions of the two diagrams are in the shared design doc; the ones below are the same content for GitHub.

## Summary

ctx kit 3.0 turns the kit's story skills into one agent, `ctx-dev`. It takes a story from an Azure DevOps work item to a pull request that is ready to raise. The person answers questions and approves the plan, and never has to remember which skill comes next. This document describes kit 3.0.0-alpha.4 as it is on branch `ctx/3.0-story-agents` of `Omkar2910/brownfield-ai-context`. Every agent, skill and command named here exists in that branch.

The kit has three parts that share one store of knowledge:

1. **Context creation** writes what an agent cannot work out from the code in a minute: rules, traps, why odd code is deliberate, data, APIs, screens and the words people use for them. It is driven by `ctx-context` and the `ctx-create`, `ctx-deep`, `ctx-product` and `ctx-external` skills. A person reviews every page.
2. **The knowledge store** is Markdown and JSON in git: each repo's `AGENTS.md`, rule files and `docs/context/` pages, plus the home repo's catalogue, flows and term map. A Node script, `context-tools.cjs`, looks things up and checks them without AI, so a lookup costs no model tokens.
3. **Story implementation** is `ctx-dev`. It runs these steps: pull, choose, size, grill, research in parallel, plan, plan review, build tests first, parallel review and security, then finish. Keeping it true is a loop: commit and PR checks flag stale lines, and approved lessons flow back into part 2.

**Decided:** the agent names (8 Dec 2026). Agents are nouns and skills are verbs, all with the `ctx-` prefix. The rule for when a skill becomes an agent is: it needs fresh context, runs in parallel, needs different permissions, or suits another model.

**Open, with defaults set:**

- **Run to the end after plan approval**: off by default, opt-in. With it on, `ctx-dev` would build, review and make a local commit without stopping. It would still never push. This is not built yet.
- **OpenSpec driven by the agent**: built in alpha.3. `ctx-dev` runs OpenSpec itself, so the person types no OpenSpec command.
- **A builder helper per task**: proposed, to keep a long story's chat small.
- **One pull request for both branches** (`ctx/pilot-feedback` and `ctx/3.0-story-agents`): waiting on your go-ahead.

## Architecture

```mermaid
flowchart TB
  subgraph Entry["Entry: the person and the tool they already use"]
    Dev[Developer: answers and approves]
    Cop[Copilot in VS Code: .github/]
    Cla[Claude Code: .claude/]
    Cod[Codex: .agents/skills]
  end
  subgraph P1["① Create the knowledge"]
    CC[ctx-context agent: edits context files only; guard hook refuses code edits]
    CS[ctx-setup → ctx-create → ctx-grill → ctx-deep → ctx-product → ctx-external<br>one read-only subagent per repo]
  end
  subgraph P3["③ Use it on a story"]
    CD[ctx-dev agent: ADO pull, choose, size, grill, plan, build tests first, finish; never pushes]
    SA[Subagents, own context, cannot ask: ctx-researcher ×N · ctx-plan-reviewer · ctx-ui-mapper per screen · ctx-reviewer ∥ ctx-security]
    SS[Skills loaded per step: ctx-story-start · ctx-grill · ctx-bug-start · ctx-story-finish · ctx-learn]
  end
  subgraph P2["② The knowledge, in git"]
    R[Each repo: AGENTS.md ≤150 lines, rule files, docs/context/ pages]
    H[Home repo: catalog.json, flows, glossary and term map, external packs, platform rules]
    T[Team settings: workflow.json, conventions.json, readiness.json, graphify-out/]
  end
  S[context-tools.cjs, Node, no AI: find · pages-for · names · schemas · check · ci · readiness · doctor · hooks]
  K[④ Keep it true: commit check, PR check, ctx-update, ctx-learn with a yes per lesson]
  Entry --> P1
  Entry --> P3
  P1 -- drafts, kept after review --> P2
  P3 -- approved lessons, terms --> P2
  P2 -- lookups --> P3
  S -- reads and checks --> P2
  K -- flags stale lines --> P2
```

Read it top down. The person uses the tool they already have, and each tool reads the kit from its own folder. ① writes the knowledge, ③ uses it on a story, and ② is the only thing the two share. The script at the bottom reads and checks ② without a model, so lookups and checks cost no tokens. ④ is the loop that keeps ② true after every commit and every story.

**Tool adapters.** `kit/install.mjs` writes one source (`.github/agents/*.agent.md`, `.github/skills/*/SKILL.md`) out to each tool:

| Tool | Agents | Skills | Hooks |
| --- | --- | --- | --- |
| Copilot in VS Code | `.github/agents/ctx-*.agent.md` | `.github/skills/` | `.github/hooks/ai-context.json`: sessionStart, postToolUse, agentStop |
| Claude Code | `.claude/agents/ctx-*.md`, with tool names mapped (`read` → Read, `search` → Grep, Glob, `execute` → Bash, `agent` → Task) and VS Code-only fields dropped | `.claude/skills/` | `.claude/settings.json`: SessionStart, PostToolUse on `Edit\|Write\|MultiEdit\|NotebookEdit` only, Stop |
| Codex | No custom agents: every agent except `ctx-context` becomes a skill in `.agents/skills/` | `.agents/skills/` | None: Codex has no editor hooks, so the git hooks and CI do the checking |

## Components reference

The kit has 7 agents (the seventh, ctx-ui-mapper, is described in Part 3), 15 skills and 1 script. All the instruction files together come to about 108 KB, roughly 27,000 tokens, but almost none of it is loaded at once. Both Copilot and Claude Code keep only each skill's name and one-line description in every chat, about 1,500 tokens for all 15. They load a skill's body only when its step starts, and an agent's file only when that agent runs. The token figures below are the file size divided by 4. That is a rough estimate, not a measurement.

### Agents

| Agent | Job | Started by | Tools | Runs as | Fresh context? | File, approx. tokens |
| --- | --- | --- | --- | --- | --- | --- |
| `ctx-dev` | Takes a story from work item to a PR that is ready to raise. It talks to the person and decides which skill runs when. | The person picks it in the agent picker: "start story 48213", "pick up my stories", "resume story" | All, including subagents | Main chat | No: it is the conversation | 1,600 |
| `ctx-researcher` | Researches one story in one repo: entry points, the 3 to 8 files that change, dependents, binding context lines and open questions. Returns at most 40 lines. | `ctx-dev`, step 5, one per repo | read, search, execute (only `find`, `pages-for`, `names`, `status`, graphify, `git log`, `git grep`) | Subagent, up to `parallel.maxSubagents` (4) at once. Hidden from the picker (`user-invocable: false`) | Yes | 500 |
| `ctx-plan-reviewer` | Reviews the plan with no memory of the chat. It checks 7 things: traceable, true to the code, rules respected, contracts, tests first, context impact, size. | `ctx-dev` step 6 (TDD and OpenSpec) or `ctx-story-start` step 10 | read, search | Subagent | Yes | 650 |
| `ctx-reviewer` | Reviews the branch against this repo's rules, pages, names, tests, naming convention and contracts. Follows the `ctx-pr-review` skill. | `ctx-dev` step 8 | read, search, execute (git, tests, `check`, `names`, `pages-for`, `conventions`) | Subagent, alongside `ctx-security` | Yes | 200 + skill 1,100 |
| `ctx-security` | Runs the team's own scanners from `workflow.json` `security.commands` on the changed files. Then checks the repo's security and data rules and a 6-item OWASP list. A fix command runs only after a yes, one finding at a time. | `ctx-dev` step 8 | read, search, execute | Subagent, alongside `ctx-reviewer` | Yes | 600 |
| `ctx-context` | Creates and maintains context: AGENTS.md, rule files, `docs/context/`. Never touches code. A `PreToolUse` guard hook (`context-tools guard`) refuses any edit outside context files. | The person: "create context", "update context", monthly run | read, search, edit, execute | Main chat. Not installed for Codex, which has no agent hooks to enforce the guard | No | 650 |

### Skills

| Skill | Part | Job | Loaded when | Approx. tokens |
| --- | --- | --- | --- | --- |
| `ctx-setup` | Setup | Installs the kit and asks the team choices that become `workflow.json` (full question list in `kit/SETUP-AGENT.md`) | Once per repo or product | 350 |
| `ctx-create` | ① | Step 0 agrees the job (project type, quick or thorough with a time estimate, your own files, extras). Then it gathers facts, asks 5 questions and drafts `AGENTS.md`, rule files, architecture and known traps. Then it prunes and checks. | "create context" | 2,300 |
| `ctx-deep` | ① | A menu of in-depth pages: data (from a schema export), API, domain and screens, dependencies, security, testing, operations, decisions, area pages | After `ctx-create` | 2,900 |
| `ctx-product` | ① (home repo) | Architecture across repos, glossary and term map, flows as hand-offs between repos, platform rules | Once per product | 1,700 |
| `ctx-external` | ① | Context packs for services owned by other teams, for example CIAM | When a story calls a service with no pack | 2,500 |
| `ctx-grill` | ① and ③ | Lists what is open, answers what the code and context can, asks the rest one at a time, and records decisions | Story step 4; inside `ctx-create` and `ctx-deep` | 800 |
| `ctx-story-start` | ③ | Get the story, find what it touches, `pages-for`, size, pack, plan, plan review, several stories, staying on track | Story steps 1 to 6 | 4,200 |
| `ctx-bug-start` | ③ | Reproduce first, then a failing test, then the fix | Bug path | 1,200 |
| `ctx-cross-repo-story` | ③ (home repo) | A story across repos, planned from the home repo | Workspace stories | 650 |
| `ctx-pr-review` | ③ | The review checklist that `ctx-reviewer` follows | Story step 8 | 1,100 |
| `ctx-story-finish` | ③ and ④ | Tasks, tests, impact, verify, context check, promoting knowledge to pages, PR title and description, archive, learning with guardrails | Story step 9 | 1,800 |
| `ctx-learn` | ④ | Turns a correction into one line in the narrowest file, within budget | Finish, or "remember this" | 800 |
| `ctx-update` | ④ | Fixes what `check` flags after code changes, and re-imports table pages | After the commit or PR check flags lines; monthly | 900 |
| `ctx-assess` | Health | Readiness score out of 100 over 12 dimensions, with evidence | On request | 900 |
| `ctx-onboard` | Help | A guided tour of the repo and its AI workflow for a new team member | On request | 700 |

### The script: `.ai-kit/context-tools.cjs`

One file, Node 18, no dependencies, 2,809 lines. It never calls a model. Agents run it instead of reading folders, so its output (tens of lines) replaces reading tens of files.

| Command | What it does | Who calls it |
| --- | --- | --- |
| `find <words>` | Ranks the term map, glossary, screen text (i18n files), routes, endpoints, templates, context pages and file names that hold the story's words, across every workspace repo, using `git grep` | `ctx-researcher` step 1, `ctx-grill` |
| `pages-for <files>` | The context lines anchored to these files or naming their code, and the pages those lines are on, in this repo and in the home repo | Researcher, story-start step 4, plan reviewer, reviewer, security |
| `names` | Names in backticks on pages that the code no longer has | `check`, reviewer |
| `schemas` | Which repo's migrations change each schema and which repos only read it | `ctx-deep` data |
| `check`, `ci` | Broken anchors (error), stale lines and the size budget (warnings). `ci` adds the story check and readiness | pre-commit hook, PR pipeline |
| `readiness`, `doctor`, `status`, `next` | Score out of 100 over 12 dimensions, wiring and hook timings, a summary, and the one next step | The person, `ctx-assess` |
| `session-start`, `post-edit`, `stop`, `guard` | Editor hooks. They print a health note, name the context lines for a file just edited, block finishing once if anchored lines were not revisited, and confine `ctx-context` to context files | Copilot and Claude Code, on their own |

## How an agent finds context

Agents search first and read only what the search names. No step reads a whole context folder. This matches what works in practice: Claude Code's team tried local vector databases and model-built indexes, and plain glob and grep won ([write-up](https://yage.ai/share/why-coding-agents-still-use-grep-en-20260327.md)). It also matches the research: the more an agent is handed up front, the more it costs. The [Evaluating AGENTS.md study](https://arxiv.org/html/2602.11988v1) (ICLR 2026) found that context files raised cost by about 20% and added 2 to 4 steps per task. LLM-generated files cut success by about 3% on average. Developer-written ones raised it by about 4%. Repository overviews did not help. Instructions for non-standard practices and tooling did.

### What is always in the chat, and what is fetched

| Layer | Loaded | Size limit | Enforced by |
| --- | --- | --- | --- |
| `AGENTS.md` (and `CLAUDE.md` = `@AGENTS.md`) | Every chat | 150 lines; about 2,000 tokens for everything always on | `check` warns above `CONTEXT_MAX_AGENTS_LINES` and `CONTEXT_ALWAYS_ON_TOKENS` |
| Rule files (`.github/instructions/*.instructions.md` with `applyTo`, `.claude/rules/*.md` with `paths:`) | Only when a file matching the glob is in play | About 50 lines each | `ctx-create` pruning, `check` budget |
| Skill names and descriptions | Every chat | One line each | The tool |
| Skill and agent bodies | When the step starts | See Components | `ctx-dev`: "load a skill when its step starts, not before" |
| `docs/context/` pages, home repo pages | Only those `pages-for` or the AGENTS.md index names | One page at a time | Written into every story and research step |
| Code | Only the 3 to 8 files per repo the search keeps, plus dependents to test |  | `ctx-story-start` step 3 |

### The search order, per repo

1. **`context-tools find "<the story's words>"`** ranks, without reading the files, where the words appear: the term map and glossary, screen text in i18n files, Angular routes, Spring endpoints, templates, context pages and file names. It covers every repo in a workspace. A vague story ("fix the rating thing on the summary page") lands on the screen and route through the term map. When nothing matches, the agent asks the person which screen they mean and drafts a term-map row.
2. **Follow the code.** With a graphify code map: `graphify query "<topic>" --budget 1000`, then `graphify affected "<Class>"` for callers, at most 2 queries per repo. Without one: targeted `git grep` for endpoints, components and tables. The UI's HTTP calls are matched to service endpoints by path and method.
3. **`context-tools pages-for <files>`** prints the context lines anchored to those files or naming their code, and the pages they sit on, in this repo and in the home repo. The agent reads each named page once. A flow page it names is required reading.
4. **Add only what anchors cannot reach:** table pages for the tables touched, API definitions, and packs for services owned by other teams (`context/external/<name>/`).
5. **Record what was read and why** in the story pack, so later steps reuse it instead of reading again.

### How well it works today

- **Measured:** the script's behaviour is covered by tests (221 pass, including `find` reaching the term map and the screen text from a vague sentence).
- **Not measured yet:** how often `find` names the right entry point on real pilot code, and the tokens a real story uses. This is the main thing the pilot has to measure. The risk is on the vague-wording side: `find` is literal, after removing plurals and stop words. A word that appears in no term map, label or file name finds nothing. The agent then asks rather than guesses, and the answer goes into the term map so it works next time.
- **Where it would beat reading:** a product with 40 context pages is roughly 40,000 to 80,000 tokens to read whole. `find` plus `pages-for` print tens of lines, and the agent then reads 2 to 5 pages. These are estimates from page sizes, not measurements.
- **Hooks** add small, bounded text. `session-start` is a few lines of context health. `post-edit` names the context lines for the file just edited. `stop` blocks once, only when an anchored line was not revisited. `doctor` times each hook and warns above 2 seconds.

## Part 1: Context creation in depth

Context creation writes down only what an agent cannot get from the code in a minute, and a person reviews every line. It runs in four layers, each optional after the first. The questions are asked one at a time, as pop-ups where the tool has a question tool: VS Code's ask-questions tool, or Claude Code's `AskUserQuestion`. Each pop-up offers the answer the agent found in the code first. A question the code already answers is skipped, and the agent says so.

### Layer 0: setup (`ctx-setup`, `kit/SETUP-AGENT.md`)

It looks at the folder first, then asks 15 questions:

1. What to do (set up or update, check only, upgrade only)
2. One home repo for the product, or per repo
3. Which repos
4. The home repo name
5. Which tools (Copilot, Claude Code, Codex)
6. Product pages after install
7. PR check: now or later
8. OpenSpec
9. Graphify code map
10. Which repos get context now
11. Databases
12. Services from outside your repos
13. How stories run (written to `workflow.json`)
14. Security tools (their command lines)
15. Branch and PR naming

**Output:** `.ai-kit/` (script, `workflow.json`, `conventions.json`), skills, agents and hooks for each chosen tool, git hooks, `catalog.json` in the home repo, and the CI snippet.

### Layer 1: quick context per repo (`ctx-create`)

**Step 0 agrees the job,** after about a minute of looking at the build files and the folder layout:

| # | Question | Why it is asked | Review |
| --- | --- | --- | --- |
| 0.1 | What kind of project is this? Spring Boot service, Angular MFE shell or remote, shared library, batch job; UI-heavy or API-heavy | Picks the page set from `repo-types.md` | Keep |
| 0.2 | Quick or thorough, with a time estimate | Thorough costs hours of owner review | Keep. The estimate (800 files: quick about 30 min of agent time plus 30 min of review; thorough about 3 h plus 2 to 3 h of review; double above 3,000 files) is a guess until the pilot times it. |
| 0.3 | Do you have your own files (design documents, wiki exports, UI flows, diagrams, a list of screens)? If so, put them in `docs/context/sources/` | Sources the code cannot give | Keep. Every line taken from them must be confirmed in today's code. |
| 0.4 | Extras: pattern pages, screen pages, health notes | Each costs review time | Keep |

**Step 1 gathers facts and writes nothing:** build, test and lint commands (it runs the tests once if they are quick), the module layout, `graphify god-nodes` if there is a map, integrations, existing docs read as sources, and comments marked WHY, HACK, NOTE or TODO. In a workspace this runs as one read-only subagent per repo, in parallel.

**Step 2 asks what the code cannot tell:**

| # | Question, as asked | Review |
| --- | --- | --- |
| 2.1 | Which mistakes have reviewers had to correct more than once in pull requests here? | Keep. This is the best question in the set: it targets non-standard practice, which is what the AGENTS.md study found context files are good for. |
| 2.2 | Which platform rules must every change follow: authentication, permissions, logging, error format? | Keep, but ask only for rules that differ from the framework default. Generic rules add tokens and nothing else. |
| 2.3 | Is there code that looks wrong but is deliberate? (with the odd spots it found) | Keep. Stops agents "fixing" workarounds. |
| 2.4 | Which files or folders must an agent never change? (generated code, released migrations, vendored libraries) | Keep |
| 2.5 | What kind of repo is this, and is there a product context hub? | **Cut.** Step 0.1 already asks the kind of repo, and setup already knows about the hub. Proposed fix for alpha.3. |
| new | Which commands are slow, flaky or need setup (a 20-minute test suite, a local database)? | **Add.** Tooling notes are the other content the research found useful. One study saw an agent run about 24% faster when AGENTS.md warned that the full suite takes over 20 minutes ([ablation study](https://arxiv.org/pdf/2607.27250)). |
| new | Which words do product owners and testers use for screens or reports that differ from the names in the code? | **Add.** Seeds the term map that `find` uses for vague stories. Today this happens only if screen pages are chosen. |

**Steps 3 to 6:** draft from templates, prune every line against `prune-checklist.md`, name the code in backticks so `check` can spot drift, write OpenSpec's `context:` block (5 to 10 lines), and run `check` (0 errors) and `readiness`.

### Layer 2: in-depth pages (`ctx-deep`)

`context-tools pages` prints a menu of pages for this kind of repo, each marked missing, draft or reviewed. You choose **recommended for the next stories** (the default), **all**, **pick**, or **none for now**. If you choose none, pages get written when a story needs them. A discovery pass (stack, file categories with counts, domains, style per file kind) comes before any page. Then pages are built one at a time: architecture, domain and screens, data, api, dependencies, security, testing, operations, decisions, areas. The **data** page is evidence-driven. `schemas` works out which repo owns each schema. A person runs a read-only export, because the agent never connects to a database. `schema-import` then writes one page per table from the export plus the JPA entities, repositories, MyBatis mappers and enums. The agent asks only the "Questions for people" the import prints, such as references without a foreign key, or what the status values mean.

### Layer 3: product and outside context (home repo)

`ctx-product` writes the architecture across repos, the glossary and term map, one flow page per important end-to-end flow (the 3 to 6 things users do most, or that break most), platform rules and shared-schema pages. It asks you which flows matter. `ctx-external` turns another team's or a vendor's files into a pack: `pack.json`, `README.md`, the endpoint pages, and `our-usage.md`, which names our code that calls it.

### Files produced

| File | Layer | Read by agents | Reviewed by |
| --- | --- | --- | --- |
| `AGENTS.md` (at most 150 lines), `CLAUDE.md` = `@AGENTS.md` | 1 | Every chat | Tech lead |
| `.github/instructions/<layer>.instructions.md`, `.claude/rules/<layer>.md` (2 to 4, about 50 lines each) | 1 | When matching files are open | Tech lead |
| `docs/context/architecture.md`, `known-traps.md` | 1 | Through the index and `pages-for` | Owner |
| `docs/context/patterns/<name>.md` (optional) | 1 | When a rule file points to it | Owner |
| `docs/context/health-notes.md` (optional, draft, not linked) | 1 | Only when planning a refactoring | Owner |
| `docs/context/screens/*`, `data.md`, `data/<schema>/tables/*.md`, `api.md`, `security.md` and the rest | 2 | Through `pages-for` | Page owner, recorded with `context-tools review` |
| `context/architecture.md`, `glossary.md`, `term-map.md`, `flows/*.md`, `platform/*.md` (home repo) | 3 | `find`, `pages-for`, flows always | Catalogue owners |
| `context/external/<name>/` | 3 | When a story calls that service | The owning team, or us until they publish |

Every page carries front matter (`type`, `status: draft` or `reviewed`, `verified` by whom and when, `owner`). Unreviewed drafts count for little in the readiness score.

## Part 2: Story implementation in depth

`ctx-dev` runs a story end to end in every mode. The person answers questions, approves the plan and raises the PR, and types no commands. In OpenSpec mode the agent runs OpenSpec itself (see *Running OpenSpec* below).

```mermaid
flowchart TB
  A[1 Pull: ADO items or pasted stories] --> B[2 You choose stories, branching, base branch]
  B --> C[3 Size each story; you pick light, TDD or OpenSpec]
  C -. Bug .-> BG[ctx-bug-start: reproduce first]
  C --> D[4 Grill: answer from code, ask you the rest]
  D --> E[5 Research every repo: ctx-researcher ×N, 4 at once, ≤40 lines each]
  E --> F[6 Plan, then ctx-plan-reviewer in fresh context]
  F --> G[You approve the plan, then the branch]
  G --> H[7 Build: failing test, code, tests pass<br>OpenSpec: ctx-dev runs it itself]
  H --> I[8 ctx-reviewer ∥ ctx-security; fix what you agree]
  I --> J[9 Finish: tests, context check, PR text, up to 3 lessons you approve]
  J --> K[You commit, push and raise the PR]
```

The tinted boxes are where the person is needed. Everything else runs without them, in the main chat or as subagents.

### How skills and agents are pulled in

- The person starts `ctx-dev` from the agent picker (Copilot, Claude Code) or as a skill (Codex). Its file (about 1,600 tokens) becomes the instructions for that chat.
- `ctx-dev` names the skill for each step in a table and is told to "load a skill when its step starts, not before". Both tools match skills by name and description and read the body on demand (Claude Code through its Skill tool, Copilot from `.github/skills/`). So `ctx-story-start` (about 4,200 tokens) is read at step 1, and `ctx-story-finish` only at step 9.
- Subagents run with only their own agent file and the task `ctx-dev` writes for them. They do not see the chat, and they cannot ask the person: Claude Code removes `AskUserQuestion` from every subagent ([docs](https://code.claude.com/docs/en/sub-agents.md)), and VS Code subagent chats are read-only. So every question is asked by `ctx-dev`, before research (grill) or after it (questions the researchers return).

### Running OpenSpec

In OpenSpec mode `ctx-dev` runs every OpenSpec step itself, following `ctx-story-start/references/openspec.md`. It loads that file only in OpenSpec mode. It uses the first of these that the machine has:

1. **OpenSpec's own skills** (OpenSpec 2.x installs them for every project on the machine): `openspec-propose`, `openspec-apply-change`, `openspec-archive-change`, `openspec-update-change`. Skills can be loaded by the agent, not only typed by a person. The agent passes in the change id, the repo and the story pack, and skips questions the pack's Decisions table already answers.
2. **OpenSpec 1.x prompt files** in `.github/prompts/` or `.claude/commands/`: read and followed the same way.
3. **The CLI directly**, checked against OpenSpec 2.3.0:

| Stage | Commands | What the agent does |
| --- | --- | --- |
| Propose | `openspec new change <id>`, then repeated `openspec status --change <id> --json` and `openspec instructions <artifact> --change <id> --json` | Writes each artifact that is ready (proposal, then specs and design, then tasks) at the path and to the template the CLI gives, until `isPlanningComplete` is true |
| Check | `openspec validate <id>` | Fixes every error before the plan review |
| Apply | `openspec instructions apply --change <id> --json` | Works through the tasks tests first, ticks each `- [x]` in `tasks.md`, and stops when `remaining` is 0 |
| Archive | `openspec archive <id> -y` | Only after the PR is approved and the person says so, as the last commit of the same PR |

**Limits.** The agent runs every command inside the repo that changes, never the home repo. The person still approves the plan and the archive. If a command or JSON field differs in another OpenSpec version, the agent falls back to OpenSpec's skill or prompt file. If both are missing, it names the one command to run. A cloud agent with no `openspec` CLI installed cannot run step 3.

### Step by step

| Step | What happens | Skill or agent | Person | Output |
| --- | --- | --- | --- | --- |
| 1 Pull | Reads the named items, or the person's items in the current sprint, through an Azure DevOps MCP server. Without one, the person pastes the stories. Shows id, type, title, state and linked items. Related stories are offered, never taken. | `ctx-dev`, `ctx-story-start` 1 to 2 | Chooses which and in what order | Story list |
| 2 Delivery choices | Asked once for the set, skipped where `workflow.json` already decides: one branch per story (the recommended default) or one for the set, and the base branch | `ctx-dev` | Answers | Choices in the pack |
| 3 Size | Searches, then tiny (1 to 2 files, no API, data or permission change), small (one repo, one layer) or normal (several layers, API or data, several repos). Recommends light, TDD or OpenSpec with a one-line reason. A Bug goes to `ctx-bug-start` instead. | `ctx-story-start` 3, 5 | Picks the mode | Mode |
| 4 Grill | Checks 7 kinds of gap: words, where, behaviour (errors, empty and large data, existing records), who (roles), data (fields, owner, migration), contracts, done (how it is checked, what is out of scope). Answers from code first ("I took X from `file`"), then asks the rest one at a time: up to 3 at `light`, 7 at `normal`, until nothing important is open at `deep`. | `ctx-grill` | Answers | "Decisions" table, open questions with who should answer, draft term-map rows |
| 5 Research | One `ctx-researcher` per repo, up to 4 at once: `find`, then graphify or grep, then `pages-for`. Each returns at most 40 lines, which `ctx-dev` merges. | `ctx-researcher` × N | Answers what the researchers could not | Story pack (under about 150 lines in the chat; `context.md` or `docs/stories/<id>/`) |
| 6 Plan | Light: plan in the chat. TDD: `docs/stories/<id>/plan.md` with each task's test listed first. OpenSpec: one change per repo, same change id, producer before consumer. Then a fresh-context review for TDD and OpenSpec. | `ctx-story-start` 8 to 10, `ctx-plan-reviewer` | **Approves the plan**, then says yes to creating the branch (never pushed) | Plan, review table, branch |
| 7 Build | Task by task: write the test, see it fail, write the code, run the tests. Services before the screens that call them. | `ctx-dev` (OpenSpec: the apply part of `references/openspec.md`) | Nothing, unless a request comes up | Code and tests |
| 8 Check | Review and security in parallel, each in fresh context. The team's own scanners run from `security.commands`. | `ctx-reviewer`, `ctx-security` | Agrees which findings to fix, and says yes to each scanner fix | Two finding tables |
| 9 Finish | Tasks, tests per acceptance check, impact, `check --base`, promoting knowledge to pages, PR title and description from `conventions.json`, up to 3 lessons | `ctx-story-finish`, `ctx-learn` | **Approves each lesson**, then commits, pushes and raises the PR | PR text, updated context |

### How context is updated during a story

- **While editing:** the `post-edit` hook names the context lines anchored to each file just changed, so the agent sees a line it may have made wrong.
- **Before stopping:** the `stop` hook blocks finishing once if a changed file broke an anchor, or touches anchored code whose line was not revisited.
- **At finish:** `check --base` lists every stale line, and the agent fixes or flags each one. An area with no page gets one offered, written from what the story verified. Terms explained during the grill go into the term map.
- **Lessons** (`learning.mode: propose`, `maxPerStory: 3`): drafted only from corrections a person made, each put in the narrowest file and saved only after a yes. Nothing is learned silently. This is the guardrail on the software-factory loop.
- **After merge:** the commit hook and the PR check (`ci --base`) catch anything missed, and `ctx-update` fixes it.

### Staying on track

Every request made during a story is sorted out loud into one of three. **Fits the plan:** do it. **Changes the plan:** update the plan, say what moved, and get a yes before writing code. **Other work** (a bug found on the way, an unrelated refactor): park the story with a note of where it stopped, do the work on its own branch, or note it for later. Every request is logged in the story pack's "Changes during the story" table (when, what, which kind, what was done). The rule is never two pieces of work in one PR, because PR metrics are usually counted by work item.

### Resume and unattended runs

**Resume:** "resume story 48213" reads the pack, the task list, the branch and its last commits, says in three lines where things stand, and continues from the first open task. **No person in the chat** (a cloud or pipeline agent): `ctx-dev` takes the recommended option at each choice, writes every assumption at the top of the pack, and stops after the plan. A normal-size story is never built without an approved plan.

## Part 3: UI stories from Figma or HTML references

A story that changes a screen runs the same flow, with one more subagent and three extra checks. The agent reads the design in fresh context and maps it onto our own components, tokens, i18n keys and API fields. The person answers only the gaps. Then it builds a test per state and can compare the running screen with the design. A design is always a reference, never code to paste. Figma's generated code is React and Tailwind by default ([Figma docs](https://developers.figma.com/docs/figma-mcp-server/tools-and-prompts)), and our screens are Angular with our own component library. Built in kit 3.0.0-alpha.4.

### Where the design comes from

The agent takes the first source available. `ui.design` in `workflow.json` can force one, or turn this off.

| Design source | How it is read | What you get | Limits |
| --- | --- | --- | --- |
| **Figma frame link** in the work item, with the Figma MCP server connected in VS Code or Claude Code | `get_metadata` (the outline) first. Then `get_design_context` only for the parts needed, asking for our framework. Then `get_variable_defs` for tokens, `get_code_connect_map` if Code Connect is set up, and `get_screenshot` once | Exact structure, sizes, tokens, text and assets | Needs a Dev or Full seat. Starter and View seats get only 6 calls a month ([Figma guide](https://raw.githubusercontent.com/figma/mcp-server-guide/HEAD/README.md)). The remote server needs a frame link, not "my selection". |
| **Figma-to-HTML export**: a link or attachment on the work item, or the folder in `ui.htmlRefs` | Reads the HTML and CSS: structure, classes, colours, spacing, fonts, text. Can open it in a browser for the visual check. | Good structure and values. No component names, so mapping relies on our design-system page | Export quality varies. Generated class names carry no meaning. |
| **Screenshot** on the work item | The model describes layout, elements and text from the image | Layout and text. Sizes and colours are marked as estimates | No exact values |
| **None** | The story's words plus the nearest existing screen found by `find` | A plan modelled on a similar screen | If layout changes, the grill asks for a design before planning |

### Who does what

| Step | UI addition | Agent or skill |
| --- | --- | --- |
| Context creation (once per UI repo) | **Design-system page** (`docs/context/design-system.md`): component library and version, a **Figma-to-code map** (Figma component → our component, selector, inputs), tokens (colour, spacing, type, breakpoints) and where they are defined, states every screen handles, i18n key pattern, icons, accessibility rules, design sources. With the Figma MCP server, `search_design_system` and `get_variable_defs` help fill the map and tokens. With Code Connect, `get_code_connect_map` is the map. | `ctx-create` extras, `ctx-deep design-system`. `context-tools pages` lists it for UI repos. |
| 1 Pull | Picks up Figma links and HTML attachments from the work item | `ctx-dev` |
| 4 Grill | Asks about the screen: is there a design, states it does not show, elements with no component, values with no token, data with no API field, text and keys | `ctx-grill`, fed by the mapper's Gaps |
| 5 Research | **`ctx-ui-mapper`**, one per screen, in parallel with the researchers. It reads the design-system page first, then the design (smallest calls first), maps every element, token, text and data field, and returns a UI spec of at most 60 lines with Gaps. It never invents a component or token. | `ctx-ui-mapper` (new agent) |
| 6 Plan | The UI spec goes into the story pack (and into OpenSpec's `design.md`). Tasks per component, each with its test first: a component test per state and per role. A new shared component is its own task. | `ctx-story-start` `references/ui.md` |
| 7 Build | Only mapped components and tokens. No hex values, no stray pixel values, no new icon packages, no hard-coded text. Assets downloaded from Figma into the repo. | `ctx-dev` |
| 8 Check | **Visual check** (`ui.visualCheck`): with a browser tool (Playwright MCP or the editor's browser) and the app running locally, it screenshots each reachable state and compares it with the Figma screenshot or the HTML reference. It lists differences in layout, spacing, colour, text and missing elements. **UI review**: mapped components and tokens only, every state tested, i18n keys present, accessibility rules followed, gaps answered rather than guessed. | `ctx-dev`, `ctx-reviewer` (`ctx-pr-review` UI checks) |
| 9 Finish | New component-map rows, tokens and screens are proposed for the design-system and screens pages, each with a yes. New words for the screen go to the term map. | `ctx-story-finish` |

### Settings (`workflow.json` `ui`, setup question 16)

| Key | Values | Default |
| --- | --- | --- |
| `design` | `auto`, `figma`, `html`, `none` | `auto` |
| `htmlRefs` | Folder or repo path of Figma-to-HTML exports | empty (a link in the story wins) |
| `visualCheck` | `off`, `ask`, `on` | `ask` |
| `figmaFramework` | What to ask Figma for, for example "Angular with our component library" | empty: taken from the repo |

### Cost and limits

- Design output is the largest input in a UI story. A frame's code plus a screenshot can run to thousands of tokens. That is why it stays in the mapper's fresh context, and only the 60-line spec reaches the main chat. Figma's own advice is the same: call `get_metadata` first, then `get_design_context` on the parts you need. The screenshot costs the most.
- The visual check is a model's visual judgement, not a pixel diff. It needs the app running locally and a browser tool. Without them, it lists the checks for the person to do by eye.
- The mapping is only as good as the design-system page. Without a Figma-to-code map, the mapper searches the component folder by name, and every unmatched element becomes a question.
- Not measured yet: how often the mapper picks the right component on real pilot screens. Add one UI story to the pilot.

## Token cost and whether each step is needed

The kit's own instructions are a small share of a story's cost. Reading code and running tests take most of it, and those depend on the story. What the kit controls is how many fresh contexts a story starts and how much each one reads. Anthropic measured that an agent uses about 4 times the tokens of a chat, and a multi-agent system about 15 times. They also found coding has fewer truly parallel tasks than research ([source](https://www.anthropic.com/engineering/multi-agent-research-system)). So the kit uses subagents only where fresh eyes or parallel repos pay for them.

The instruction figures below are file size divided by 4. The cost levels are relative judgements, not measurements. The pilot should record real numbers: Claude Code's `/cost` per story, and Copilot's premium requests.

| Step | Kit instructions read | Fresh contexts started | Relative cost | Needed? | Can be turned down or off |
| --- | --- | --- | --- | --- | --- |
| Always on | `AGENTS.md` (2,000 or less), skill descriptions (about 1,500), matching rule files | 0 | Low, but paid on every turn | Yes | Budget enforced by `check` |
| 1 Pull, 2 Choose | `ctx-dev` 1,600 + `ctx-story-start` 4,200 | 0 | Low | Yes | `workflow.json` presets skip the choice questions |
| 3 Size | (in story-start) | 0 | Low | Yes: it decides how much of the rest runs | No |
| 4 Grill | `ctx-grill` 800 | 0 | Low to medium (code look-ups to answer its own questions) | Yes for small and normal; tiny stories need little | `grill`: off, light, normal, deep |
| 5 Research | `ctx-researcher` 500 each | 1 per repo | **Highest of the planning steps**: each researcher re-reads its repo's AGENTS.md and code | Yes for several repos. For one repo, research in the main chat is cheaper | `parallel.research`, `parallel.maxSubagents` |
| 6 Plan + plan review | `ctx-plan-reviewer` 650 | 1 (TDD, OpenSpec) | Medium | Plan: yes. Review: worth it for normal stories; optional for small | Light mode skips both the plan file and the review |
| 7 Build | None extra | 0 (proposed: 1 per task) | **Highest overall**: code, tests, test runs | Yes | Mode and size |
| 8 Review + security | 200 + 1,100 + 600 | 2, in parallel | Medium to high | Review: yes before a PR. Security: yes for endpoints, data or auth; low value for a CSS change | Proposed: skip `ctx-security` when the diff touches no endpoint, query, config or dependency |
| 9 Finish + learning | `ctx-story-finish` 1,800 + `ctx-learn` 800 | 0 | Low to medium | Yes | `learning.mode: off` |

**Cheapest useful path for a tiny story:** light mode, grill `light`, no plan review, review only. That is the main chat plus one subagent.

**Most thorough path for a normal story across 3 repos:** OpenSpec, grill `normal`, 3 researchers, plan review, reviewer and security. That is the main chat plus 6 subagents. Use it when the cost of a wrong change is high.

**Hooks and the script cost no model tokens.** They print a few lines into the chat, and those lines cost tokens to read. `doctor` reports each hook's run time, so a slow hook shows up.

## Everything that can be configured

Team choices live in two team-owned files, which setup writes from its answers and `--upgrade` never overwrites. Any `workflow.json` value can be `ask`, and then the agent asks each time.

### `.ai-kit/workflow.json`: how stories run

| Key | Values | Default | Effect |
| --- | --- | --- | --- |
| `questions` | `popup`, `list` | `popup` | One question per pop-up, options first. `list` asks them all in one numbered message. |
| `planning` | `ask`, `light`, `tdd`, `openspec` | `ask` | `ask`: the agent sizes each story and recommends a mode. A fixed value forces that mode for every story. |
| `branching` | `ask`, `per-story`, `one-branch` | `ask` | Linked stories get one branch and PR each (the recommended default), or one for the set |
| `baseBranch` | a branch name | empty: ask once | Where work starts, for example `develop` |
| `grill` | `off`, `light`, `normal`, `deep` | `normal` | Up to 3 questions, up to 7, or until nothing important is open |
| `learning.mode`, `learning.maxPerStory` | `off`, `propose`; a number | `propose`, 3 | Lessons are drafted from people's corrections, and each needs a yes |
| `parallel.research`, `parallel.maxSubagents` | true or false; a number | true, 4 | Research in parallel, one subagent per repo |
| `security.commands` | list of `{name, run, fix}` | empty: checklist only | Your internal scanner: `run` gets `{files}`, and the optional `fix` gets `{file}` and runs only after a yes |
| **`runToEnd`** (proposed, not built) | `off`, `commit` | **`off`** | After plan approval, build, review and make a local commit without stopping. It never pushes. **Opt-in and off by default until you decide.** |

### `.ai-kit/conventions.json`: names (the work-type naming convention)

| Key | Effect |
| --- | --- |
| `types` | Kinds of work (feature, hotfix, bugfix, maint) and their branch and PR title patterns |
| `workItem` | Which Azure DevOps fields and tags decide the kind (work item type, "Found In", a Maintenance tag) |
| `createBranch` | `ask` (default) or `never` (show the name only) |
| `check` | `warn` (default) or stricter, for the PR title and branch check |
| `exempt`, `rules` | Branches and cases the check skips, and extra naming rules |

### Install and limits

| Setting | Where | Effect |
| --- | --- | --- |
| `--tool copilot,claude,codex` or `all` | `install.mjs` | Which adapters are written |
| `--workspace <home>`, `--create-workspace` | `install.mjs` | Product workspace: tools once, in the home repo |
| `--graphify` | `install.mjs` | Adds the code map and its refresh hook |
| `--ci`, `--no-git-hook` | `install.mjs` | `--ci github` writes the PR check workflow; `--no-git-hook` leaves out the commit hook |
| `--upgrade` | `install.mjs` | Refreshes kit files, keeps team files, swaps the old agent names for the new ones |
| `CONTEXT_MAX_AGENTS_LINES`, `CONTEXT_ALWAYS_ON_TOKENS` | environment | The always-on budget (150 lines and 2,000 tokens) |
| `.ai-kit/readiness.json` | team file | Weights of the 12 readiness dimensions |

## What is not needed

The kit stays small on purpose: every agent, page and question costs tokens or review time. These were considered and left out, or should be trimmed.

| Item | Decision | Why |
| --- | --- | --- |
| An orchestrator or runtime of our own | Not built | Copilot and Claude Code already run subagents in parallel, with their own context, and return a summary. Our agents are files those tools load. |
| A vector database or embeddings index | Not built | Grep-based search won inside Claude Code. `find`, `pages-for` and the optional graphify map cover lookups without an index to keep fresh. |
| A coding agent (`ctx-coder`) | Not built | `ctx-dev` builds in the main chat, where the person can see and steer it. A per-task builder subagent is proposed instead (see Open decisions). |
| `ctx-impact`, `ctx-bug-hunter`, `ctx-test-writer`, `ctx-mapper`, `ctx-assessor`, `ctx-historian`, `ctx-data` (from the first 11-agent proposal) | Not built for alpha | They are covered by `graphify affected`, `ctx-bug-start`, tests first in step 7, `find` plus screen pages, and the `ctx-assess` skill. Add one only if the pilot shows a gap. |
| Repository overviews in `AGENTS.md` | Prune | The AGENTS.md study found overviews did not help and cost tokens. Keep commands, non-obvious rules, traps and the index. |
| Generated context that nobody reviewed | Counts for little | LLM-written context files lowered success in the study. Drafts count for little in readiness until an owner reviews them. |
| Copilot `handoffs` and the `agents` allowlist | Not used | They work only in VS Code's Local harness, which is due for removal in February 2027 ([VS Code docs](https://code.visualstudio.com/docs/copilot/agents/subagents)). |
| Grill question 2.5 ("what kind of repo") | Cut in alpha.3 | Step 0.1 already asks it |
| Plan review on light stories | Already skipped | A one-file fix does not need a fresh-context reviewer |
| `ctx-security` on diffs with no endpoint, query, config or dependency change | Proposed: skip | Saves one subagent per UI-only story |
| OpenSpec hand-over text inside `ctx-story-start` (steps 8 and 9, about a fifth of its 4,200 tokens) | Proposed: move to a reference file read only in OpenSpec mode | Light and TDD stories would load roughly 600 fewer tokens. A small gain, so do it only when the skill is next edited. |
| Installing ECC or superpowers wholesale | No | ECC is 72 agents and 328 skills. Both are general-purpose. We take ideas (next section), not the packages. |

## Comparison with current practice

The public kits are general-purpose workflows for one developer and one repo. None of them holds a product's knowledge across repos, checks that knowledge against the code, or follows a company's branch and PR convention. That is the gap ctx kit fills, and it borrows workflow ideas where they are proven.

| Project | What it is | What we took | What we left, and why |
| --- | --- | --- | --- |
| [superpowers](https://cdn.jsdelivr.net/gh/obra/superpowers@main/README.md) (obra, MIT) | Skills for a strict flow: brainstorming, worktrees, writing plans as 2 to 5 minute tasks, subagent-driven development with a review after each task, red-green TDD, code review, finishing a branch. It reports agents working "a couple hours at a time" without drifting from the plan. | Questioning before planning (our `ctx-grill`). Tests first, with the test seen failing. Fresh-context review. One entry point that drives the flow. The per-task builder subagent is the proposed next step. | Deleting code written before its test is too strict for brownfield code with no tests. Worktrees are left out because the work-type branch convention and Azure DevOps links matter more here. Its plans hold complete code, which our plans leave to the build step. |
| [ECC](https://github.com/affaan-m/ECC) (everything-claude-code, MIT, v2.2.3) | 72 agents, 328 skills, 99 commands, hook profiles, continuous learning ("instincts"), AgentShield config scan, `/context-budget`, minimal, core and full install profiles | Learning as drafts a person approves (our `learning: propose`, at most 3 per story). The idea of a context budget (our `check` budget and `doctor` hook timings). Install choices (setup questions instead of profiles). | Size: most of it is general advice that adds tokens. Its learning saves patterns automatically, while ours needs a yes for each one. |
| [OpenSpec](https://ssojet.com/blog/best-spec-driven-development-tools.md) (MIT) | Change-based specs: propose, apply, archive, with `specs/` and `changes/` folders | Used as is, for normal-size stories. Optional since 3.0. | The custom schema was dropped for OpenSpec's defaults. The agent runs it through OpenSpec's own skills or its CLI, so the person never types its commands. |
| GitHub Spec Kit, Kiro, Tessl ([overview](https://ssojet.com/blog/best-spec-driven-development-tools.md)) | Spec Kit: specify, plan, tasks, implement. Kiro: a paid IDE that requires specs first. Tessl: a spec registry. | Nothing directly. Their phases match our light, TDD and OpenSpec modes. | A second spec format would compete with OpenSpec. Kiro is a separate IDE, not Copilot or Claude Code. |
| [Evaluating AGENTS.md](https://arxiv.org/html/2602.11988v1) (ICLR 2026) | Study across agents and models | Short always-on context, minimal requirements and tooling, review before trust, no overviews | n/a |
| [Context-file ablation](https://arxiv.org/pdf/2607.27250) (2026, 3 Python repos) | Context strategy did not change pass rates (Claude Code 53 to 56%). A slow-test warning made one agent about 24% faster. Failures came from implementation skill, not missing facts. | Ask for slow or flaky commands in `ctx-create`. Measure on our own code before claiming gains. | It is a small study (15 to 17 tasks). Our bet is that brownfield enterprise code has more hidden facts than open-source Python. The pilot has to show it. |
| [Anthropic multi-agent research](https://www.anthropic.com/engineering/multi-agent-research-system) | Multi-agent uses about 15 times the tokens of chat. Coding is less parallel than research. | Subagents only where they pay: parallel repos and fresh-eyes reviews | n/a |
| [Claude Code subagents](https://code.claude.com/docs/en/sub-agents.md), [VS Code subagents](https://code.visualstudio.com/docs/copilot/agents/subagents) | Built-in delegation. Claude Code runs 20 or more at once, background or foreground, nested up to 3 levels, and subagents cannot use `AskUserQuestion`. VS Code subagents get their own context, the Copilot harness uses a native `task` tool, and the Local harness is deprecated. | Our agents are plain files those tools run. All questions go through `ctx-dev`. | Nothing that only works in one harness |

## Open decisions, gaps and the review script

### Decisions for you

| # | Decision | Default until you decide | Recommendation |
| --- | --- | --- | --- |
| 1 | Run to the end after plan approval (`runToEnd: commit`) | **Off, opt-in** | Build it as an opt-in for the pilot. Keep off as the default until two or three stories show the plan approval catches enough. |
| 2 | `ctx-dev` drives OpenSpec itself instead of you typing slash commands | Decided and built (alpha.3) | Done. Tested against OpenSpec 2.3.0. |
| 3 | A builder subagent per task for long stories | Builds in the main chat | Yes, but only for normal-size stories, as superpowers does. It keeps the main chat small at the cost of one context per task. |
| 4 | One PR for `ctx/pilot-feedback` (2.9.2) and `ctx/3.0-story-agents` (3.0.0-alpha.2) | Not opened | Open one PR after your own test run |
| 5 | Grill questions: cut 2.5, add "slow or flaky commands" and "words people use" | As written | Yes, in alpha.3 |
| 6 | Skip `ctx-security` on diffs with no risky surface | Always runs | Yes |

### Known gaps

- Not yet run in a live VS Code or Claude Code session on real pilot code. The 221 tests cover the installer and the script, not agent behaviour.
- Pop-up questions depend on each tool's question tool. Where the tool has none, `ctx-dev` falls back to a numbered list.
- Copilot cloud agents skip editor hooks, so only the commit hook and the PR check run there.
- The docs (`ROADMAP`, `GUIDE.md`) still say "no agent of our own". They need updating before the PR.
- Token use and `find` accuracy are not measured yet.

### Review and video script

Run these in order on a real repo. Each is a short segment for the video.

- [ ] **Upgrade:** `node <kit>/kit/install.mjs <repo> --upgrade --tool copilot,claude`, then `node .ai-kit/context-tools.cjs doctor`. Show the hook timings and the six `ctx-` agents in the picker.
- [ ] **Settings:** open `.ai-kit/workflow.json` and walk through each key. Add your security CLI to `security.commands`.
- [ ] **Context, quick:** pick `ctx-context`, say "create context". Show step 0's pop-ups, the questions, the drafts and `check`.
- [ ] **Vague story:** run `context-tools find "<the story's words>"` and show it reaching the screen and the endpoint.
- [ ] **Tiny story:** "start story \<id>". It should recommend light mode and finish with one review subagent.
- [ ] **Normal story:** grill questions, parallel researchers, the plan, plan review, approval and branch, build, review and security in parallel, finish with PR text and up to 3 lessons.
- [ ] **Mid-story request:** "also change the export button". Check that it is sorted and logged.
- [ ] **Two linked stories:** once with `per-story` and once with `one-branch`.
- [ ] **Resume:** close the chat, open a new one, "resume story \<id>".
- [ ] **Record numbers:** `/cost` or premium requests per story, minutes per step, and whether `find` named the right entry point.

## Sources

All opened on 8 December 2026.

- [Evaluating AGENTS.md: Are Repository-Level Context Files Helpful for Coding Agents?](https://arxiv.org/html/2602.11988v1) (ICLR 2026)
- [Do Context Files Help Coding Agents? A Two-Agent Ablation Study on Real Repositories](https://arxiv.org/pdf/2607.27250)
- [How we built our multi-agent research system](https://www.anthropic.com/engineering/multi-agent-research-system) (Anthropic)
- [Claude Code: subagents](https://code.claude.com/docs/en/sub-agents.md)
- [VS Code: subagents](https://code.visualstudio.com/docs/copilot/agents/subagents)
- [superpowers README](https://cdn.jsdelivr.net/gh/obra/superpowers@main/README.md)
- [ECC (everything-claude-code)](https://github.com/affaan-m/ECC)
- [Spec-driven development tools: Spec Kit, Kiro, OpenSpec, Tessl](https://ssojet.com/blog/best-spec-driven-development-tools.md)
- [Why coding agents still use grep](https://yage.ai/share/why-coding-agents-still-use-grep-en-20260327.md)
- The kit itself: `Omkar2910/brownfield-ai-context`, branch `ctx/3.0-story-agents`, commit `4971c9a`

* [Figma MCP server: tools and prompts](https://developers.figma.com/docs/figma-mcp-server/tools-and-prompts) and [Figma MCP server guide](https://raw.githubusercontent.com/figma/mcp-server-guide/HEAD/README.md)
