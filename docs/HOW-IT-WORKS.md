# ctx kit 4.0: design and how it works

Version 4.0.0-beta.2 (16 December 2026). This page is the reference for what kit 4.0 installs, how a story runs,
and what each agent, skill and file does. How the context is created (the files, the questions, the levels) is in
[CONTEXT-CREATION.md](CONTEXT-CREATION.md).

## 1. In one paragraph

A developer talks to one agent, **ctx-dev**, and says "start story 4812". ctx-dev follows the **ctx-story**
procedure in one chat: it reads the work item and the code, keeps a private list of what it still does not know,
asks the person only what would change the result, shows a short plan, builds with tests first, and drafts the
pull request text. Five named helper agents exist, but each runs **only when the story needs it**: a researcher
per extra repo, a UI mapper when a design is linked, and **at most one fresh review**, only for a sensitive
change. The context the agents read is short: one `AGENTS.md` per repo (under 100 lines) plus lessons added after
stories. Everything else from 3.x is an opt-in extra.

## 2. What changed from 3.1 and from the 4.0 alpha

| Area | 3.1 | 4.0 alpha (thin) | 4.0 beta (this) |
| --- | --- | --- | --- |
| Agents installed | 6 | 2 (reviewer, security) | **6**: ctx-dev, ctx-context, ctx-researcher, ctx-ui-mapper, ctx-reviewer, ctx-security |
| When helpers run | at fixed steps of every story | review on most stories | **only on a trigger** (table in section 6) |
| Fresh reviews per story | 2 (plan + completion) | 1 to 2 (reviewer, plus security on sensitive) | **0 or 1**: none on plain stories; one on sensitive stories |
| Review findings | blockers fixed | blockers fixed, should-fix shown | **Blockers and Should-fix go back to the builder once** |
| Stops for the person | 2 (plan, finish) | plan stop only if sensitive | same as alpha |
| Questions | budget 5/2/0 by size | uncertainty ledger, no cap | same as alpha |
| Story files | story pack, plan file | none: all in the chat | same as alpha |
| Context | AGENTS.md + deep pages + code map lookups | AGENTS.md + lessons | same; deep pages are an extra |
| Hooks | session start, post edit, stop | post edit only | same as alpha |
| Plan reviewer | merged into reviewer | optional | optional |

Why: the 15 December test (ten stories on Apache Fineract and Mifos web-app, scored by the upstream project's own
hidden tests) showed the thin flow scoring 107/114 against 97 and 96 for a plain agent, and that fresh reviews were
42% of all tokens (1.39M of 3.35M) while finding no blockers. Replaying the reviews under this beta's rule keeps the
sensitive ones (0.69M) and drops the rest.

## 3. Architecture

```mermaid
flowchart TB
  P([Developer]) -->|"start story 4812"| DEV
  subgraph Agents["Agents (installed by default)"]
    DEV["ctx-dev<br/>lead, one chat<br/>runs ctx-story"]
    RES["ctx-researcher<br/>one per extra repo<br/>read-only"]
    UI["ctx-ui-mapper<br/>design to components<br/>read-only"]
    REV["ctx-reviewer<br/>fresh review:<br/>money, data, contracts"]
    SEC["ctx-security<br/>fresh review:<br/>auth, secrets, personal data"]
    CTX["ctx-context<br/>keeps AGENTS.md<br/>and lessons"]
  end
  DEV -.->|"story touches more than one repo"| RES
  DEV -.->|"work item links a design"| UI
  DEV -.->|"sensitive: money, data, contract"| REV
  DEV -.->|"sensitive: security kinds"| SEC
  DEV -.->|"lessons the person kept"| CTX
  subgraph Skills["Skills (procedures)"]
    S1[ctx-story] --- S2[ctx-create] --- S3[ctx-learn] --- S4[ctx-setup]
  end
  DEV --> S1
  CTX --> S2
  CTX --> S3
  subgraph Context["Context in each repo"]
    A["AGENTS.md (under 100 lines)"]
    R["rule files: .github/instructions, .claude/rules"]
  end
  subgraph Settings["Team settings (.ai-kit/)"]
    W["workflow.json"]
    C["conventions.json"]
  end
  subgraph Tools["Scripts (no AI, no tokens)"]
    T["context-tools.cjs"]
    H["post-edit hook"]
    G["git pre-commit check"]
    CI["pull request check (optional)"]
  end
  DEV --> A
  DEV --> W
  H --> T
  G --> T
  CI --> T
  SEC -->|"security.commands"| SC[["team's own scanners"]]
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
node kit/install.mjs ../my-repo --with ctx-deep,ctx-plan-reviewer
```

