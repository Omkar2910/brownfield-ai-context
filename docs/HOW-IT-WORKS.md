# ctx kit 4.0: design and how it works

Version 4.0.0-beta.8 (18 December 2026). This page is the reference for what kit 4.0 installs, how a story runs,
and what each agent, skill and file does. How the context is created (the files, the questions, the levels) is in
[CONTEXT-CREATION.md](CONTEXT-CREATION.md); legacy code and refactoring are in [LEGACY-CODE.md](LEGACY-CODE.md).

## 1. In one paragraph

A developer talks to one agent, **ctx-dev**, and says "start story 4812". ctx-dev follows the **ctx-story**
procedure in one chat: it reads the work item and the code, keeps a private list of what it still does not know,
asks the person only what would change the result, shows a short plan, builds with tests first, and drafts the
pull request text. Five named helper agents exist, but each runs **only when the story needs it**: a researcher
per extra repo when you ask for one, a UI mapper when a design is linked, and **at most one fresh review**, only for a sensitive
change. The context the agents read is short: one `AGENTS.md` per repo (under 100 lines) plus lessons added after
stories. Everything else from 3.x is an opt-in extra.

## 2. What is in this version, and what changed

| | 3.1 | 4.0 (this) |
| --- | --- | --- |
| Agents | 6, at fixed steps of every story | the same 6, each helper only when a story needs it |
| Fresh reviews per story | 2 (plan and result) | 0 or 1: only for a sensitive change, and always for a refactor |
| Questions | a fixed budget by story size | no fixed limit; only what changes the plan |
| Story files | story pack, plan file | none: the story runs in one chat |
| Context | `AGENTS.md`, many in-depth pages, code map | a short `AGENTS.md`; in-depth pages are an extra |
| Finding context for vague wording | `find` in the story skill | `find` and `pages-for` in the Locate step; source-language screen text only; `--explain`; every lookup logged |
| Knowing what to read | "Where to look" lines, by habit | a route for every context file (section 6b): task-worded "Where to look" lines, story steps, links; `routes` lists them, `check` warns about a page nothing points to, `usage` shows what is never read |
| Helpers | at fixed steps | researcher only when you ask (`research: ask`); a review on any story when you say "review this" |
| Legacy code | not covered | optional health check, "do not copy" patterns, refactor and upgrade stories with tests first |
| Diagrams | none | optional Mermaid diagrams in product and in-depth pages |

## 3. Architecture

```mermaid
flowchart TB
  P([Developer]) -->|"start story 4812"| DEV["ctx-dev<br/>the agent you talk to<br/>runs ctx-story"]
  DEV -.->|you ask: research the other repos| R[ctx-researcher]
  DEV -.->|work item has a design| U[ctx-ui-mapper]
  DEV -.->|money, data, contract, refactor| V[ctx-reviewer]
  DEV -.->|security change| S[ctx-security]
  DEV -.->|after the story| X["ctx-context<br/>keeps the context"]
  X --> CTX[("AGENTS.md in each repo")]
  DEV --> CTX
  K["Checks, no AI<br/>after each edit, at commit, in the PR"] --> CTX
```

Four layers, each with one job:

1. **Agents are roles.** Each has a fresh context of its own and a narrow job. Only ctx-dev talks to the
   person; helpers return a short result to ctx-dev, and any questions they have go through it.
2. **Skills are procedures.** A skill is a step-by-step instruction file loaded when its step starts. The agent
   decides when; the skill says how. A skill also works without its agent (for example `/ctx-story` in a plain
   chat, or in Codex, which has no custom agents).
3. **Context is what a person knows and the code does not say.** `AGENTS.md` per repo, rule files that apply to
   certain paths, and lessons added after stories; in a workspace, the product picture in the home repo.
   Short on purpose: the agent finds the code by searching. Full detail: [CONTEXT-CREATION.md](CONTEXT-CREATION.md).
4. **Scripts are the referee.** `context-tools.cjs` checks context against the code (broken references, size,
   staleness), runs in a hook after each edit, at commit, and in the pull request check. It uses no AI.

## 4. Where the kit lives

**One repo:** everything is inside that repo.

**Product workspace (several repos):** a **home repo** holds the agents, skills, hook, context tool and the team
settings. Each code repo holds only its own `AGENTS.md`, rule files and lessons. The person opens the workspace
file (VS Code) or starts the tool from the home repo, so every repo's code is visible in one chat.

