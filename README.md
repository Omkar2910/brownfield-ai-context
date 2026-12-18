# ctx kit 4.0

The ctx kit helps coding agents (GitHub Copilot, Claude Code, OpenAI Codex) work on existing codebases the way a
careful developer on the team would. It does three things:

1. **Creates context:** a short, checked `AGENTS.md` per repo with what a new chat cannot learn from the code.
2. **Runs stories:** one agent, `ctx-dev`, takes a story from work item to pull request in one chat.
3. **Handles legacy code (optional):** a health check finds existing problems, stops agents copying old
   patterns, and runs refactors and upgrades as small, test-protected steps.

## The whole kit on one page

The person is asked at the points marked **Q**. Everything else the agents do on their own.

```mermaid
flowchart LR
  A["1. Set up<br/>Q: which repos, which tools,<br/>check existing problems?"] --> B["2. Create context<br/>ctx-context reads the code<br/>Q: 5 questions about rules,<br/>traps, sensitive areas"]
  B --> C["3. Review<br/>a person checks AGENTS.md<br/>and commits it"]
  C --> D["4. Stories<br/>ctx-dev reads, plans, builds<br/>Q: only what changes the plan"]
  D --> E["5. Finish<br/>tests, PR text<br/>Q: keep these lessons?"]
  E -->|lessons improve the context| C
```

```mermaid
flowchart TB
  DEV["ctx-dev<br/>the agent you talk to"]
  DEV -.->|you ask: research the other repos| R[ctx-researcher]
  DEV -.->|work item has a design| U[ctx-ui-mapper]
  DEV -.->|money, data or contract change| V[ctx-reviewer]
  DEV -.->|security change| S[ctx-security]
  DEV -.->|after the story| X["ctx-context<br/>keeps the context"]
  X --> CTX[("AGENTS.md<br/>in each repo")]
  DEV --> CTX
```

ctx-dev does the work. The five helpers run only when a story needs them (dotted lines), each in a fresh context.

## What is in this version (4.0.0-beta.8)

| Part | What it is |
| --- | --- |
| 6 agents | `ctx-dev` (lead), `ctx-context` (context), `ctx-researcher` (other repos, when you ask), `ctx-ui-mapper` (designs), `ctx-reviewer` and `ctx-security` (one fresh review: automatic for a sensitive change, and on any story when you say "review this") |
| 6 skills (procedures the agents follow; also usable as `/ctx-...` commands) | `ctx-create` (context), `ctx-deep` (in-depth pages, only the ones you pick), `ctx-story` (stories, including refactor and upgrade), `ctx-learn` (lessons), `ctx-health` (health check of existing code), `ctx-setup` (install and upgrade) |
| Knowing what to read, no AI | every context file has a route: a task-worded "Where to look" line in `AGENTS.md`, a story step, or a link from a page. `routes` lists them; `check` warns about a page nothing points to; `usage` shows pages agents never open. `find <story words>` ranks where vague wording lives (term map first, then the code it names); `pages-for <files>` lists the context lines about the files to change. `find --explain` shows the scoring; `lookups` lists every lookup an agent made |
| Checks with no AI | a hook after each edit, a check at each commit, an optional pull request check |
| Team settings | `.ai-kit/workflow.json`: questions, when to stop for a yes, reviews, sensitive and legacy areas, refactor tools, diagrams |
| Extras (`--with`) | plan review, external service context, readiness score |

**Changed since 3.1:** stories run in one chat; questions have no fixed limit but only what changes the plan is
asked; at most one fresh review per story, only for a sensitive change; context is a short `AGENTS.md` instead of
many pages; new in this version: the health check, refactor and upgrade stories with safety rules, an optional
commit-time guard against legacy patterns, optional Mermaid diagrams, the Locate step (term map, `find`,
`pages-for`) with `find --explain` and the lookup log, the researcher only when you ask, a review on any story
when you say "review this", and a checked route for every context file (`routes`). Details: [kit/CHANGELOG.md](kit/CHANGELOG.md).

## Documents

| Read | For |
| --- | --- |
| [docs/CONTEXT-CREATION.md](docs/CONTEXT-CREATION.md) | how context is created: the questions, the files, how it stays true |
| [docs/HOW-IT-WORKS.md](docs/HOW-IT-WORKS.md) | how a story runs, each agent, skill and setting, install |
| [docs/LEGACY-CODE.md](docs/LEGACY-CODE.md) | the health check, "do not copy" patterns, refactor and upgrade stories |
| [docs/how-the-agent-knows-what-to-read.html](docs/how-the-agent-knows-what-to-read.html) | interactive explainer: how the agent picks each context file, with and without the kit (open in a browser) |
| [kit/README.md](kit/README.md) | installer reference: every flag, upgrade, removal |

## Quick start

```bash
git clone https://github.com/Omkar2910/brownfield-ai-context.git
cd brownfield-ai-context && git checkout ctx/4.0
node kit/install.mjs ../my-repo --tool copilot      # or claude, codex, all
```

Then in the repo: pick the `ctx-context` agent and say "create the context", review and commit the
`AGENTS.md` it writes, and start stories with the `ctx-dev` agent: "start story <id>" (or `/ctx-story <id>`).
All context work goes through one agent, **ctx-context**, in plain words; it picks the skill. No one needs to type
a skill name.

| Say to ctx-context | What happens |
| --- | --- |
| "create the context" | writes `AGENTS.md` (always the first step) |
| "deep context for <area>" / "draw the <flow>" | in-depth pages and diagrams (`ctx-deep`) |
| "health check" | optional check of existing problems, with a backlog |

For legacy code (optional): **ctx-context** "health check", then **ctx-dev** "fix health item H-1"
([docs/LEGACY-CODE.md](docs/LEGACY-CODE.md)). The health check never blocks anything: context, in-depth pages and
diagrams can be created without it.
**Let an agent do the setup (recommended for several repos):** put the `kit/` folder (on its own, or the whole
repository) next to the repos, open the `kit/` folder in VS Code (Copilot), Claude Code or Codex, and say "set up
the kit". The kit folder has its own setup agent (`ctx-setup`), so there is nothing to copy or point to first. Details: [docs/HOW-IT-WORKS.md](docs/HOW-IT-WORKS.md)
section 5.

## Status

4.0.0-beta.8, December 2026. Node 18 or newer; Windows, macOS and Linux. The kit's own tests: `bash tools/test-kit.sh`.
MIT licence.