Or let the setup planner work out the commands: `node kit/setup.mjs` (it scans the folder, asks a few questions
and runs the installer), or ask the agent `/ctx-setup`.

After installing:
1. Check it is wired up: `node .ai-kit/context-tools.cjs doctor`. In VS Code run "Chat: Open Customizations";
   in Claude Code run `/agents` and `/hooks`. You should see the six `ctx-` agents.
2. Create the context: ask `ctx-context` to create it (or type `/ctx-create`). It writes `AGENTS.md` from the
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
  A["1. Read<br/>work item, AGENTS.md, the code"] --> X{"more than one repo?<br/>design linked?"}
  X -->|repos| RS["ctx-researcher per repo<br/>(parallel)"]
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
   lines with numbered acceptance checks (AC1, AC2...). Then `AGENTS.md`, then the code, searching by the work
   item's names, screen text, endpoint or table. It stops reading once it can name the files to change, the tests
   to add, and who else uses what it changes.
   - **Several repos:** one `ctx-researcher` per other repo, in parallel, each returning a 40-line brief.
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

## 7. The review rule

At most one review per story, by an agent that never saw the chat.

| `review` setting | Plain story | Sensitive story |
| --- | --- | --- |
| `sensitive` (default) | no review | one review, agent chosen below |
| `always` | `ctx-reviewer` | one review, agent chosen below |
| `off` | no review | no review (unless the person asks) |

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

**What this costs and what it misses** (replayed on the 15 December runs): review tokens fall from 1.39M to 0.69M;
the median story cost with reviews falls from 2.68x to 2.12x a plain agent. The replay would have skipped one
should-fix on a plain bug story (S5). Teams that want every story reviewed set `review: always`.

## 8. The agents

| Agent | Runs when | Input | Returns | Can change files | Tools |
| --- | --- | --- | --- | --- | --- |
| **ctx-dev** | the person starts a story or bug | the work item | the change, the PR text | yes (code and tests) | all |
| **ctx-researcher** | the story touches more than one repo | brief + the repo + the expected contract | 40-line brief | no | read, search, execute |
| **ctx-ui-mapper** | the work item links a design | design source + acceptance checks | 60-line UI spec with gaps | no | read, search |
| **ctx-reviewer** | sensitive story: money, data, contract (or every story with `review: always`) | review brief | findings table | no | read, search, execute |
| **ctx-security** | sensitive story: security kinds; or on demand | review brief, or a branch, folder or scanner report | findings table | only an approved scanner fix | read, search, execute |
| **ctx-context** | context setup, approved lessons, audit, prune | a mode | context edits, What changed block | context files only (enforced by the `guard` hook) | read, search, edit, execute |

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

**ctx-context** creates the context (`ctx-create`), adds approved lessons (`ctx-learn`), audits it (labels lines
as broken, stale, duplicated, findable by search, too broad, or fine) and prunes it. It may edit only context
files; a hook refuses anything else.

Both review agents use one report format:
`| # | Severity | Where | Finding | Source | Suggested change |` with Blocker, Should fix, Question, Note.

## 9. The skills

| Skill | Used by | What it does |
| --- | --- | --- |
| **ctx-story** | ctx-dev, or `/ctx-story` in any chat | the 7-step story flow in section 6 |
| **ctx-create** | ctx-context, or `/ctx-create` | writes or prunes `AGENTS.md`: commands seen in build files, layout, rules that are not obvious, traps, sensitive areas; under 100 lines; asks the people who know the code |
| **ctx-learn** | ctx-dev at the end of a story, ctx-context | turns a correction or review finding into one rule line with its reason and the code it names, in `AGENTS.md`, a rule file, or a nested `AGENTS.md` (Codex) |
| **ctx-setup** | the person, `/ctx-setup` | install, add a repo or a tool, upgrade, check it works |

## 10. Settings: `.ai-kit/workflow.json`