```mermaid
flowchart LR
  subgraph Home["home repo (kit + settings)"]
    HA["agents, skills, hook"]
    HT[".ai-kit/context-tools.cjs"]
    HW[".ai-kit/workflow.json<br/>conventions.json"]
    HM["AGENTS.md: product rules,<br/>how repos fit together"]
  end
  subgraph R1["service repo"]
    A1["AGENTS.md"]
    L1["rule files, lessons"]
  end
  subgraph R2["UI repo"]
    A2["AGENTS.md"]
    L2["rule files, lessons"]
  end
  Home --- R1
  Home --- R2
```

**Folders per tool** (the installer writes the right ones for `--tool copilot|claude|codex|all`):

| Tool | Skills | Agents | Hook | Context file it reads |
| --- | --- | --- | --- | --- |
| GitHub Copilot (VS Code, CLI, cloud agent) | `.github/skills/` | `.github/agents/*.agent.md` | `.github/hooks/ai-context.json` | `AGENTS.md`, `.github/instructions/` |
| Claude Code | `.claude/skills/` | `.claude/agents/*.md` | `.claude/settings.json` | `CLAUDE.md` (contains `@AGENTS.md`), `.claude/rules/` |
| OpenAI Codex | `.agents/skills/` | none: each agent is installed as a skill of the same name | none | `AGENTS.md`, nested `AGENTS.md` |

User-level copies (`~/.copilot/skills`, `~/.claude/skills`, `~/.agents/skills`) also work for skills. If the
organisation turns on Copilot's plugin-only policy, workspace agents and skills are blocked and the kit has to be
packaged as a plugin: that packaging is not part of 4.0.

## 5. Install

```bash
git clone https://github.com/Omkar2910/brownfield-ai-context.git
cd brownfield-ai-context && git checkout ctx/4.0

# One repo
node kit/install.mjs ../my-repo --tool copilot          # or claude, codex, all, or a list: copilot,claude

# Product workspace
node kit/install.mjs ../my-home --create-workspace --tool copilot,claude
node kit/install.mjs ../my-service --workspace ../my-home
node kit/install.mjs ../my-ui --workspace ../my-home

# Upgrade (from 3.x or the 4.0 alpha)
node kit/install.mjs ../my-repo --upgrade --dry-run      # see what changes
node kit/install.mjs ../my-repo --upgrade

# Add an extra (section 11)
node kit/install.mjs ../my-repo --with ctx-plan-reviewer,ctx-external
```

Or let the setup planner work out the commands: `node kit/setup.mjs` (it scans the folder, asks a few questions
and runs the installer).

Or let an agent do it: put the `kit/` folder next to the repos (the folder on its own is enough; a whole copy of
this repository works too), open the `kit/` folder in your coding agent and say "set up the kit". The kit folder
has its own setup agent, found with no extra step:

| Agent | What it finds in the kit folder | How you start it |
| --- | --- | --- |
| GitHub Copilot (VS Code) | `.github/agents/ctx-setup.agent.md`, `AGENTS.md` | pick the `ctx-setup` agent, or say "set up the kit" |
| Claude Code | `.claude/skills/ctx-setup/`, `CLAUDE.md` (imports `AGENTS.md`) | `/ctx-setup`, or say "set up the kit" |
| OpenAI Codex | `.agents/skills/ctx-setup/`, `AGENTS.md` | `$ctx-setup`, or say "set up the kit" |

All three follow `SETUP-AGENT.md` and run `setup.mjs` in the kit folder, which scans the folder that holds the
kit folder (or, in a whole copy of this repository, the folder that holds the repository). These files serve
only the kit folder; the installer never copies them into repos. The setup writes to the repos next
to the kit folder, so the agent may ask for approval before it runs a command. After the install, the same guide
is the `/ctx-setup` skill in every repo.

After installing:
1. Check it is wired up: `node .ai-kit/context-tools.cjs doctor`. In VS Code run "Chat: Open Customizations";
   in Claude Code run `/agents` and `/hooks`. You should see the six `ctx-` agents.
2. Create the context: ask `ctx-context` "create the context". It writes `AGENTS.md` from the
   code and asks the people who know the code five questions. Review it and commit it. In a workspace, then run
   `/ctx-product` in the home repo. See [CONTEXT-CREATION.md](CONTEXT-CREATION.md).
3. Set the team's choices in `.ai-kit/workflow.json` (section 9), especially `sensitivePaths` and
   `security.commands`.
4. Run a story: pick the `ctx-dev` agent and say "start story <id>" (or type `/ctx-story <id>`).

`workflow.json`, `conventions.json` and `readiness.json` belong to the team: `--upgrade` never overwrites them.
A team on the alpha keeps `"review": "auto"`, which 4.0 reads as `sensitive`.

## 6. How a story runs

```mermaid
flowchart TD
  A["1. Read and locate<br/>work item, AGENTS.md;<br/>vague words: term map + find;<br/>pages-for before editing"] --> X{"more than one repo?<br/>design linked?"}
  X -->|repos, and you asked| RS["ctx-researcher per repo<br/>(parallel)"]
  X -->|design| UM["ctx-ui-mapper per screen"]
  X -->|no| B
  RS --> B
  UM --> B
  B["2. Uncertainty ledger<br/>impact: high / medium / low<br/>kind: sensitive or not"] --> Q["3. Ask what changes the plan<br/>high and sensitive: ask, up to 5 per round<br/>medium: stated assumption"]
  Q --> PL["4. Plan in the chat<br/>5 to 10 lines"]
  PL --> S{"sensitive?<br/>(planStop)"}
  S -->|yes| STOP1(["Person says yes"])
  S -->|no| BU
  STOP1 --> BU["5. Build<br/>branch, tests first, related tests"]
  BU --> RV{"6. sensitive?<br/>(review)"}
  RV -->|security kinds| SE["ctx-security<br/>one fresh review"]
  RV -->|money, data, contract| RE["ctx-reviewer<br/>one fresh review"]
  RV -->|plain story| FI
  SE --> FX["One fix pass:<br/>Blockers and Should-fix"]
  RE --> FX
  FX --> FI["7. Finish<br/>full tests, PR text,<br/>up to 3 lessons"]
  FI --> STOP2(["Person commits, pushes,<br/>opens the PR"])
```

Step by step (the full text is `ctx-story/SKILL.md`):

1. **Read.** The work item from a connected Azure DevOps, Jira or GitHub tool, or pasted. Restated in 2 to 4
   lines with numbered acceptance checks (AC1, AC2...). Then `AGENTS.md` (already in the chat): the agent opens
   the file of each "Where to look" line the story matches, and no other (section 6b). Then the code.
   - **Locate** (since beta.4): when the work item's words do not name the code ("borrower", "EMI", "the numbers
     look off"), it opens the term map `AGENTS.md` points to and runs `context-tools find <words>`, which ranks
     where those words live (term map first, then screen text, routes, endpoints, templates). Two competing screens
     become a question for you. Before editing, `context-tools pages-for <files>` lists the context lines about
     those files. Both are plain scripts: no AI, no tokens, a dozen lines of output. Skipped when the work item
     already names the class, endpoint or table.
   - It stops reading once it can name the files to change, the tests to add, and who else uses what it changes.
   - **Proof:** every `find` and `pages-for` call is logged to `.git/ai-kit/lookups.jsonl` (`context-tools
     lookups` prints it, with which tool called); `find --explain` shows how each hit was scored.
   - **Several repos:** ctx-dev reads each other repo itself (its `AGENTS.md`, then search). One `ctx-researcher`
     per other repo, in parallel, each returning a 40-line brief, only when you say "research the other repos"
     or `research` is `parallel`.
   - **Design linked:** one `ctx-ui-mapper` per screen, returning a UI spec with gaps.
2. **Uncertainty ledger.** A private list of unknowns, each with an impact (high: changes files, data or
   behaviour; medium: a detail the person can correct; low: any choice works) and whether it is a **sensitive
   kind**: permissions and roles, data and migrations, API or event contracts, money and amounts, personal data.
   What the code can answer is answered from the code, with the place it came from.
3. **Ask what changes the plan.** High-impact and sensitive items are always asked, up to 5 per round, with as
   many rounds as needed (no fixed cap). Medium items become assumptions, stated in the plan. Low items are
   decided. Pop-ups (VS Code, Claude Code question tools) or one numbered list, by `questions`.
4. **Plan in the chat.** What changes, the tests, which acceptance check each covers, the assumptions, the
   branch and pull request name (from `conventions.json`). It waits for a yes only when the story is sensitive,
   touches a `sensitivePaths` file or more than one repo (`planStop: sensitive`); otherwise it says "Starting now;
   stop me if this is wrong". With `openspec: on` the plan is written as an OpenSpec change.