| Key | Default | Values and meaning |
| --- | --- | --- |
| `questions` | `popup` | `popup`: one question per prompt with options; `list`: one numbered message. No cap either way |
| `planStop` | `sensitive` | when the plan waits for a yes: `sensitive`, `always`, `never` |
| `sensitivePaths` | `[]` | globs where every change waits for a yes and gets the `ctx-security` review, for example `**/security/**`, `**/db/migration/**` |
| `review` | `sensitive` | `sensitive`, `always`, `off` (section 7) |
| `openspec` | `off` | `on`: the plan is written as an OpenSpec change in repos that have `openspec/` |
| `baseBranch` | empty | the branch work starts from; empty means ask once |
| `learning` | `{ mode: propose, maxPerStory: 3 }` | `off` or `propose` |
| `security.commands` | `[]` | the team's scanners: `{ "name", "run": "<command with {files}>", "fix": "<optional, with {file}>" }` |
| `security.framework` | empty | a file or folder with the organisation's security rules |

`conventions.json` holds branch and pull request names per work type (feature, bugfix, hotfix, maint), read with
`context-tools conventions name --type <type> --id <id> --summary "<what>"`.

## 11. Files a default install adds (one repo, Copilot)

| Path | What it is |
| --- | --- |
| `.github/agents/ctx-*.agent.md` (6) | the agents in section 8 |
| `.github/skills/ctx-{story,create,learn,setup}/` | the skills in section 9 (`ctx-story/references/openspec.md` for OpenSpec mode, `ctx-create/references/` for prune checklist and templates) |
| `.github/hooks/ai-context.json` | the post-edit hook: after the agent edits a file, it names any context line about that file, so the agent can keep it true |
| `.ai-kit/context-tools.cjs` | the context script (no dependencies, no network). Main commands: `check`, `doctor`, `status`, `next`, `conventions`, `ci` |
| `.ai-kit/workflow.json`, `conventions.json` | team settings (section 10) |
| `.githooks/pre-commit` + `git config core.hooksPath .githooks` | runs `context-tools check --staged` at commit: a broken reference in context fails the commit |
| pull request check (with `--ci github` or `--ci azure`) | runs `context-tools ci` on each pull request |
| `AGENTS.md` | written later by ctx-create, not by the installer |

**Extras** (`--with <name>` or `--with all`, from `kit/optional/`, recorded in `.ai-kit/kit.json` and kept on
upgrade): `ctx-deep` (in-depth context pages per area), `ctx-plan-reviewer` (a fresh review of the plan before
building), `ctx-external` (context packs for services the team calls but does not own), `ctx-assess` (readiness
score), `ctx-onboard`, `ctx-update`, and the 3.x story skills (`ctx-story-start`, `ctx-grill`, `ctx-bug-start`,
`ctx-story-finish`, `ctx-pr-review`) for teams that want story packs and plan files.

## 12. Common situations

- **A security fix, or a scanner finding:** start it as a story with ctx-dev ("start story 5120", paste the
  finding). It is a sensitive story, so the plan waits for a yes and `ctx-security` reviews the result, running
  the team's scanners again on the changed files. To triage a whole scanner report first, ask ctx-security
  directly and give it the report.
- **A story across a service and a UI:** open the workspace. ctx-dev runs a researcher for the other repo; the
  plan waits for a yes because more than one repo changes.
- **A screen with a design:** put the design link or export in the work item; ctx-ui-mapper's gaps become
  questions.
- **Codex:** there are no custom agents, so each agent is a skill. ctx-dev runs the flow in one chat; when a
  review is due it asks the person to open a new chat and run `ctx-reviewer` or `ctx-security` with the brief.
- **A cloud agent with nobody in the chat:** recommended answers, assumptions listed, and no building of a
  sensitive story without a person.
- **Fixing or modernising legacy code:** not a separate agent in 4.0. Today it runs as ordinary stories (one per
  fix or upgrade) through ctx-dev. A read-only audit skill that produces a ranked backlog was proposed on
  16 December and is not built.

## 13. Evidence and what is not yet tested

Tested on 15 December 2026 (Apache Fineract and Mifos web-app, ten stories, all roles on Opus, hidden upstream
tests as the score): the ctx-story flow with fresh reviews. Report: "Thin ctx kit 4.0: test results".

| | Thin flow | Plain agent run 1 | Plain agent run 2 |
| --- | --- | --- | --- |
| Hidden tests passed | 107/114 | 97/114 | 96/114 |
| Median tokens vs plain | 1.36x building, 2.68x with reviews | 1x | 1x |

Not yet tested in 4.0: the one-review rule and fix pass on real runs (only replayed), ctx-dev as an agent file
rather than the skill in a plain chat, ctx-researcher and ctx-ui-mapper (tested in 3.0 only), ctx-create on these
repos, a real Copilot run under the organisation's policies, and Windows. The recommended next test reruns the
five harder stories (about 2M tokens) with this beta.