5. **Build.** Branch from the base branch; a failing test first where the code has a test seam (for a bug, a test
   that reproduces it); related tests while building, the full suite once at the end. Requests that arrive
   mid-story are sorted aloud: fits the plan, changes the plan, or other work.
6. **One fresh review, sensitive stories only.** Section 7.
7. **Finish.** The pull request text (work item link, what changed and why, each acceptance check with its test,
   the assumptions, review findings and what was done), then up to three lessons from corrections the person
   made, each kept only if the person says keep. The person commits, pushes and opens the pull request.

**The two stops:** the plan (sensitive stories only) and the end (the person owns commit, push and pull request).

## 6b. How the agent knows what to read

For a step-by-step, interactive version, open [how-the-agent-knows-what-to-read.html](how-the-agent-knows-what-to-read.html) in a browser.

Every context file has a **route**: a rule that tells the agent to open it, written down before any story
starts. Nothing is opened "to be safe", and nothing relies on the agent guessing. There are five routes:

| Route | Who follows it | Files it opens |
| --- | --- | --- |
| **Every chat** | the AI tool, by itself | `AGENTS.md` (and `CLAUDE.md`, which holds `@AGENTS.md`). The only always-on cost, kept under 100 lines. |
| **By file path** | the AI tool, by itself | rule files (`.github/instructions/*.instructions.md` with `applyTo`, `.claude/rules/*.md` with `paths`), nested `AGENTS.md`: only when the agent works on matching files. |
| **Story step** | the agent, because `ctx-story` says so | `workflow.json` at the start; the term map (`glossary.md`) in Locate when the words do not name the code; `health.md` for "fix health item H-3"; `conventions.json` through a script at the end. |
| **"Where to look" line** | the agent, matching the story to the line | one line per page in `AGENTS.md`, worded by the task that needs it: "Login, tokens, permissions, roles: `context/platform/auth.md`", "Changing tables, queries or migrations: `docs/context/data.md`", "Export a report (reports-mfe → report-service): `context/flows/export-report.md`". The agent opens the file of every line the story matches, and no other. |
| **Link from a page** | the agent, reading a page it was routed to | a flow step links the repo page that does that step; `data.md` links one table page; a pack's `README.md` links its files. |

Two lookups back the routes up. **`find <words>`** for stories whose words match no line (it searches the term
map first and follows the code names on the row it hits). **`pages-for <files>`**, run before an edit, goes the
other way: from the file to every line about it, in this repo and in the home repo (by anchor, by class or file
name, or by an endpoint the file maps).

**Why a "Where to look" line and not one big index.** The common alternative is a docs index that lists every
file by what it contains. The lines here are the same index, with three differences: each line names a *task*
(what a story says) rather than a file's topic, so the story matches the line; the index is in `AGENTS.md`, so it
costs nothing extra to find; and a script checks it (below). VS Code's instruction files with a `description`, Claude Code
skills and Cursor's "agent requested" rules route by description the same way, but each only in its own tool; the
`AGENTS.md` lines work in every tool.

**Checked, not hoped for.** `context-tools routes` prints every context file with the route that reaches it and
the line that says when. `check` (commit and pull request) warns about any page in `docs/context/` or `context/`
that nothing points to, and `doctor` summarises it. `ctx-create`, `ctx-deep` and `ctx-product` add the line for
every page they write; `ctx-learn` sharpens a line when an agent missed a page. The agent writes "Context read:"
in its plan and "Context impact:" in the pull request, so a person sees what it opened and which page the change
makes out of date.

**Measured, not assumed.** Every page an agent opens is logged in `.git/ai-kit/reads.jsonl` (Copilot through its
hook; Claude Code since beta.7, through a `Read` matcher). `context-tools usage` lists the pages by how many chats
opened them and the pages never opened: candidates to reword, merge or delete. `lookups` lists every `find` and
`pages-for` call.

**A product workspace, step by step** (story: "only users with the export permission can export the report"):
the home `AGENTS.md` is in the chat; `workflow.json` says permissions are sensitive; the line for permissions
opens `context/platform/auth.md` only (errors, config and micro-frontend pages stay closed); the system map shows
which repos take part; the flow line opens `context/flows/export-report.md`; its steps 2 and 3 link the service's
export page; `contracts/report-service/` gives the 403; `pages-for` on the controller lists the flow step that
names its endpoint. Each file opened has a stated reason; the rest stay closed.

## 7. The review rule

At most one review per story, by an agent that never saw the chat.

| `review` setting | Plain story | Sensitive story |
| --- | --- | --- |
| `sensitive` (default) | no review | one review, agent chosen below |
| `always` | `ctx-reviewer` | one review, agent chosen below |
| `off` | no review | no review |

**You can always ask for a review yourself**, on any story and with any setting:
- in the story chat, tell ctx-dev "review this" (or "security review this"): it runs the right reviewer with the
  same brief;
- in a fresh chat, pick the `ctx-reviewer` or `ctx-security` agent and name a branch or pull request, for example
  "review branch feature/123 against story 123".

The setting only decides when ctx-dev runs a review without being asked.

**Keep the review fresh.** A review is useful because the reviewer has not seen the chat. Saying "review this" to
ctx-dev runs the reviewer as a **subagent** with only the brief (VS Code and Claude Code), so it starts fresh.
Switching the chat's agent picker to `ctx-reviewer` in the same chat does not: it carries on in the same session
and sees the whole conversation. To pick the reviewer yourself, open a **new chat**. In a tool without subagents
(for example Codex), ctx-dev tells you to open a new chat for it.

| The story is | Reviewed by |
| --- | --- |
| a security fix, or touches authentication, permissions or roles, secrets, personal data, or a `sensitivePaths` file | `ctx-security` |
| money and amounts, data and migrations, or an API or event contract | `ctx-reviewer` |

**The brief** the reviewer gets: the work item and acceptance checks, the repo and base branch, the plan, the
answers and assumptions, and the list of changed files. Not the chat and not the builder's reasoning, so it judges
the code on its own. With the plan it knows the intent and does not raise "was this meant?" questions that the
answers already settled.

**One fix pass:** every Blocker and every Should-fix goes back to ctx-dev once. A Should-fix may be skipped only
with a one-line reason in the pull request text. Questions go to the person. The review does not run again unless
the person asks. No agent ever writes "approved": approval is a person's.

**What this costs and what it misses:** a fresh review is a second agent reading the change, so it adds close to
a second story's worth of tokens. Reviewing only sensitive changes keeps that cost where a mistake is expensive; a
plain story can then reach the pull request with a should-fix a review would have caught. Teams that want every
story reviewed set `review: always`.

## 8. The agents

| Agent | Runs when | Input | Returns | Can change files | Tools |
| --- | --- | --- | --- | --- | --- |
| **ctx-dev** | the person starts a story or bug | the work item | the change, the PR text | yes (code and tests) | all |
| **ctx-researcher** | you ask ("research the other repos"), or `research: parallel` | brief + the repo + the expected contract | 40-line brief | no | read, search, execute |
| **ctx-ui-mapper** | the work item links a design | design source + acceptance checks | 60-line UI spec with gaps | no | read, search |
| **ctx-reviewer** | sensitive story: money, data, contract; every refactor or upgrade story; every story with `review: always`; or on demand ("review this", or picked in a fresh chat) | review brief | findings table | no | read, search, execute |
| **ctx-security** | sensitive story: security kinds; or on demand | review brief, or a branch, folder or scanner report | findings table | only an approved scanner fix | read, search, execute |
| **ctx-context** | all context work from a plain request: create, health check, in-depth pages, diagrams, product pages, lessons, audit, prune; picks the skill itself | a plain request | context edits, What changed block | context files only (enforced by the `guard` hook) | read, search, edit, execute |

**ctx-dev** (`agents/ctx-dev.agent.md`) is the lead. It holds the conversation, does the building, and decides
when a helper runs (the trigger table lives in this file). It hands helpers a brief, never its chat, and relays
their questions. In a tool with no subagents it tells the person to run the helper in a new chat with the same
brief. It never pushes, merges, approves or edits work items. With no person in the chat (a cloud agent) it
takes the recommended answer to each question, lists the assumptions in the pull request, and stops before
building a sensitive story.

**ctx-researcher** reads one other repo for one story: entry points, the 3 to 8 files that would change, the
tests, and the contract as it stands today (path, fields, error codes, quoted with file and line). It cannot ask
the person; its questions go back to ctx-dev.

**ctx-ui-mapper** reads one screen's design from a design tool's MCP server, an HTML export or an image, and maps
each element to the repo's own components, tokens, text keys and API fields. Anything with no match is listed as a
gap, never invented. It works with any design tool; nothing in it is tied to one vendor.

**ctx-reviewer** checks the change against the acceptance checks, `AGENTS.md` and rule files, the neighbouring
code's patterns, data and contracts, and runs the team's `security.commands`. Because it is the only review a
money, data or contract story gets, it also walks a security list (permission checks, input validation, secrets,
personal data) plus money checks (rounding, currency, balancing totals, repeat-safe posting) and data checks
(migration safe to rerun, rollback).

**ctx-security** runs the team's own scanners (`security.commands`, with `{files}` replaced by the changed files),
checks the change against the organisation's security framework (`security.framework`, else `SECURITY.md`), and
walks a short OWASP list. In a story it also confirms each acceptance check is met and tested. On demand it
reviews a branch or folder, or sorts a scanner report (SARIF, JSON or pasted) into real, false positive or needs
a person; the fixing is then a story for ctx-dev. A scanner's `fix` command runs only after the person says yes.

**ctx-context** is the one agent for all context work. The person asks in plain words ("create the context",
"health check", "deep context for data", "draw the repayment flow") and it picks the skill: `ctx-create`,
`ctx-health` (optional, never blocks anything), `ctx-deep`, `ctx-product`, `ctx-learn`. If a needed extra is not
installed it says so and gives the install command. It also audits the context (labels lines
as broken, stale, duplicated, findable by search, too broad, or fine) and prunes it. It may edit only context
files; a hook refuses anything else.

Both review agents use one report format:
`| # | Severity | Where | Finding | Source | Suggested change |` with Blocker, Should fix, Question, Note.

## 9. The skills

| Skill | Used by | What it does |
| --- | --- | --- |
| **ctx-story** | ctx-dev, or `/ctx-story` in any chat | the story flow in section 6; refactor and upgrade stories add the rules in `references/refactor.md` |
| **ctx-create** | ctx-context, or `/ctx-create` | writes or prunes `AGENTS.md`: commands seen in build files, layout, rules that are not obvious, traps, sensitive areas; under 100 lines; asks the people who know the code |
| **ctx-deep** | ctx-context, or `/ctx-deep` | in-depth pages in `docs/context/` (architecture, domain rules, data, API, security, screens, ...), from a menu: recommended for the next stories, all, pick, or none. Installed by default, written only on request; agents open a page only when a task needs it |
| **ctx-learn** | ctx-dev at the end of a story, ctx-context | turns a correction or review finding into one rule line with its reason and the code it names, in `AGENTS.md`, a rule file, or a nested `AGENTS.md` (Codex) |
| **ctx-health** | ctx-context, `ctx-create` (quick), or `/ctx-health` | optional read-only check of existing code: hotspots, competing patterns, untested areas, old versions; findings doc, backlog, and "do not copy" lines only for patterns a person confirms ([LEGACY-CODE.md](LEGACY-CODE.md)) |
| **ctx-setup** | the person, `/ctx-setup` | install, add a repo or a tool, upgrade, check it works |

## 10. Settings: `.ai-kit/workflow.json`

| Key | Default | Values and meaning |
| --- | --- | --- |
| `questions` | `popup` | `popup`: one question per prompt with options; `list`: one numbered message. No cap either way |
| `planStop` | `sensitive` | when the plan waits for a yes: `sensitive`, `always`, `never` |
| `sensitivePaths` | `[]` | globs where every change waits for a yes and gets the `ctx-security` review, for example `**/security/**`, `**/db/migration/**` |
| `review` | `sensitive` | `sensitive`, `always`, `off` (section 7) |
| `research` | `ask` | `ask` (ctx-dev reads other repos itself; researcher on request), `parallel` (one researcher per other repo) |
| `findLocale` | `en` | the source language whose screen text `find` searches (other locale files in the same folder are skipped) |
| `openspec` | `off` | `on`: the plan is written as an OpenSpec change in repos that have `openspec/` |
| `baseBranch` | empty | the branch work starts from; empty means ask once |
| `learning` | `{ mode: propose, maxPerStory: 3 }` | `off` or `propose` |
| `security.commands` | `[]` | the team's scanners: `{ "name", "run": "<command with {files}>", "fix": "<optional, with {file}>" }` |
| `security.framework` | empty | a file or folder with the organisation's security rules |
| `health.depth`, `health.commands` | empty, `[]` | the optional health check: `none`, `quick`, `full`; the team's own quality tools |
| `legacyPaths` | `[]` | frozen or legacy areas, written only when a person names them |
| `modernize.tools`, `modernize.maxFiles` | `[]`, 15 | engines for refactor and upgrade stories (for example OpenRewrite, `ng update`); the most files per refactor step |
| `diagrams` | `none` | Mermaid diagrams in product and in-depth pages: `none`, `key`, `all` |

`conventions.json` holds branch and pull request names per work type (feature, bugfix, hotfix, maint), read with
`context-tools conventions name --type <type> --id <id> --summary "<what>"`.

## 11. Files a default install adds (one repo, Copilot)

| Path | What it is |
| --- | --- |
| `.github/agents/ctx-*.agent.md` (6) | the agents in section 8 |
| `.github/skills/ctx-{story,create,deep,learn,health,setup}/` | the skills in section 9 (`ctx-story/references/openspec.md` for OpenSpec mode, `ctx-story/references/refactor.md` for refactor and upgrade stories, `ctx-create/references/` for prune checklist and templates) |
| `.github/hooks/ai-context.json` | the post-edit hook: after the agent edits a file, it names any context line about that file, so the agent can keep it true |
| `.ai-kit/context-tools.cjs` | the context script (no dependencies, no network). Main commands: `find` (with `--explain`), `pages-for`, `routes`, `usage`, `lookups`, `check`, `doctor`, `status`, `next`, `conventions`, `ci` |
| `.ai-kit/workflow.json`, `conventions.json` | team settings (section 10) |
| `.githooks/pre-commit` + `git config core.hooksPath .githooks` | runs `context-tools check --staged` at commit: a broken reference in context fails the commit |
| pull request check (with `--ci github` or `--ci azure`) | runs `context-tools ci` on each pull request |
| `.ai-kit/legacy-patterns.json` | not installed: written by the health check only if the team wants the commit-time guard |
| `AGENTS.md` | written later by ctx-create, not by the installer |

**Extras** (`--with <name>` or `--with all`, from `kit/optional/`, recorded in `.ai-kit/kit.json` and kept on
upgrade): `ctx-plan-reviewer` (a fresh review of the plan before
building), `ctx-external` (context packs for services the team calls but does not own), `ctx-assess` (readiness
score), `ctx-onboard`, `ctx-update`, and the 3.x story skills (`ctx-story-start`, `ctx-grill`, `ctx-bug-start`,
`ctx-story-finish`, `ctx-pr-review`) for teams that want story packs and plan files.

## 12. Common situations

- **A security fix, or a scanner finding:** start it as a story with ctx-dev ("start story 5120", paste the
  finding). It is a sensitive story, so the plan waits for a yes and `ctx-security` reviews the result, running
  the team's scanners again on the changed files. To triage a whole scanner report first, ask ctx-security
  directly and give it the report.
- **A story across a service and a UI:** open the workspace. ctx-dev reads the other repo itself (say "research the other repos" for a parallel researcher); the
  plan waits for a yes because more than one repo changes.
- **A screen with a design:** put the design link or export in the work item; ctx-ui-mapper's gaps become
  questions.
- **Codex:** there are no custom agents, so each agent is a skill. ctx-dev runs the flow in one chat; when a
  review is due it asks the person to open a new chat and run `ctx-reviewer` or `ctx-security` with the brief.
- **A cloud agent with nobody in the chat:** recommended answers, assumptions listed, and no building of a
  sensitive story without a person.
- **Fixing or modernising legacy code:** not a separate agent in 4.0. Today it runs as ordinary stories (one per
  fix or upgrade) through ctx-dev. The optional `ctx-health` skill produces the ranked backlog those stories
  come from.

## 13. Measuring it in your team

The kit records what it does, so a team can judge it on its own stories:

- **Is every page reachable?** `context-tools routes` and `doctor`.
- **Which pages do agents open, and which never?** `context-tools usage` (from the read log).
- **How was vague wording resolved?** `context-tools lookups` and `find --explain`.
- **What did a story read and change?** "Context read" in the plan, "Context impact" in the pull request.
- **With or without the kit:** run the same few stories both ways and compare the questions asked, review
  findings, rework and tokens.

Known limits of this beta: the one-review rule and fix pass, ctx-dev as an agent file, and ctx-researcher and
ctx-ui-mapper have had little use so far; Copilot behaviour under an organisation's own policies and Windows
should be checked by each team before wide rollout.
